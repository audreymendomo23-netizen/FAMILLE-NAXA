begin;
-- NAXA SERVICES v4 performance objectives and management-record event pattern.
create table bootik.bk_objectives(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,activity_id uuid not null,location_id uuid not null,actor uuid not null,
 period_type text not null check(period_type in ('daily','monthly','annual')),period_start date not null,period_end date not null,
 version integer not null check(version>0),target_fcfa bigint not null check(target_fcfa between 1 and 9007199254740991),
 reason text not null check(length(reason) between 3 and 500),created_at timestamptz not null default clock_timestamp(),
 unique(organization_id,app_id,activity_id,location_id,period_type,period_start,version),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id),check(period_end>=period_start)
);
create table bootik.bk_charge_plans(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,activity_id uuid not null,location_id uuid not null,actor uuid not null,
 label text not null check(length(label) between 3 and 160),category text not null check(category in ('rent','utilities','internet','tax','transport','fuel','maintenance','payroll','bank_fees','cleaning','administration','other')),
 cadence text not null check(cadence in ('once','monthly','annual')),first_due date not null,ends_on date not null,expected_fcfa bigint not null check(expected_fcfa between 1 and 9007199254740991),
 cost_center text not null check(length(cost_center)<=100),created_at timestamptz not null default clock_timestamp(),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id),
 check(ends_on>=first_due and ends_on<=first_due+1826),check(cadence<>'once' or ends_on=first_due)
);
create table bootik.bk_charge_occurrences(
 id uuid primary key,plan_id uuid not null references bootik.bk_charge_plans(id),due_date date not null,actual_fcfa bigint not null check(actual_fcfa between 1 and 9007199254740991),
 actor uuid not null,reference text not null check(length(reference) between 1 and 160),created_at timestamptz not null default clock_timestamp(),unique(plan_id,due_date)
);
create table bootik.bk_charge_settlements(
 id uuid primary key,occurrence_id uuid not null references bootik.bk_charge_occurrences(id),
 -- A verified scoped accounting entry is linked, never reposted. Link is not bank verification.
 entry_id uuid not null unique references bootik.bk_finance_entries(id),
 actor uuid not null,amount_fcfa numeric not null check(amount_fcfa>0),created_at timestamptz not null default clock_timestamp()
);
do $$ declare t text;begin foreach t in array array['bk_objectives','bk_charge_plans','bk_charge_occurrences','bk_charge_settlements'] loop
 execute format('alter table bootik.%I enable row level security',t);
 execute format('alter table bootik.%I force row level security',t);
 execute format('revoke all on bootik.%I from public,anon,authenticated',t);
 execute format('create policy bk_management_runtime on bootik.%I to bootik_runtime using(true) with check(true)',t);
 execute format('grant select,insert on bootik.%I to bootik_runtime',t);
end loop;end $$;

create function bootik.bk_objective_create(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare old bootik.bk_objectives%rowtype; k text; d date; last_day date; t bigint; why text; rev integer; today date;
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity,true);
 k:=p_data->>'period_type';why:=btrim(coalesce(p_data->>'reason',''));
 if p_id is null or k is null or k not in ('daily','monthly','annual') or coalesce(p_data->>'period_start','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or coalesce(p_data->>'target_fcfa','') !~ '^[0-9]{1,16}$' or length(why) not between 3 and 500 then raise exception 'BOOTIK_OBJECTIVE_INVALID';end if;
 d:=(p_data->>'period_start')::date;t:=(p_data->>'target_fcfa')::bigint;today:=(now() at time zone 'Africa/Douala')::date;
 if t not between 1 and 9007199254740991 or d<today-366 or d>today+366 or (k='monthly' and d<>date_trunc('month',d::timestamp)::date) or (k='annual' and d<>date_trunc('year',d::timestamp)::date) then raise exception 'BOOTIK_OBJECTIVE_INVALID';end if;
 last_day:=case k when 'daily' then d when 'monthly' then (d+interval '1 month'-interval '1 day')::date else (d+interval '1 year'-interval '1 day')::date end;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':goal:'||p_activity::text||p_site::text||k||d::text,0));
 select * into old from bootik.bk_objectives where id=p_id and organization_id=p_org and app_id=p_app;
 if found then
  if (old.activity_id,old.location_id,old.actor,old.period_type,old.period_start,old.target_fcfa,old.reason) is distinct from (p_activity,p_site,p_actor,k,d,t,why) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return old.id;
 end if;
 select coalesce(max(version),0)+1 into rev from bootik.bk_objectives where (organization_id,app_id,activity_id,location_id,period_type,period_start)=(p_org,p_app,p_activity,p_site,k,d);
 insert into bootik.bk_objectives(id,organization_id,app_id,activity_id,location_id,actor,period_type,period_start,period_end,version,target_fcfa,reason) values(p_id,p_org,p_app,p_activity,p_site,p_actor,k,d,last_day,rev,t,why);return p_id;
