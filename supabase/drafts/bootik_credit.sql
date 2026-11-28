begin;
-- NAXA SERVICES management records + ZIPPLE accounting aging, specialized BOOTIK sale-linked debts.
create table bootik.bk_credit_limits(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,activity_id uuid not null,location_id uuid not null,customer_id uuid not null,actor uuid not null,
 limit_fcfa bigint not null check(limit_fcfa between 0 and 9007199254740991),reason text not null check(length(reason) between 3 and 500),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(customer_id,organization_id,activity_id,app_id) references bootik.bk_customers(id,organization_id,activity_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id)
);
create index bk_credit_limit_latest on bootik.bk_credit_limits(organization_id,app_id,activity_id,location_id,customer_id,created_at desc,id);
create table bootik.bk_customer_receivables(
 checkout_id uuid primary key references bootik.bk_cash_checkouts(id),organization_id uuid not null,app_id uuid not null,activity_id uuid not null,location_id uuid not null,customer_id uuid not null,
 due_date date not null,amount_fcfa bigint not null check(amount_fcfa>0),created_at timestamptz not null default clock_timestamp(),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(customer_id,organization_id,activity_id,app_id) references bootik.bk_customers(id,organization_id,activity_id,app_id)
);
create table bootik.bk_credit_settlements(
 id uuid primary key,checkout_id uuid not null references bootik.bk_customer_receivables(checkout_id),
 entry_id uuid not null unique references bootik.bk_finance_entries(id),actor uuid not null,amount_fcfa numeric not null check(amount_fcfa>0),
 created_at timestamptz not null default clock_timestamp()
);
do $$ declare t text;begin foreach t in array array['bk_credit_limits','bk_customer_receivables','bk_credit_settlements'] loop
 execute format('alter table bootik.%I enable row level security',t);execute format('alter table bootik.%I force row level security',t);
 execute format('revoke all on bootik.%I from public,anon,authenticated',t);execute format('create policy bk_credit_runtime on bootik.%I to bootik_runtime using(true) with check(true)',t);
 execute format('grant select,insert on bootik.%I to bootik_runtime',t);
end loop;end $$;
create function bootik.bk_credit_outstanding(p_org uuid,p_app uuid,p_site uuid,p_activity uuid,p_customer uuid)
returns numeric language sql stable security invoker set search_path=pg_catalog,bootik as $$
 select coalesce(sum(r.amount_fcfa-coalesce(paid.total,0)),0) from bootik.bk_customer_receivables r
 left join lateral(select sum(amount_fcfa) as total from bootik.bk_credit_settlements where checkout_id=r.checkout_id) paid on true
 where (r.organization_id,r.app_id,r.location_id,r.activity_id,r.customer_id)=(p_org,p_app,p_site,p_activity,p_customer);
$$;
create function bootik.bk_credit_create(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_checkout uuid,p_customer uuid,p_due date,p_amount bigint)
returns void language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare lim bigint;today date;
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity,true);
 today:=(now() at time zone 'Africa/Douala')::date;
 if p_customer is null or p_due is null or p_due<today or p_due>today+365 or p_amount is null or p_amount<=0 then raise exception 'BOOTIK_CREDIT_INVALID';end if;
 if not exists(select 1 from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions s on s.id=c.session_id join bootik.bk_registers r on r.id=s.register_id where c.id=p_checkout and c.actor=p_actor and c.customer_id=p_customer and c.credit_fcfa=p_amount and (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site)) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':credit:'||p_activity::text||p_site::text||p_customer::text,0));
 select limit_fcfa into lim from bootik.bk_credit_limits where (organization_id,app_id,activity_id,location_id,customer_id)=(p_org,p_app,p_activity,p_site,p_customer) order by created_at desc,id desc limit 1;
 if lim is null or bootik.bk_credit_outstanding(p_org,p_app,p_site,p_activity,p_customer)+p_amount>lim then raise exception 'BOOTIK_CREDIT_LIMIT';end if;
 insert into bootik.bk_customer_receivables(checkout_id,organization_id,app_id,activity_id,location_id,customer_id,due_date,amount_fcfa) values(p_checkout,p_org,p_app,p_activity,p_site,p_customer,p_due,p_amount);
