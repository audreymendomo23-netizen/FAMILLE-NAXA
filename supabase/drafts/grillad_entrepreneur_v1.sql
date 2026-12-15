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

-- Opening snapshots are immutable, derived only from information that existed at the service boundary.
create table grillad_private.goal_openings(
 org uuid not null,site uuid not null,subject text not null,month_start date not null,service_day date not null,
 revision integer not null,opens_at timestamptz not null,target bigint,prior_actual bigint,
 remaining_work_days integer not null check(remaining_work_days between 0 and 31),
 state text not null check(state in ('frozen','rest_day','unconfirmed_prior')),
 recorded_at timestamptz not null default now(),
 primary key(org,site,subject,service_day),
 foreign key(org,site,subject,month_start,revision) references grillad_private.monthly_goal_versions(org,site,subject,month_start,revision),
 check((state='frozen')=(target is not null)),check(target is null or target>=0)
);
alter table grillad_private.goal_openings enable row level security;
revoke all on grillad_private.goal_openings from public,anon,authenticated;

create function grillad_private.freeze_goal_opening(p_org uuid,p_site uuid,p_subject text,p_day date)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $fn$
declare v grillad_private.monthly_goal_versions%rowtype;g grillad_private.goal_openings%rowtype;
 lo timestamptz;month_lo timestamptz;m date;d date;actor_id uuid;n integer;prior bigint;t bigint;status text;
begin
 select * into g from grillad_private.goal_openings where org=p_org and site=p_site and subject=p_subject and service_day=p_day;
 if found then return to_jsonb(g)-'org'-'site'-'subject'-'month_start'-'recorded_at';end if;
 lo:=grillad_private.service_boundary(p_org,p_site,p_day);
 if lo is null or lo>now() or grillad_private.service_boundary(p_org,p_site,p_day+1) is null or grillad_private.service_boundary(p_org,p_site,p_day+1)<=now() then return null;end if;
 m:=date_trunc('month',p_day::timestamp)::date;
 perform pg_advisory_xact_lock(hashtextextended('grillad-monthly-goal:'||p_org||':'||p_site||':'||p_subject||':'||m,0));
 select * into g from grillad_private.goal_openings where org=p_org and site=p_site and subject=p_subject and service_day=p_day;
 if found then return to_jsonb(g)-'org'-'site'-'subject'-'month_start'-'recorded_at';end if;
 select * into v from grillad_private.monthly_goal_versions where org=p_org and site=p_site and subject=p_subject and month_start=m and changed_at<=lo order by revision desc limit 1;
 if not found then return null;end if;
 n:=(select count(*) from unnest(v.work_days) x where x>=p_day);
 if not p_day=any(v.work_days) then status:='rest_day';
 else
  month_lo:=grillad_private.service_boundary(p_org,p_site,m);
  status:='frozen';
  if month_lo is null or exists(
   select 1 from unnest(v.work_days) x where x<p_day and not exists(
    select 1 from grillad_private.daily_summary z where z.org=p_org and z.site=p_site and z.service_day=x and z.generated_at<=lo and z.version=(select max(k.version) from grillad_private.daily_summary k where k.org=p_org and k.site=p_site and k.service_day=x and k.generated_at<=lo) and z.data->>'provisional'='false'
   )
  ) then status:='unconfirmed_prior';
  else
   if p_subject<>'site' then actor_id:=p_subject::uuid;end if;
   select coalesce(sum(s.total),0)::bigint into prior from grillad_private.sales s where s.org=p_org and s.site=p_site and (actor_id is null or s.actor=actor_id) and s.created_at>=month_lo and s.created_at<lo and (s.cancelled_at is null or s.cancelled_at>lo);
   t:=ceil(greatest(0,v.amount-prior)::numeric/n)::bigint;
  end if;
 end if;
 insert into grillad_private.goal_openings(org,site,subject,month_start,service_day,revision,opens_at,target,prior_actual,remaining_work_days,state)
 values(p_org,p_site,p_subject,m,p_day,v.revision,lo,t,prior,n,status) returning * into g;
 return to_jsonb(g)-'org'-'site'-'subject'-'month_start'-'recorded_at';
end $fn$;
revoke all on function grillad_private.freeze_goal_opening(uuid,uuid,text,date) from public,anon,authenticated;

