-- Candidate isolated extension. Not a hosted migration. Existing financial records untouched.
begin;
create table grillad_private.monthly_goal_versions(
 org uuid not null,site uuid not null,subject text not null,month_start date not null,
 revision integer not null check(revision>0),amount bigint not null check(amount between 0 and 1000000000),
 work_days date[] not null,reason text not null check(length(reason) between 1 and 300),
 changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,subject,month_start,revision),
 foreign key(org,site) references grillad_private.enabled_sites(org,site),
 check(month_start=date_trunc('month',month_start::timestamp)::date),
 check(cardinality(work_days) between 1 and 31)
);
alter table grillad_private.monthly_goal_versions enable row level security;
revoke all on grillad_private.monthly_goal_versions from public,anon,authenticated;

-- Owner-only writes; seller reads strictly own goal and aggregate confirmed sales, never the site total.
-- Manager can read only within the existing active site scope. Explicit site target is not additive to seller targets.
create function grillad_private.monthly_goal(p_org uuid,p_site uuid,p_subject text,p_month date,p_revision integer default null,p_amount bigint default null,p_work_days date[] default null,p_reason text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;actor_id uuid;v grillad_private.monthly_goal_versions%rowtype;last_day date;today date;d date;lo timestamptz;hi timestamptz;actual bigint;series jsonb:='[]'::jsonb;total bigint:=0;known boolean:=true;remaining_days integer;remaining bigint;future_target bigint;summary jsonb;complete boolean;past_complete boolean:=true;days date[];
begin
 r:=grillad_private.scope(p_org,p_site);
 if p_month is null or p_month<>date_trunc('month',p_month::timestamp)::date or p_month<date '2020-01-01' or p_month>date '2100-01-01' or p_subject is null then raise exception 'GRILLAD_GOAL_INPUT' using errcode='22023';end if;
 if p_subject<>'site' then
  begin actor_id:=p_subject::uuid; exception when invalid_text_representation then raise exception 'GRILLAD_GOAL_INPUT' using errcode='22023';end;
  p_subject:=actor_id::text;
  if r='seller' and actor_id is distinct from auth.uid() then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if not exists(select 1 from famille_core.memberships m join famille_core.role_assignments a on a.membership_id=m.id and a.app_id=m.app_id and a.organization_id=m.organization_id
     where m.user_id=actor_id and m.organization_id=p_org and m.app_id=famille_core.current_app_id() and m.status='active' and a.location_id=p_site and a.role_code='seller' and a.status='active' and a.starts_at<=now() and (a.expires_at is null or a.expires_at>now())) then raise exception 'GRILLAD_ACTOR_DENIED' using errcode='42501';end if;
 elsif r='seller' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 last_day:=(p_month+interval '1 month - 1 day')::date;
 today:=(now() at time zone 'Africa/Douala')::date;
 -- Identify the current service day using the existing configured service boundary, including overnight service.
 if grillad_private.service_boundary(p_org,p_site,today)>now() then today:=today-1;end if;
 if p_revision is not null then
  if r<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_revision<0 or p_amount is null or p_amount not between 0 and 1000000000 or p_work_days is null or cardinality(p_work_days) not between 1 and 31 or p_reason is null or length(btrim(p_reason)) not between 1 and 300 or last_day<today
     or exists(select 1 from unnest(p_work_days) x where x is null or x<p_month or x>last_day) then raise exception 'GRILLAD_GOAL_INPUT' using errcode='22023';end if;
  select array_agg(distinct x order by x) into days from unnest(p_work_days) x;
  if cardinality(days)<>cardinality(p_work_days) then raise exception 'GRILLAD_GOAL_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended('grillad-monthly-goal:'||p_org||':'||p_site||':'||p_subject||':'||p_month,0));
  if grillad_private.scope(p_org,p_site)<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  select * into v from grillad_private.monthly_goal_versions where org=p_org and site=p_site and subject=p_subject and month_start=p_month order by revision desc limit 1;
  if v.amount is distinct from p_amount or v.work_days is distinct from days then
   if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_GOAL_CONFLICT' using errcode='40001';end if;
   -- Do not silently change historical schedules.
   if v.revision is not null and (select array_agg(x order by x) from unnest(v.work_days) x where x<today) is distinct from (select array_agg(x order by x) from unnest(days) x where x<today) then raise exception 'GRILLAD_GOAL_HISTORY' using errcode='22023';end if;
   insert into grillad_private.monthly_goal_versions values(p_org,p_site,p_subject,p_month,coalesce(v.revision,0)+1,p_amount,days,btrim(p_reason),auth.uid(),now()) returning * into v;
  end if;
 else
  if p_amount is not null or p_work_days is not null or p_reason is not null then raise exception 'GRILLAD_GOAL_INPUT' using errcode='22023';end if;
  select * into v from grillad_private.monthly_goal_versions where org=p_org and site=p_site and subject=p_subject and month_start=p_month order by revision desc limit 1;
 end if;
 for d in select p_month+i from generate_series(0,last_day-p_month) i loop
  lo:=grillad_private.service_boundary(p_org,p_site,d);hi:=grillad_private.service_boundary(p_org,p_site,d+1);
  actual:=null;complete:=false;
  if d<=today and lo is not null and hi is not null and hi>lo then
   select coalesce(sum(s.total),0)::bigint into actual from grillad_private.sales s where s.org=p_org and s.site=p_site and (actor_id is null or s.actor=actor_id) and s.cancelled_at is null and s.created_at>=lo and s.created_at<hi;
   select data into summary from grillad_private.daily_summary where org=p_org and site=p_site and service_day=d order by version desc limit 1;
   complete:=d<today and summary is not null and summary->>'provisional'='false';
   total:=total+actual;
  elsif d<=today then known:=false;
  end if;
  if d<today and not complete then past_complete:=false;end if;
  series:=series||jsonb_build_array(jsonb_build_object('day',d,'working',coalesce(d=any(v.work_days),false),'actual',actual,'closed',complete));
 end loop;
 remaining_days:=coalesce((select count(*) from unnest(v.work_days) x where x>today),0);
 remaining:=case when known and v.revision is not null then greatest(0,v.amount-total) else null end;
 future_target:=case when remaining_days>0 and remaining is not null then ceil(remaining::numeric/remaining_days)::bigint else null end;
 return jsonb_build_object('subject',p_subject,'month',p_month,'revision',coalesce(v.revision,0),'amount',v.amount,'work_days',v.work_days,'service_day',today,'confirmed_actual',case when known then total else null end,'remaining',remaining,'next_working_days',remaining_days,'next_target_indicative',future_target,'past_services_confirmed',past_complete,'days',series,'basis','server_confirmed_sales_only','projection_only',true);
end $fn$;
create function public.grillad_monthly_goal(p_org uuid,p_site uuid,p_subject text,p_month date,p_revision integer default null,p_amount bigint default null,p_work_days date[] default null,p_reason text default null)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.monthly_goal(p_org,p_site,p_subject,p_month,p_revision,p_amount,p_work_days,p_reason)$fn$;
revoke all on function grillad_private.monthly_goal(uuid,uuid,text,date,integer,bigint,date[],text),public.grillad_monthly_goal(uuid,uuid,text,date,integer,bigint,date[],text) from public,anon,authenticated;
grant execute on function grillad_private.monthly_goal(uuid,uuid,text,date,integer,bigint,date[],text),public.grillad_monthly_goal(uuid,uuid,text,date,integer,bigint,date[],text) to authenticated;

-- Financial rule versions (configuration only; not a payable ledger).
-- All rates are basis points, all amounts FCFA, no automatic cash movements.
create table grillad_private.financial_policy_versions(
 org uuid not null,site uuid not null,revision integer not null check(revision>0),
 effective_from date not null,personal_bp integer not null check(personal_bp between 0 and 10000),
 reinvest_bp integer not null check(reinvest_bp between 0 and 10000),
 reserve_bp integer not null check(reserve_bp between 0 and 10000),
 tax_bp integer not null check(tax_bp between 0 and 10000),
 working_capital_min bigint not null check(working_capital_min>=0),
 bills_reserve bigint not null check(bills_reserve>=0),
 reason text not null check(length(reason) between 1 and 300),changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,revision),foreign key(org,site) references grillad_private.enabled_sites(org,site),
 check(personal_bp+reinvest_bp+reserve_bp+tax_bp<=10000)
);
create table grillad_private.compensation_rule_versions(
 org uuid not null,site uuid not null,employee uuid not null,revision integer not null check(revision>0),
 effective_from date not null,
 fixed_amount bigint not null check(fixed_amount between 0 and 1000000000),
 fixed_period text not null check(fixed_period in ('day','week','month')),
 commission_basis text not null check(commission_basis in ('confirmed_revenue','known_margin','per_item')),
 commission_bp integer not null check(commission_bp between 0 and 10000),
 per_item_amount bigint not null check(per_item_amount between 0 and 1000000000),
 objective_bonus bigint not null check(objective_bonus between 0 and 1000000000),
 reason text not null check(length(reason) between 1 and 300),changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,employee,revision),foreign key(org,site) references grillad_private.enabled_sites(org,site)
);
alter table grillad_private.financial_policy_versions enable row level security;
alter table grillad_private.compensation_rule_versions enable row level security;
revoke all on grillad_private.financial_policy_versions,grillad_private.compensation_rule_versions from public,anon,authenticated;
-- Finance/compensation write/read RPCs and payable journal deliberately withheld until ACL,
-- historical effective dates, double-imputation and independent liquidity reconciliation tests pass.
commit;