end $$;

create function bootik.bk_objective_state(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare u text; today date; advanced boolean; answer jsonb;
begin
 u:=bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity);today:=(now() at time zone 'Africa/Douala')::date;advanced:=bootik.bk_has_capability(p_org,p_app,u,'advanced_forecast');
 with latest as (
 select distinct on(period_type,period_start) * from bootik.bk_objectives where (organization_id,app_id,activity_id,location_id)=(p_org,p_app,p_activity,p_site) order by period_type,period_start,version desc
 ), recent as (select * from latest order by period_start desc,period_type limit 100),
 actual as (
 select o.*,coalesce(s.revenue,0) as achieved,greatest(0,least(today-1,o.period_end)-o.period_start+1) as elapsed,
 greatest(0,o.period_end-greatest(today-1,o.period_start-1)) as remaining,coalesce(s.complete_revenue,0) as complete_revenue
 from recent o left join lateral(
 select sum(total_fcfa) as revenue,sum(total_fcfa) filter(where created_at<today::timestamp at time zone 'Africa/Douala') as complete_revenue
 from bootik.bk_sales where (organization_id,app_id,activity_id,location_id)=(p_org,p_app,p_activity,p_site)
 and created_at>=o.period_start::timestamp at time zone 'Africa/Douala' and created_at<(o.period_end+1)::timestamp at time zone 'Africa/Douala' and created_at<=now()
 ) s on true
 ), calculated as (
 select a.*,case when advanced and elapsed>0 and remaining>0 then greatest(achieved,round(complete_revenue+complete_revenue/elapsed*remaining)) when advanced and remaining=0 then achieved end as projection
 from actual a
 )
 select jsonb_build_object('advanced_forecast',advanced,'as_of',today,'items',coalesce(jsonb_agg(jsonb_build_object(
 'id',id,'period_type',period_type,'period_start',period_start,'period_end',period_end,'version',version,'reason',reason,'target_fcfa',target_fcfa::text,
 'actual_fcfa',achieved::text,'progress_pct',round(achieved*100/target_fcfa,1),'remaining_days',remaining,
 'projection_fcfa',projection::text,'daily_recovery_fcfa',case when projection is not null and remaining>0 then ceil(greatest(0,target_fcfa-projection)/remaining)::text end
 ) order by period_start desc,period_type),'[]'::jsonb)) into answer from calculated;
 return answer;
end $$;