end $$;
create function bootik.bk_credit_action(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare k text;cid uuid;chk uuid;eid uuid;lim bigint;why text;old_limit bootik.bk_credit_limits%rowtype;old_settle bootik.bk_credit_settlements%rowtype;r bootik.bk_customer_receivables%rowtype;e bootik.bk_finance_entries%rowtype;paid numeric;funds numeric;receivable numeric;
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity,true);
 k:=p_data->>'kind';
 if p_id is null or k is null or k not in ('limit','settle') then raise exception 'BOOTIK_CREDIT_INVALID';end if;
 if k='limit' then
  if not exists(select 1 from bootik.bk_members where organization_id=p_org and app_id=p_app and user_id=p_actor and role='promoteur') then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  cid:=(p_data->>'customer_id')::uuid;why:=btrim(coalesce(p_data->>'reason',''));
  if cid is null or coalesce(p_data->>'limit_fcfa','') !~ '^[0-9]{1,16}$' or length(why) not between 3 and 500 then raise exception 'BOOTIK_CREDIT_INVALID';end if;
  lim:=(p_data->>'limit_fcfa')::bigint;
  if not exists(select 1 from bootik.bk_customers where id=cid and organization_id=p_org and app_id=p_app and activity_id=p_activity and status='active') then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':credit:'||p_activity::text||p_site::text||cid::text,0));
  select * into old_limit from bootik.bk_credit_limits where id=p_id and organization_id=p_org and app_id=p_app;
  if found then
   if (old_limit.activity_id,old_limit.location_id,old_limit.actor,old_limit.customer_id,old_limit.limit_fcfa,old_limit.reason) is distinct from (p_activity,p_site,p_actor,cid,lim,why) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return old_limit.id;
  end if;
  if lim<bootik.bk_credit_outstanding(p_org,p_app,p_site,p_activity,cid) then raise exception 'BOOTIK_CREDIT_LIMIT';end if;
  insert into bootik.bk_credit_limits(id,organization_id,app_id,activity_id,location_id,customer_id,actor,limit_fcfa,reason) values(p_id,p_org,p_app,p_activity,p_site,cid,p_actor,lim,why);return p_id;
 else
  chk:=(p_data->>'checkout_id')::uuid;eid:=(p_data->>'entry_id')::uuid;
  select * into r from bootik.bk_customer_receivables where checkout_id=chk and (organization_id,app_id,activity_id,location_id)=(p_org,p_app,p_activity,p_site);
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  select * into e from bootik.bk_finance_entries where id=eid and (organization_id,app_id,activity_id,location_id)=(p_org,p_app,p_activity,p_site);
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  select coalesce(sum((l->>'debit_fcfa')::numeric) filter(where ac.category in ('cash','bank','mobile_money')),0),coalesce(sum((l->>'credit_fcfa')::numeric) filter(where ac.category='receivable'),0)
  into funds,receivable from jsonb_array_elements(e.lines) l join bootik.bk_finance_accounts ac on ac.id=(l->>'account_id')::uuid and (ac.organization_id,ac.app_id,ac.activity_id)=(p_org,p_app,p_activity);
  if e.source_kind not in ('manual','cash_in') or funds<>e.amount_fcfa or receivable<>e.amount_fcfa or e.entry_date<(r.created_at at time zone 'Africa/Douala')::date then raise exception 'BOOTIK_CREDIT_ENTRY_INVALID';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':credit:'||p_activity::text||p_site::text||r.customer_id::text,0));
  select * into old_settle from bootik.bk_credit_settlements where id=p_id and checkout_id=chk;
  if found then
   if (old_settle.actor,old_settle.entry_id) is distinct from (p_actor,eid) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return old_settle.id;
  end if;
  select coalesce(sum(amount_fcfa),0) into paid from bootik.bk_credit_settlements where checkout_id=chk;
  if paid+e.amount_fcfa>r.amount_fcfa then raise exception 'BOOTIK_CREDIT_OVERPAYMENT';end if;
  insert into bootik.bk_credit_settlements(id,checkout_id,entry_id,actor,amount_fcfa) values(p_id,chk,eid,p_actor,e.amount_fcfa);return p_id;
 end if;