-- Owner-only writes; seller reads strictly own goal and aggregate confirmed sales, never the site total.
-- Manager can read only within the existing active site scope. Explicit site target is not additive to seller targets.
create function grillad_private.monthly_goal(p_org uuid,p_site uuid,p_subject text,p_month date,p_revision integer default null,p_amount bigint default null,p_work_days date[] default null,p_reason text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;actor_id uuid;v grillad_private.monthly_goal_versions%rowtype;last_day date;today date;d date;lo timestamptz;hi timestamptz;actual bigint;series jsonb:='[]'::jsonb;total bigint:=0;known boolean:=true;remaining_days integer;remaining bigint;future_target bigint;summary jsonb;complete boolean;past_complete boolean:=true;days date[];prior_total bigint:=0;prior_known boolean:=true;today_days integer;today_target bigint;weekly jsonb;opening jsonb;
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
 if today between p_month and last_day then opening:=grillad_private.freeze_goal_opening(p_org,p_site,p_subject,today);end if;
 for d in select p_month+i from generate_series(0,last_day-p_month) i loop
  lo:=grillad_private.service_boundary(p_org,p_site,d);hi:=grillad_private.service_boundary(p_org,p_site,d+1);
  actual:=null;complete:=false;
  if d<=today and lo is not null and hi is not null and hi>lo then
   select coalesce(sum(s.total),0)::bigint into actual from grillad_private.sales s where s.org=p_org and s.site=p_site and (actor_id is null or s.actor=actor_id) and s.cancelled_at is null and s.created_at>=lo and s.created_at<hi;
   select data into summary from grillad_private.daily_summary where org=p_org and site=p_site and service_day=d order by version desc limit 1;
   complete:=d<today and summary is not null and summary->>'provisional'='false';
   total:=total+actual;
   if d<today then prior_total:=prior_total+actual;end if;
  elsif d<=today then known:=false;if d<today then prior_known:=false;end if;
  end if;
  if d<today and not complete then past_complete:=false;end if;
  series:=series||jsonb_build_array(jsonb_build_object('day',d,'working',coalesce(d=any(v.work_days),false),'actual',actual,'closed',complete,'opening',(select to_jsonb(g)-'org'-'site'-'subject'-'month_start'-'recorded_at' from grillad_private.goal_openings g where g.org=p_org and g.site=p_site and g.subject=p_subject and g.service_day=d)));
 end loop;
 today_days:=coalesce((select count(*) from unnest(v.work_days) x where x>=today),0);
 today_target:=case when prior_known and v.revision is not null and today=any(v.work_days) and today_days>0 then ceil(greatest(0,v.amount-prior_total)::numeric/today_days)::bigint else null end;
 remaining_days:=coalesce((select count(*) from unnest(v.work_days) x where x>today),0);
 remaining:=case when known and v.revision is not null then greatest(0,v.amount-total) else null end;
 future_target:=case when remaining_days>0 and remaining is not null then ceil(remaining::numeric/remaining_days)::bigint else null end;
 select coalesce(jsonb_agg(to_jsonb(w) order by w.week_start),'[]'::jsonb) into weekly from (
  select date_trunc('week',(x->>'day')::date::timestamp)::date week_start,
   count(*) filter(where (x->>'working')::boolean) working_days,
   count(*) filter(where (x->>'closed')::boolean) closed_days,
   count(*) filter(where (x->>'day')::date<=today) elapsed_days,
   case when count(*) filter(where (x->>'day')::date<=today and x->>'actual' is null)>0 or count(*) filter(where (x->>'day')::date<=today)=0 then null
   else sum((x->>'actual')::bigint) end confirmed_actual
  from jsonb_array_elements(series) x group by 1
 ) w;
 return jsonb_build_object('opening',opening,'today_target_frozen',opening->'target','weeks',weekly,'subject',p_subject,'month',p_month,'revision',coalesce(v.revision,0),'amount',v.amount,'work_days',v.work_days,'service_day',today,'confirmed_actual',case when known then total else null end,'remaining',remaining,'today_target_indicative',today_target,'next_working_days',remaining_days,'next_target_indicative',future_target,'past_services_confirmed',past_complete,'days',series,'basis','server_confirmed_sales_only','projection_only',true);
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
-- Configuration RPCs are candidate only; payment and payable ledger remain separate.
create function grillad_private.financial_policy(p_org uuid,p_site uuid,p_revision integer default null,p_rule jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.financial_policy_versions%rowtype;effective grillad_private.financial_policy_versions%rowtype;d date;personal integer;reinvest integer;reserve integer;tax integer;capital bigint;bills bigint;reason text;
begin
 if grillad_private.scope(p_org,p_site)<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_revision is not null then
  if p_revision<0 or jsonb_typeof(p_rule) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_rule))<>8 or not(p_rule ?& array['effective_from','personal_bp','reinvest_bp','reserve_bp','tax_bp','working_capital_min','bills_reserve','reason']) then raise exception 'GRILLAD_FINANCE_INPUT' using errcode='22023';end if;
  if exists(select 1 from unnest(array['personal_bp','reinvest_bp','reserve_bp','tax_bp','working_capital_min','bills_reserve']) k where jsonb_typeof(p_rule->k) is distinct from 'number' or (p_rule->>k) !~ '^[0-9]{1,10}$') or jsonb_typeof(p_rule->'reason') is distinct from 'string' or jsonb_typeof(p_rule->'effective_from') is distinct from 'string' then raise exception 'GRILLAD_FINANCE_INPUT' using errcode='22023';end if;
  d:=(p_rule->>'effective_from')::date;personal:=(p_rule->>'personal_bp')::integer;reinvest:=(p_rule->>'reinvest_bp')::integer;reserve:=(p_rule->>'reserve_bp')::integer;tax:=(p_rule->>'tax_bp')::integer;capital:=(p_rule->>'working_capital_min')::bigint;bills:=(p_rule->>'bills_reserve')::bigint;reason:=btrim(p_rule->>'reason');
  if d<(now() at time zone 'Africa/Douala')::date or d>date '2100-01-01' or personal not between 0 and 10000 or reinvest not between 0 and 10000 or reserve not between 0 and 10000 or tax not between 0 and 10000 or personal+reinvest+reserve+tax>10000 or capital not between 0 and 1000000000 or bills not between 0 and 1000000000 or length(reason) not between 1 and 300 then raise exception 'GRILLAD_FINANCE_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended('grillad-finance:'||p_org||':'||p_site,0));
  if grillad_private.scope(p_org,p_site)<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  select * into v from grillad_private.financial_policy_versions where org=p_org and site=p_site order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_FINANCE_CONFLICT' using errcode='40001';end if;
  insert into grillad_private.financial_policy_versions values(p_org,p_site,coalesce(v.revision,0)+1,d,personal,reinvest,reserve,tax,capital,bills,reason,auth.uid(),now()) returning * into v;
 else
  if p_rule is not null then raise exception 'GRILLAD_FINANCE_INPUT' using errcode='22023';end if;
  select * into v from grillad_private.financial_policy_versions where org=p_org and site=p_site order by revision desc limit 1;
 end if;
 select * into effective from grillad_private.financial_policy_versions where org=p_org and site=p_site and effective_from<=(now() at time zone 'Africa/Douala')::date order by effective_from desc,revision desc limit 1;
 return jsonb_build_object('effective_revision',coalesce(effective.revision,0),'effective_rule',case when effective.revision is null then null else to_jsonb(effective)-'org'-'site'-'revision'-'changed_by'-'changed_at' end,'revision',coalesce(v.revision,0),'rule',case when v.revision is null then null else to_jsonb(v)-'org'-'site'-'revision'-'changed_by'-'changed_at' end,'configuration_only',true);