create function bootik.bk_charge_action(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare k text; pl bootik.bk_charge_plans%rowtype; oc bootik.bk_charge_occurrences%rowtype; st bootik.bk_charge_settlements%rowtype; e bootik.bk_finance_entries%rowtype;
 pid uuid; oid uuid; eid uuid; d date; end_d date; today date; a bigint; lbl text; cat text; cadence text; ctr text; ref text; paid numeric; expense_debit numeric; funding_credit numeric;
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity,true);
 k:=p_data->>'kind';today:=(now() at time zone 'Africa/Douala')::date;
 if p_id is null or k is null or k not in ('plan','occurrence','settle') then raise exception 'BOOTIK_CHARGE_INVALID';end if;
 if k='plan' then
  lbl:=btrim(coalesce(p_data->>'label',''));cat:=p_data->>'category';cadence:=p_data->>'cadence';ctr:=btrim(coalesce(p_data->>'cost_center',''));
  if length(lbl) not between 3 and 160 or cat is null or cadence is null or length(ctr)>100 or coalesce(p_data->>'first_due','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or coalesce(p_data->>'ends_on','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or coalesce(p_data->>'expected_fcfa','') !~ '^[0-9]{1,16}$' then raise exception 'BOOTIK_CHARGE_INVALID';end if;
  d:=(p_data->>'first_due')::date;end_d:=(p_data->>'ends_on')::date;a:=(p_data->>'expected_fcfa')::bigint;
  if d<today-366 or d>today+366 then raise exception 'BOOTIK_CHARGE_INVALID';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':charge:'||p_id::text,0));
  select * into pl from bootik.bk_charge_plans where id=p_id and organization_id=p_org and app_id=p_app;
  if found then if (pl.activity_id,pl.location_id,pl.actor,pl.label,pl.category,pl.cadence,pl.first_due,pl.ends_on,pl.expected_fcfa,pl.cost_center) is distinct from (p_activity,p_site,p_actor,lbl,cat,cadence,d,end_d,a,ctr) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return pl.id;end if;
  insert into bootik.bk_charge_plans(id,organization_id,app_id,activity_id,location_id,actor,label,category,cadence,first_due,ends_on,expected_fcfa,cost_center) values(p_id,p_org,p_app,p_activity,p_site,p_actor,lbl,cat,cadence,d,end_d,a,ctr);return p_id;
 elsif k='occurrence' then
  pid:=(p_data->>'plan_id')::uuid;
  select * into pl from bootik.bk_charge_plans where id=pid and (organization_id,app_id,activity_id,location_id)=(p_org,p_app,p_activity,p_site);
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  if coalesce(p_data->>'due_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or coalesce(p_data->>'actual_fcfa','') !~ '^[0-9]{1,16}$' then raise exception 'BOOTIK_CHARGE_INVALID';end if;
  d:=(p_data->>'due_date')::date;a:=(p_data->>'actual_fcfa')::bigint;ref:=btrim(coalesce(p_data->>'reference',''));
  if length(ref) not between 1 and 160 or not exists(select 1 from generate_series(0,case pl.cadence when 'once' then 0 when 'monthly' then 60 else 5 end) n where (pl.first_due+case pl.cadence when 'monthly' then n*interval '1 month' when 'annual' then n*interval '1 year' else interval '0 day' end)::date=d and d<=pl.ends_on) then raise exception 'BOOTIK_CHARGE_INVALID';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':charge-plan:'||pid::text,0));
  select * into oc from bootik.bk_charge_occurrences where id=p_id and plan_id=pid;
  if found then if (oc.actor,oc.due_date,oc.actual_fcfa,oc.reference) is distinct from (p_actor,d,a,ref) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return oc.id;end if;
  insert into bootik.bk_charge_occurrences(id,plan_id,due_date,actual_fcfa,actor,reference) values(p_id,pid,d,a,p_actor,ref);return p_id;
 else
  oid:=(p_data->>'occurrence_id')::uuid;eid:=(p_data->>'entry_id')::uuid;
  select c.* into oc from bootik.bk_charge_occurrences c join bootik.bk_charge_plans p on p.id=c.plan_id where c.id=oid and (p.organization_id,p.app_id,p.activity_id,p.location_id)=(p_org,p_app,p_activity,p_site);
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  select * into e from bootik.bk_finance_entries where id=eid and (organization_id,app_id,activity_id,location_id)=(p_org,p_app,p_activity,p_site);
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  -- Only payment-like journal entries, not revenues or supplier stock purchases. Explicit allocation.
  select coalesce(sum((l->>'debit_fcfa')::numeric) filter(where ac.category in ('expense','payable')),0),coalesce(sum((l->>'credit_fcfa')::numeric) filter(where ac.category in ('cash','bank','mobile_money')),0)
   into expense_debit,funding_credit from jsonb_array_elements(e.lines) l join bootik.bk_finance_accounts ac on ac.id=(l->>'account_id')::uuid and (ac.organization_id,ac.app_id,ac.activity_id)=(p_org,p_app,p_activity);
  if e.source_kind not in ('manual','cash_expense') or expense_debit<>e.amount_fcfa or funding_credit<>e.amount_fcfa then raise exception 'BOOTIK_CHARGE_ENTRY_INVALID';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':charge-occurrence:'||oid::text,0));
  select * into st from bootik.bk_charge_settlements where id=p_id and occurrence_id=oid;
  if found then if (st.actor,st.entry_id) is distinct from (p_actor,eid) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return st.id;end if;
  select coalesce(sum(amount_fcfa),0) into paid from bootik.bk_charge_settlements where occurrence_id=oid;
  if paid+e.amount_fcfa>oc.actual_fcfa then raise exception 'BOOTIK_CHARGE_OVERPAYMENT';end if;
  insert into bootik.bk_charge_settlements(id,occurrence_id,entry_id,actor,amount_fcfa) values(p_id,oid,eid,p_actor,e.amount_fcfa);return p_id;
 end if;
