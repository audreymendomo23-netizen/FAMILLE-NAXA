begin;
-- NAXA SERVICES v24/v25: opt-in, versioned commission terms and human reconciliation.
create table bootik.bk_staff_events(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,location_id uuid not null,activity_id uuid not null,actor uuid not null,member_id uuid not null,
 kind text not null check(kind in ('shift','rule','commission','bonus','advance')),
 payload jsonb not null,rule_id uuid references bootik.bk_staff_events(id),checkout_id uuid references bootik.bk_cash_checkouts(id),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id),
 foreign key(organization_id,app_id,member_id) references bootik.bk_members(organization_id,app_id,user_id),
 check((kind='commission')=(rule_id is not null and checkout_id is not null))
);
create unique index bk_staff_commission_once on bootik.bk_staff_events(checkout_id) where kind='commission';
create index bk_staff_scope on bootik.bk_staff_events(organization_id,app_id,location_id,activity_id,member_id,created_at desc);
alter table bootik.bk_staff_events enable row level security;
alter table bootik.bk_staff_events force row level security;
revoke all on bootik.bk_staff_events from public,anon,authenticated;
create policy bk_staff_runtime on bootik.bk_staff_events to bootik_runtime using(true) with check(true);
grant select,insert on bootik.bk_staff_events to bootik_runtime;
create function bootik.bk_staff_scope(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns void language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity,true);
 if not exists(select 1 from bootik.bk_members where organization_id=p_org and app_id=p_app and user_id=p_actor and role='promoteur' and active) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
end $$;
create function bootik.bk_staff_action(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare k text;mid uuid;old bootik.bk_staff_events%rowtype;rule bootik.bk_staff_events%rowtype;sale bootik.bk_cash_checkouts%rowtype;chk uuid;day0 date;t1 time;t2 time;rate integer;amount bigint;why text;
begin
 perform bootik.bk_staff_scope(p_org,p_app,p_actor,p_site,p_activity);
 k:=p_data->>'kind';mid:=(p_data->>'member_id')::uuid;why:=btrim(coalesce(p_data->>'reason',''));
 if p_id is null or mid is null or k is null or k not in ('shift','rule','commission','bonus','advance') or length(why) not between 3 and 500 then raise exception 'BOOTIK_STAFF_INVALID';end if;
 perform bootik.bk_attendance_scope(p_org,p_app,mid,p_site,p_activity);
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':loyalty:'||p_site::text||p_activity::text,0));
 select * into old from bootik.bk_staff_events where id=p_id and organization_id=p_org and app_id=p_app;
 if found then
  if (old.actor,old.location_id,old.activity_id,old.member_id,old.kind,old.payload) is distinct from (p_actor,p_site,p_activity,mid,k,p_data) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return old.id;
 end if;
 if k='shift' then
  day0:=(p_data->>'day')::date;t1:=(p_data->>'start')::time;t2:=(p_data->>'end')::time;
  if day0 is null or t1 is null or t2 is null or t1>=t2 then raise exception 'BOOTIK_SHIFT_INVALID';end if;
 elsif k='rule' then
  rate:=(p_data->>'rate_bps')::integer;
  if rate is null or rate not between 0 and 10000 or jsonb_typeof(p_data->'enabled') is distinct from 'boolean' then raise exception 'BOOTIK_COMMISSION_RULE_INVALID';end if;
 elsif k='commission' then
  chk:=(p_data->>'checkout_id')::uuid;
  select c.* into sale from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id
  where c.id=chk and c.actor=mid and c.cash_fcfa=c.total_fcfa and c.total_fcfa>0 and c.credit_fcfa=0 and c.noncash_fcfa=0 and (r.organization_id,r.app_id,r.location_id,r.activity_id)=(p_org,p_app,p_site,p_activity);
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  select * into rule from bootik.bk_staff_events where (organization_id,app_id,location_id,activity_id,member_id,kind)=(p_org,p_app,p_site,p_activity,mid,'rule') and created_at<=sale.created_at order by created_at desc,id desc limit 1;
  if not found or not (rule.payload->>'enabled')::boolean then raise exception 'BOOTIK_COMMISSION_DISABLED';end if;
 else
  amount:=(p_data->>'amount_fcfa')::bigint;
  if amount is null or amount not between 1 and 1000000000 then raise exception 'BOOTIK_STAFF_AMOUNT';end if;
 end if;
 insert into bootik.bk_staff_events(id,organization_id,app_id,location_id,activity_id,actor,member_id,kind,payload,rule_id,checkout_id)
 values(p_id,p_org,p_app,p_site,p_activity,p_actor,mid,k,p_data,case when k='commission' then rule.id end,chk);return p_id;