end $fn$;
create function public.grillad_financial_policy(p_org uuid,p_site uuid,p_revision integer default null,p_rule jsonb default null)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.financial_policy(p_org,p_site,p_revision,p_rule)$fn$;
revoke all on function grillad_private.financial_policy(uuid,uuid,integer,jsonb),public.grillad_financial_policy(uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function grillad_private.financial_policy(uuid,uuid,integer,jsonb),public.grillad_financial_policy(uuid,uuid,integer,jsonb) to authenticated;

create function grillad_private.compensation_rule(p_org uuid,p_site uuid,p_employee uuid,p_revision integer default null,p_rule jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;v grillad_private.compensation_rule_versions%rowtype;effective grillad_private.compensation_rule_versions%rowtype;d date;fixed bigint;period text;basis text;bp integer;per_item bigint;bonus bigint;reason text;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r<>'owner' and p_employee is distinct from auth.uid() then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_employee is null or not exists(select 1 from famille_core.memberships m join famille_core.role_assignments a on a.membership_id=m.id and a.app_id=m.app_id and a.organization_id=m.organization_id
 where m.user_id=p_employee and m.organization_id=p_org and m.app_id=famille_core.current_app_id() and m.status='active' and a.location_id=p_site and a.role_code in ('seller','manager') and a.status='active' and a.starts_at<=now() and (a.expires_at is null or a.expires_at>now())) then raise exception 'GRILLAD_ACTOR_DENIED' using errcode='42501';end if;
 if p_revision is not null then
  if r<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_revision<0 or jsonb_typeof(p_rule) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_rule))<>8 or not(p_rule ?& array['effective_from','fixed_amount','fixed_period','commission_basis','commission_bp','per_item_amount','objective_bonus','reason']) then raise exception 'GRILLAD_COMPENSATION_INPUT' using errcode='22023';end if;
  if exists(select 1 from unnest(array['fixed_amount','commission_bp','per_item_amount','objective_bonus']) k where jsonb_typeof(p_rule->k) is distinct from 'number' or (p_rule->>k) !~ '^[0-9]{1,10}$') or exists(select 1 from unnest(array['effective_from','fixed_period','commission_basis','reason']) k where jsonb_typeof(p_rule->k) is distinct from 'string') then raise exception 'GRILLAD_COMPENSATION_INPUT' using errcode='22023';end if;
  d:=(p_rule->>'effective_from')::date;fixed:=(p_rule->>'fixed_amount')::bigint;period:=p_rule->>'fixed_period';basis:=p_rule->>'commission_basis';bp:=(p_rule->>'commission_bp')::integer;per_item:=(p_rule->>'per_item_amount')::bigint;bonus:=(p_rule->>'objective_bonus')::bigint;reason:=btrim(p_rule->>'reason');
  if d<(now() at time zone 'Africa/Douala')::date or d>date '2100-01-01' or fixed not between 0 and 1000000000 or period not in ('day','week','month') or basis not in ('confirmed_revenue','known_margin','per_item') or bp not between 0 and 10000 or per_item not between 0 and 1000000000 or bonus not between 0 and 1000000000 or length(reason) not between 1 and 300 or (basis='per_item' and bp<>0) or (basis<>'per_item' and per_item<>0) then raise exception 'GRILLAD_COMPENSATION_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended('grillad-compensation:'||p_org||':'||p_site||':'||p_employee,0));
  if grillad_private.scope(p_org,p_site)<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  select * into v from grillad_private.compensation_rule_versions where org=p_org and site=p_site and employee=p_employee order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_COMPENSATION_CONFLICT' using errcode='40001';end if;
  insert into grillad_private.compensation_rule_versions values(p_org,p_site,p_employee,coalesce(v.revision,0)+1,d,fixed,period,basis,bp,per_item,bonus,reason,auth.uid(),now()) returning * into v;
 else
  if p_rule is not null then raise exception 'GRILLAD_COMPENSATION_INPUT' using errcode='22023';end if;
  select * into v from grillad_private.compensation_rule_versions where org=p_org and site=p_site and employee=p_employee order by revision desc limit 1;
 end if;
 select * into effective from grillad_private.compensation_rule_versions where org=p_org and site=p_site and employee=p_employee and effective_from<=(now() at time zone 'Africa/Douala')::date order by effective_from desc,revision desc limit 1;
 return jsonb_build_object('effective_revision',coalesce(effective.revision,0),'effective_rule',case when effective.revision is null then null else to_jsonb(effective)-'org'-'site'-'employee'-'revision'-'changed_by'-'changed_at' end,'revision',coalesce(v.revision,0),'rule',case when v.revision is null then null else to_jsonb(v)-'org'-'site'-'employee'-'revision'-'changed_by'-'changed_at' end,'configuration_only',true);