end $$;

create function bootik.bk_charge_state(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare today date; answer jsonb;
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity);today:=(now() at time zone 'Africa/Douala')::date;
 with plans as (select * from bootik.bk_charge_plans where (organization_id,app_id,activity_id,location_id)=(p_org,p_app,p_activity,p_site)),
 slots as (
 select p.id as plan_id,p.label,p.category,p.cost_center,p.expected_fcfa,ds.due_date from plans p cross join lateral
 (select (p.first_due+case p.cadence when 'monthly' then n*interval '1 month' when 'annual' then n*interval '1 year' else interval '0 day' end)::date as due_date from generate_series(0,case p.cadence when 'once' then 0 when 'monthly' then 60 else 5 end) n) ds
 where ds.due_date<=p.ends_on and ds.due_date<=today+90
 ), slots_state as (
 select s.*,o.id as occurrence_id,o.actual_fcfa,o.reference,coalesce(paid.amount,0) as paid_fcfa,
 case when o.id is null then case when s.due_date<today then 'overdue_unconfirmed' else 'planned' end
 when coalesce(paid.amount,0)=o.actual_fcfa then 'settled_recorded'
 when s.due_date<today then 'overdue' when coalesce(paid.amount,0)>0 then 'partial' else 'open' end as state
 from slots s left join bootik.bk_charge_occurrences o on o.plan_id=s.plan_id and o.due_date=s.due_date
 left join lateral(select sum(amount_fcfa) as amount from bootik.bk_charge_settlements where occurrence_id=o.id) paid on true
 ), visible as (select * from slots_state order by due_date desc,plan_id limit 200),
 eligible as (
 select e.id,e.entry_date,e.label,e.amount_fcfa::text as amount_fcfa from bootik.bk_finance_entries e
 where (e.organization_id,e.app_id,e.activity_id,e.location_id)=(p_org,p_app,p_activity,p_site) and e.source_kind in ('manual','cash_expense')
 and not exists(select 1 from bootik.bk_charge_settlements where entry_id=e.id)
 and (select coalesce(sum((l->>'debit_fcfa')::numeric) filter(where ac.category in ('expense','payable')),0)=e.amount_fcfa and coalesce(sum((l->>'credit_fcfa')::numeric) filter(where ac.category in ('cash','bank','mobile_money')),0)=e.amount_fcfa from jsonb_array_elements(e.lines) l join bootik.bk_finance_accounts ac on ac.id=(l->>'account_id')::uuid and (ac.organization_id,ac.app_id,ac.activity_id)=(p_org,p_app,p_activity))
 order by e.entry_date desc,e.id limit 100
 )
 select jsonb_build_object('as_of',today,'plans_count',(select count(*) from plans),'slot_count',(select count(*) from slots_state),
 'items',coalesce((select jsonb_agg(jsonb_build_object('plan_id',plan_id,'label',label,'category',category,'cost_center',cost_center,'due_date',due_date,'expected_fcfa',expected_fcfa::text,'occurrence_id',occurrence_id,'actual_fcfa',actual_fcfa::text,'reference',reference,'paid_fcfa',paid_fcfa::text,'state',state) order by due_date desc,plan_id) from visible),'[]'::jsonb),
 'eligible_entries',coalesce((select jsonb_agg(to_jsonb(eligible) order by entry_date desc,id) from eligible),'[]'::jsonb),
 'confirmed_outstanding_fcfa',coalesce((select sum(actual_fcfa-paid_fcfa) from slots_state where occurrence_id is not null),0)::text,
 'planned_unconfirmed_fcfa',coalesce((select sum(expected_fcfa) from slots_state where occurrence_id is null),0)::text) into answer;
 return answer;
end $$;
revoke all on function bootik.bk_objective_create(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_objective_state(uuid,uuid,uuid,uuid,uuid),bootik.bk_charge_action(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_charge_state(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function bootik.bk_objective_create(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_objective_state(uuid,uuid,uuid,uuid,uuid),bootik.bk_charge_action(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_charge_state(uuid,uuid,uuid,uuid,uuid) to bootik_runtime;
commit;