end $$;
create function bootik.bk_staff_state(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare answer jsonb;
begin
 perform bootik.bk_staff_scope(p_org,p_app,p_actor,p_site,p_activity);
 with members as (
 select m.user_id as id,coalesce(p.display_name,m.user_id::text) as name,m.role from bootik.bk_members m join bootik.bk_member_sites ms using(organization_id,app_id,user_id) left join bootik.bk_member_profiles p using(organization_id,app_id,user_id)
 where (m.organization_id,m.app_id,ms.location_id)=(p_org,p_app,p_site) and m.active and bootik.bk_can_access_activity(p_org,p_app,m.user_id,p_site,p_activity) and bootik.bk_resource_activity_access(p_org,p_app,m.user_id,p_site,p_activity)
 ), events as (
 select e.id,e.member_id,e.kind,e.payload,e.checkout_id,e.created_at,
 case when e.kind='commission' then round(greatest(0,c.total_fcfa-coalesce(ret.amount,0))*(rule.payload->>'rate_bps')::numeric/10000)::text end as adjusted_fcfa
 from bootik.bk_staff_events e left join bootik.bk_staff_events rule on rule.id=e.rule_id left join bootik.bk_cash_checkouts c on c.id=e.checkout_id
 left join lateral(select sum(amount_fcfa) as amount from bootik.bk_customer_returns where checkout_id=c.id) ret on true
 where (e.organization_id,e.app_id,e.location_id,e.activity_id)=(p_org,p_app,p_site,p_activity) order by e.created_at desc,e.id desc limit 300
 ), purchases as (
 select c.id,c.actor as member_id,c.total_fcfa::text,c.receipt_snapshot->>'number' as number,c.created_at from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id
 where (r.organization_id,r.app_id,r.location_id,r.activity_id)=(p_org,p_app,p_site,p_activity) and c.total_fcfa>0 and c.cash_fcfa=c.total_fcfa and c.credit_fcfa=0 and c.noncash_fcfa=0 and not exists(select 1 from bootik.bk_staff_events where checkout_id=c.id) order by c.created_at desc,c.id limit 100
 )
 select jsonb_build_object('members',coalesce((select jsonb_agg(to_jsonb(members) order by name) from members),'[]'::jsonb),'events',coalesce((select jsonb_agg(to_jsonb(events) order by created_at desc,id) from events),'[]'::jsonb),'purchases',coalesce((select jsonb_agg(to_jsonb(purchases) order by created_at desc,id) from purchases),'[]'::jsonb)) into answer;
 return answer;
end $$;
revoke all on function bootik.bk_staff_scope(uuid,uuid,uuid,uuid,uuid),bootik.bk_staff_state(uuid,uuid,uuid,uuid,uuid),bootik.bk_staff_action(uuid,uuid,uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function bootik.bk_staff_scope(uuid,uuid,uuid,uuid,uuid),bootik.bk_staff_state(uuid,uuid,uuid,uuid,uuid),bootik.bk_staff_action(uuid,uuid,uuid,uuid,uuid,uuid,jsonb) to bootik_runtime;
commit;