end $fn$;
create function public.grillad_compensation_rule(p_org uuid,p_site uuid,p_employee uuid,p_revision integer default null,p_rule jsonb default null)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.compensation_rule(p_org,p_site,p_employee,p_revision,p_rule)$fn$;
revoke all on function grillad_private.compensation_rule(uuid,uuid,uuid,integer,jsonb),public.grillad_compensation_rule(uuid,uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function grillad_private.compensation_rule(uuid,uuid,uuid,integer,jsonb),public.grillad_compensation_rule(uuid,uuid,uuid,integer,jsonb) to authenticated;
-- Explicit owner-confirmed commission accruals. This is not a payment or a certified payroll.
create table grillad_private.commission_journal(
 org uuid not null,site uuid not null,sale uuid not null references grillad_private.sales(id),
 employee uuid not null,rule_revision integer not null,
 kind text not null check(kind in ('accrual','reversal')),amount bigint not null,
 recorded_by uuid not null,recorded_at timestamptz not null default now(),
 primary key(org,site,sale,kind),
 foreign key(org,site,employee,rule_revision) references grillad_private.compensation_rule_versions(org,site,employee,revision),
 check((kind='accrual' and amount>=0) or (kind='reversal' and amount<=0))
);
alter table grillad_private.commission_journal enable row level security;
revoke all on grillad_private.commission_journal from public,anon,authenticated;
create function grillad_private.commission_sale(p_org uuid,p_site uuid,p_sale uuid,p_confirm boolean default false)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;s grillad_private.sales%rowtype;v grillad_private.compensation_rule_versions%rowtype;a grillad_private.commission_journal%rowtype;
 rev grillad_private.commission_journal%rowtype;estimate bigint;basis_value numeric;state text;
begin
 r:=grillad_private.scope(p_org,p_site);
 if p_confirm is null or p_sale is null then raise exception 'GRILLAD_COMPENSATION_INPUT' using errcode='22023';end if;
 if p_confirm and r is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_confirm then
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 end if;
 select * into s from grillad_private.sales where org=p_org and site=p_site and id=p_sale;
 if not found or (r is distinct from 'owner' and s.actor is distinct from auth.uid()) then raise exception 'GRILLAD_ACTOR_DENIED' using errcode='42501';end if;
 select * into a from grillad_private.commission_journal where org=p_org and site=p_site and sale=p_sale and kind='accrual';
 select * into rev from grillad_private.commission_journal where org=p_org and site=p_site and sale=p_sale and kind='reversal';
 select * into v from grillad_private.compensation_rule_versions where org=p_org and site=p_site and employee=s.actor and effective_from<=(s.created_at at time zone 'Africa/Douala')::date and changed_at<=s.created_at order by effective_from desc,revision desc limit 1;
 if v.revision is not null then
  basis_value:=case v.commission_basis when 'confirmed_revenue' then s.total::numeric when 'known_margin' then case when s.cost is not null then greatest(0,s.total::numeric-s.qty::numeric*s.cost) end when 'per_item' then s.qty::numeric end;
  if basis_value is not null then estimate:=case when v.commission_basis='per_item' then basis_value*v.per_item_amount else floor(basis_value*v.commission_bp/10000) end;end if;
 end if;
 if p_confirm then
  if s.cancelled_at is not null then
   if a.sale is not null and rev.sale is null then
    insert into grillad_private.commission_journal(org,site,sale,employee,rule_revision,kind,amount,recorded_by)
    values(p_org,p_site,p_sale,a.employee,a.rule_revision,'reversal',-a.amount,auth.uid()) returning * into rev;
   end if;
  elsif a.sale is null then
   if estimate is null then raise exception 'GRILLAD_COMMISSION_BASIS_UNKNOWN' using errcode='22023';end if;
   insert into grillad_private.commission_journal(org,site,sale,employee,rule_revision,kind,amount,recorded_by)
   values(p_org,p_site,p_sale,s.actor,v.revision,'accrual',estimate,auth.uid()) returning * into a;
  end if;
 end if;
 state:=case when rev.sale is not null then 'reversed' when s.cancelled_at is not null and a.sale is not null then 'reversal_required' when s.cancelled_at is not null then 'cancelled' when a.sale is not null then 'accrued' when estimate is null then 'unknown' else 'estimated' end;
 return jsonb_build_object('sale',p_sale,'employee',s.actor,'rule_revision',coalesce(a.rule_revision,v.revision),'state',state,
 'estimated',case when s.cancelled_at is null then estimate else null end,'accrued',a.amount,'reversed',rev.amount,
 'net_journal',case when a.sale is not null then a.amount+coalesce(rev.amount,0) end,'paid',null,'payment_recorded',false);
end $fn$;
create function public.grillad_commission_sale(p_org uuid,p_site uuid,p_sale uuid,p_confirm boolean default false)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.commission_sale(p_org,p_site,p_sale,p_confirm)$fn$;
revoke all on function grillad_private.commission_sale(uuid,uuid,uuid,boolean),public.grillad_commission_sale(uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function grillad_private.commission_sale(uuid,uuid,uuid,boolean),public.grillad_commission_sale(uuid,uuid,uuid,boolean) to authenticated;
-- Background service-opening sweep: service-role only, bounded and idempotent.
create function grillad_private.goal_opening_tick(p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare x record;v jsonb;n integer:=0;
begin
 if p_limit is null or p_limit not between 1 and 500 then raise exception 'GRILLAD_LIMIT' using errcode='22023';end if;
 for x in
  with current_services as (
   select e.org,e.site,case when grillad_private.service_boundary(e.org,e.site,(now() at time zone 'Africa/Douala')::date)>now() then (now() at time zone 'Africa/Douala')::date-1 else (now() at time zone 'Africa/Douala')::date end service_day
   from grillad_private.enabled_sites e join grillad_private.service_policy p on p.org=e.org and p.site=e.site and p.enabled where e.enabled
  )
  select distinct c.org,c.site,c.service_day,g.subject from current_services c join grillad_private.monthly_goal_versions g on g.org=c.org and g.site=c.site and g.month_start=date_trunc('month',c.service_day::timestamp)::date
  where g.changed_at<=grillad_private.service_boundary(c.org,c.site,c.service_day)
  and not exists(select 1 from grillad_private.goal_openings f where f.org=c.org and f.site=c.site and f.subject=g.subject and f.service_day=c.service_day)
  order by c.org,c.site,g.subject,c.service_day limit p_limit
 loop
  v:=grillad_private.freeze_goal_opening(x.org,x.site,x.subject,x.service_day);
  if v is not null then n:=n+1;end if;
 end loop;
 return jsonb_build_object('recorded',n);
end $fn$;
create function public.grillad_goal_opening_tick(p_limit integer default 100)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.goal_opening_tick(p_limit)$fn$;
revoke all on function grillad_private.goal_opening_tick(integer),public.grillad_goal_opening_tick(integer) from public,anon,authenticated;
grant execute on function grillad_private.goal_opening_tick(integer),public.grillad_goal_opening_tick(integer) to service_role;
-- A declared settlement is documentary, never a money transfer or automatic cash expense.
create table grillad_private.commission_settlements(
 org uuid not null,site uuid not null,event uuid not null,sale uuid not null references grillad_private.sales(id),
 kind text not null check(kind in ('due','payment_declared','declaration_reversed')),
 amount bigint not null check(amount>0),reference text not null check(length(reference) between 1 and 160),
 reverses uuid,recorded_by uuid not null,recorded_at timestamptz not null default now(),
 primary key(org,site,event),foreign key(org,site,reverses) references grillad_private.commission_settlements(org,site,event),
 check((kind='declaration_reversed')=(reverses is not null))
);
create unique index commission_one_due on grillad_private.commission_settlements(org,site,sale) where kind='due';
create unique index commission_one_reversal on grillad_private.commission_settlements(org,site,reverses) where reverses is not null;
create unique index commission_one_reference on grillad_private.commission_settlements(org,site,reference) where kind='payment_declared';
alter table grillad_private.commission_settlements enable row level security;
revoke all on grillad_private.commission_settlements from public,anon,authenticated;
create function grillad_private.commission_settlement(p_org uuid,p_site uuid,p_sale uuid,p_event uuid default null,p_kind text default null,p_amount bigint default null,p_reference text default null,p_reverses uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;s grillad_private.sales%rowtype;old grillad_private.commission_settlements%rowtype;original grillad_private.commission_settlements%rowtype;
 net bigint;due bigint;declared bigint;v jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if p_sale is null then raise exception 'GRILLAD_COMPENSATION_INPUT' using errcode='22023';end if;
 if p_event is not null then
  if r is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_kind is null or p_kind not in ('due','payment_declared','declaration_reversed') or p_amount is null or p_amount<=0 or p_reference is null or length(btrim(p_reference)) not between 1 and 160 or ((p_kind='declaration_reversed')<>(p_reverses is not null)) then raise exception 'GRILLAD_COMPENSATION_INPUT' using errcode='22023';end if;
 elsif p_kind is not null or p_amount is not null or p_reference is not null or p_reverses is not null then raise exception 'GRILLAD_COMPENSATION_INPUT' using errcode='22023';end if;
 select * into s from grillad_private.sales where org=p_org and site=p_site and id=p_sale;
 if not found or (r is distinct from 'owner' and s.actor is distinct from auth.uid()) then raise exception 'GRILLAD_ACTOR_DENIED' using errcode='42501';end if;
 select sum(amount) into net from grillad_private.commission_journal where org=p_org and site=p_site and sale=p_sale;
 select coalesce(sum(amount) filter(where kind='due'),0),coalesce(sum(case when kind='payment_declared' then amount when kind='declaration_reversed' then -amount else 0 end),0) into due,declared from grillad_private.commission_settlements where org=p_org and site=p_site and sale=p_sale;
 if p_event is not null then
  select * into old from grillad_private.commission_settlements where org=p_org and site=p_site and event=p_event;
  if found then
   if old.sale is distinct from p_sale or old.kind is distinct from p_kind or old.amount is distinct from p_amount or old.reference is distinct from btrim(p_reference) or old.reverses is distinct from p_reverses then raise exception 'GRILLAD_REPLAY_CONFLICT' using errcode='22023';end if;
  else
   if p_kind='due' then
    if s.cancelled_at is not null or net is null or net<>p_amount or due<>0 then raise exception 'GRILLAD_COMMISSION_DUE_DENIED' using errcode='22023';end if;
   elsif p_kind='payment_declared' then
    if s.cancelled_at is not null or net is null or p_amount>least(net,due)-declared then raise exception 'GRILLAD_COMMISSION_PAYMENT_DENIED' using errcode='22023';end if;
   else
    select * into original from grillad_private.commission_settlements where org=p_org and site=p_site and sale=p_sale and event=p_reverses and kind='payment_declared';
    if not found or original.amount<>p_amount or exists(select 1 from grillad_private.commission_settlements where org=p_org and site=p_site and reverses=p_reverses) then raise exception 'GRILLAD_COMMISSION_REVERSAL_DENIED' using errcode='22023';end if;
   end if;
   insert into grillad_private.commission_settlements(org,site,event,sale,kind,amount,reference,reverses,recorded_by) values(p_org,p_site,p_event,p_sale,p_kind,p_amount,btrim(p_reference),p_reverses,auth.uid());
  end if;
  select coalesce(sum(amount) filter(where kind='due'),0),coalesce(sum(case when kind='payment_declared' then amount when kind='declaration_reversed' then -amount else 0 end),0) into due,declared from grillad_private.commission_settlements where org=p_org and site=p_site and sale=p_sale;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('event',event,'kind',kind,'amount',amount,'reference',reference,'reverses',reverses,'recorded_at',recorded_at) order by recorded_at,event),'[]'::jsonb) into v from grillad_private.commission_settlements where org=p_org and site=p_site and sale=p_sale;
 return jsonb_build_object('sale',p_sale,'accrued_net',net,'due_approved',due,'declared_paid',declared,'paid_verified',null,
 'outstanding_declared',case when s.cancelled_at is null and net is not null then greatest(0,least(net,due)-declared) end,
 'review_required',(s.cancelled_at is not null and (due>0 or declared>0)) or (net is not null and declared>net),'entries',v,'documentary_only',true);
end $fn$;
create function public.grillad_commission_settlement(p_org uuid,p_site uuid,p_sale uuid,p_event uuid default null,p_kind text default null,p_amount bigint default null,p_reference text default null,p_reverses uuid default null)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.commission_settlement(p_org,p_site,p_sale,p_event,p_kind,p_amount,p_reference,p_reverses)$fn$;
revoke all on function grillad_private.commission_settlement(uuid,uuid,uuid,uuid,text,bigint,text,uuid),public.grillad_commission_settlement(uuid,uuid,uuid,uuid,text,bigint,text,uuid) from public,anon,authenticated;
grant execute on function grillad_private.commission_settlement(uuid,uuid,uuid,uuid,text,bigint,text,uuid),public.grillad_commission_settlement(uuid,uuid,uuid,uuid,text,bigint,text,uuid) to authenticated;
-- Network roll-up uses only explicit site targets, not seller axes, and only authorized sites.
create function grillad_private.network_monthly_goals(p_org uuid,p_site uuid,p_month date)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare sites uuid[];x uuid;v jsonb;details jsonb:='[]';goal bigint:=0;actual bigint:=0;all_goals boolean:=true;all_actual boolean:=true;
begin
 if grillad_private.scope(p_org,p_site) is distinct from 'owner' or not exists(select 1 from grillad_private.pilotage_policy where org=p_org and centralized) then raise exception 'GRILLAD_NETWORK_DENIED' using errcode='42501';end if;
 select array_agg(distinct (w->>'site')::uuid) into sites from jsonb_array_elements(grillad_private.workspace()) w where w->>'org'=p_org::text and w->>'role'='owner';
 if coalesce(cardinality(sites),0)=0 then raise exception 'GRILLAD_NETWORK_DENIED' using errcode='42501';end if;
 foreach x in array sites loop
  v:=grillad_private.monthly_goal(p_org,x,'site',p_month);
  if v->>'amount' is null then all_goals:=false;else goal:=goal+(v->>'amount')::bigint;end if;
  if v->>'confirmed_actual' is null then all_actual:=false;else actual:=actual+(v->>'confirmed_actual')::bigint;end if;
  details:=details||jsonb_build_array(jsonb_build_object('site',x,'amount',v->'amount','actual',v->'confirmed_actual','remaining',v->'remaining','revision',v->'revision'));
 end loop;
 return jsonb_build_object('month',p_month,'sites',details,'authorized_sites',cardinality(sites),'site_targets_complete',all_goals,'actuals_complete',all_actual,
 'sum_site_targets',case when all_goals then goal end,'sum_site_actuals',case when all_actual then actual end,
 'remaining',case when all_goals and all_actual then greatest(0,goal-actual) end,'basis','explicit_authorized_site_targets_only','network_target_independent',true);
end $fn$;
create function public.grillad_network_monthly_goals(p_org uuid,p_site uuid,p_month date)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.network_monthly_goals(p_org,p_site,p_month)$fn$;
revoke all on function grillad_private.network_monthly_goals(uuid,uuid,date),public.grillad_network_monthly_goals(uuid,uuid,date) from public,anon,authenticated;
grant execute on function grillad_private.network_monthly_goals(uuid,uuid,date),public.grillad_network_monthly_goals(uuid,uuid,date) to authenticated;

-- Consolidate the financial journal against confirmed sale lines, without double-counting a receipt or purchase.
create function grillad_private.commission_statement(p_org uuid,p_site uuid,p_from date,p_to date,p_employee uuid default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare r text;who uuid;lo timestamptz;hi timestamptz;v jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if p_from is null or p_to is null or p_to<p_from or p_to-p_from>366 then raise exception 'GRILLAD_REPORT_FILTER' using errcode='22023';end if;
 who:=p_employee;
 if r is distinct from 'owner' then if who is not null and who is distinct from auth.uid() then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;who:=auth.uid();end if;
 lo:=p_from::timestamp at time zone 'Africa/Douala';hi:=(p_to+1)::timestamp at time zone 'Africa/Douala';
 with selected as (
 select s.id,s.total,s.qty,s.cost,s.cancelled_at,
 (select sum(j.amount) from grillad_private.commission_journal j where j.org=s.org and j.site=s.site and j.sale=s.id) net,
 (select coalesce(sum(z.amount) filter(where z.kind='due'),0) from grillad_private.commission_settlements z where z.org=s.org and z.site=s.site and z.sale=s.id) due,
 (select coalesce(sum(case when z.kind='payment_declared' then z.amount when z.kind='declaration_reversed' then -z.amount else 0 end),0) from grillad_private.commission_settlements z where z.org=s.org and z.site=s.site and z.sale=s.id) declared
 from grillad_private.sales s where s.org=p_org and s.site=p_site and s.created_at>=lo and s.created_at<hi and (who is null or s.actor=who)
 )
 select jsonb_build_object('confirmed_ca',coalesce(sum(total) filter(where cancelled_at is null),0),'quantity',coalesce(sum(qty) filter(where cancelled_at is null),0),
 'cost',case when count(*) filter(where cancelled_at is null and cost is null)>0 then null else coalesce(sum(cost::numeric*qty) filter(where cancelled_at is null),0) end,
 'commission_journal_net',coalesce(sum(net),0),'due_approved',coalesce(sum(due),0),'payment_declared',coalesce(sum(declared),0),'payment_verified',null,
 'unconfirmed_lines',count(*) filter(where cancelled_at is null and net is null),
 'review_required_lines',count(*) filter(where (cancelled_at is not null and (coalesce(net,0)<>0 or due>0 or declared>0)) or declared>coalesce(net,0)))
 into v from selected;
 return v||jsonb_build_object('from',p_from,'to',p_to,'employee',who,'basis','sale_date_and_documentary_commissions','payroll_complete',false);
end $fn$;
create function public.grillad_commission_statement(p_org uuid,p_site uuid,p_from date,p_to date,p_employee uuid default null)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.commission_statement(p_org,p_site,p_from,p_to,p_employee)$fn$;
revoke all on function grillad_private.commission_statement(uuid,uuid,date,date,uuid),public.grillad_commission_statement(uuid,uuid,date,date,uuid) from public,anon,authenticated;
grant execute on function grillad_private.commission_statement(uuid,uuid,date,date,uuid),public.grillad_commission_statement(uuid,uuid,date,date,uuid) to authenticated;
-- No automatic payment, payroll or distribution.
commit;