end $$;
create function bootik.bk_credit_state(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare answer jsonb;today date;
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity);today:=(now() at time zone 'Africa/Douala')::date;
 with debts as (
 select r.checkout_id,r.customer_id,c.display_name,r.due_date,r.amount_fcfa,coalesce(p.amount,0) as settled,r.amount_fcfa-coalesce(p.amount,0) as outstanding
 from bootik.bk_customer_receivables r join bootik.bk_customers c on c.id=r.customer_id
 left join lateral(select sum(amount_fcfa) as amount from bootik.bk_credit_settlements where checkout_id=r.checkout_id) p on true
 where (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site)
 ), visible as (select * from debts order by (outstanding>0) desc,due_date,checkout_id limit 200),
 clients as (
 select c.id,c.display_name,coalesce(l.limit_fcfa,0)::text as limit_fcfa,coalesce(d.amount,0)::text as outstanding_fcfa
 from bootik.bk_customers c left join lateral(select limit_fcfa from bootik.bk_credit_limits l where (l.organization_id,l.app_id,l.activity_id,l.location_id,l.customer_id)=(p_org,p_app,p_activity,p_site,c.id) order by created_at desc,id desc limit 1) l on true
 left join lateral(select sum(outstanding) as amount from debts where customer_id=c.id) d on true
 where (c.organization_id,c.app_id,c.activity_id)=(p_org,p_app,p_activity) and c.status='active' order by c.display_name,c.id limit 500
 ), eligible as (
 select e.id,e.entry_date,e.label,e.amount_fcfa::text as amount_fcfa from bootik.bk_finance_entries e
 where (e.organization_id,e.app_id,e.activity_id,e.location_id)=(p_org,p_app,p_activity,p_site) and e.source_kind in ('manual','cash_in')
 and not exists(select 1 from bootik.bk_credit_settlements where entry_id=e.id)
 and (select coalesce(sum((l->>'debit_fcfa')::numeric) filter(where ac.category in ('cash','bank','mobile_money')),0)=e.amount_fcfa and coalesce(sum((l->>'credit_fcfa')::numeric) filter(where ac.category='receivable'),0)=e.amount_fcfa from jsonb_array_elements(e.lines) l join bootik.bk_finance_accounts ac on ac.id=(l->>'account_id')::uuid and (ac.organization_id,ac.app_id,ac.activity_id)=(p_org,p_app,p_activity))
 order by e.entry_date desc,e.id limit 100
 )
 select jsonb_build_object('as_of',today,'customers',coalesce((select jsonb_agg(to_jsonb(clients) order by display_name,id) from clients),'[]'::jsonb),
 'items',coalesce((select jsonb_agg(jsonb_build_object('checkout_id',checkout_id,'customer_id',customer_id,'display_name',display_name,'due_date',due_date,'amount_fcfa',amount_fcfa::text,'settled_fcfa',settled::text,'outstanding_fcfa',outstanding::text,'state',case when outstanding=0 then 'settled_recorded' when due_date<today then 'overdue' when settled>0 then 'partial' else 'open' end) order by due_date,checkout_id) from visible),'[]'::jsonb),
 'eligible_entries',coalesce((select jsonb_agg(to_jsonb(eligible) order by entry_date desc,id) from eligible),'[]'::jsonb),
 'total_outstanding_fcfa',coalesce((select sum(outstanding) from debts),0)::text,'overdue_fcfa',coalesce((select sum(outstanding) from debts where due_date<today),0)::text,
 'aging',jsonb_build_object('not_due',coalesce((select sum(outstanding) from debts where due_date>=today),0)::text,'1_30',coalesce((select sum(outstanding) from debts where today-due_date between 1 and 30),0)::text,'31_60',coalesce((select sum(outstanding) from debts where today-due_date between 31 and 60),0)::text,'61_90',coalesce((select sum(outstanding) from debts where today-due_date between 61 and 90),0)::text,'over_90',coalesce((select sum(outstanding) from debts where today-due_date>90),0)::text)) into answer;
 return answer;
end $$;
revoke all on function bootik.bk_credit_outstanding(uuid,uuid,uuid,uuid,uuid),bootik.bk_credit_create(uuid,uuid,uuid,uuid,uuid,uuid,uuid,date,bigint),bootik.bk_credit_action(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_credit_state(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function bootik.bk_credit_outstanding(uuid,uuid,uuid,uuid,uuid),bootik.bk_credit_create(uuid,uuid,uuid,uuid,uuid,uuid,uuid,date,bigint),bootik.bk_credit_action(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_credit_state(uuid,uuid,uuid,uuid,uuid) to bootik_runtime;
commit;
