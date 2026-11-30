-- B5 CAP-23/27: isolated candidate, existing tenant identity and lease remain authoritative.
begin;
create table public.ly_n5_maintenance_request(
 id uuid primary key, org_id uuid not null, lease_id uuid not null,
 tenant_id uuid not null references public.ly_auth_accounts(id),
 title text not null check(length(trim(title)) between 1 and 120),
 description text not null check(length(trim(description)) between 10 and 2000),
 state text not null check(state in ('received','awaiting_landlord_reactivation')),
 created_at timestamptz not null default now(),
 foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id)
);
alter table public.ly_n5_maintenance_request enable row level security;
revoke all on public.ly_n5_maintenance_request from public,anon,authenticated;
grant select,insert on public.ly_n5_maintenance_request to service_role;
create function public.ly_n5_tenant_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $n5$
declare l record; existing public.ly_n5_maintenance_request%rowtype; eid uuid; ttl text; descr text; next_state text;
begin
 if not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_personal_tenants t on t.account_id=a.id and t.personal_org_id=a.org_id join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked where a.id=p_actor and a.org_id=p_org and a.role_code='tenant' and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1']) then return null; end if;
 if p_operation='dossiers' then
  return jsonb_build_object('ok',true,'data',coalesce((select jsonb_agg(jsonb_build_object('lease_id',x.id,'membership_id',m.id,'unit',u.label,'landlord',o.name,'site',s.name,'starts_on',x.starts_on,'ends_on',x.ends_on,'monthly_rent',x.monthly_rent,'subscription_active',public.ly_bill_active(x.org_id),'closed',exists(select 1 from public.ly_property_lease_close c where c.lease_id=x.id)) order by x.id) from public.ly_property_lease x join public.ly_auth_tenant_memberships m on m.id=x.membership_id and m.landlord_org_id=x.org_id join public.ly_property_unit u on u.id=x.unit_id and u.org_id=x.org_id and u.site_id=m.site_id join public.ly_auth_sites s on s.id=m.site_id and s.org_id=x.org_id and s.active join public.ly_auth_orgs o on o.id=x.org_id and o.active where m.tenant_id=p_actor and m.state='active'),'[]'::jsonb));
 end if;
 if p_operation not in ('maintenance_create','maintenance_list') or jsonb_typeof(p_input) is distinct from 'object' then return null; end if;
 if coalesce(p_input->>'lease_id','') !~ '^[0-9a-fA-F-]{36}$' then return null; end if;
 select x.id,x.org_id,x.ends_on,x.starts_on into l from public.ly_property_lease x join public.ly_auth_tenant_memberships m on m.id=x.membership_id and m.landlord_org_id=x.org_id join public.ly_property_unit u on u.id=x.unit_id and u.org_id=x.org_id and u.site_id=m.site_id join public.ly_auth_sites s on s.id=m.site_id and s.org_id=x.org_id and s.active join public.ly_auth_orgs o on o.id=x.org_id and o.active where x.id=(p_input->>'lease_id')::uuid and m.tenant_id=p_actor and m.state='active';
 if not found then return null; end if;
 if p_operation='maintenance_list' then return jsonb_build_object('ok',true,'data',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'description',r.description,'state',r.state,'created_at',r.created_at) order by r.created_at,r.id) from public.ly_n5_maintenance_request r where r.lease_id=l.id and r.org_id=l.org_id and r.tenant_id=p_actor),'[]'::jsonb)); end if;
 if l.starts_on>(now() at time zone 'Africa/Douala')::date or l.ends_on<(now() at time zone 'Africa/Douala')::date or exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id) then return null; end if;
 if coalesce(p_input->>'event_id','') !~ '^[0-9a-fA-F-]{36}$' then return null; end if;
 eid:=(p_input->>'event_id')::uuid; ttl:=trim(p_input->>'title'); descr:=trim(p_input->>'description');
 if ttl is null or descr is null or length(ttl) not between 1 and 120 or length(descr) not between 10 and 2000 then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5:'||eid::text,0));
 select * into existing from public.ly_n5_maintenance_request where id=eid;
 if found then
  if existing.tenant_id<>p_actor or existing.lease_id<>l.id or existing.title<>ttl or existing.description<>descr then return null; end if;
  return jsonb_build_object('ok',true,'id',existing.id,'state',existing.state);
 end if;
 next_state:=case when public.ly_bill_active(l.org_id) then 'received' else 'awaiting_landlord_reactivation' end;
 insert into public.ly_n5_maintenance_request(id,org_id,lease_id,tenant_id,title,description,state) values(eid,l.org_id,l.id,p_actor,ttl,descr,next_state);
 return jsonb_build_object('ok',true,'id',eid,'state',next_state);
exception when invalid_text_representation then return null;
end $n5$;
revoke all on function public.ly_n5_tenant_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_tenant_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
commit;

-- B5 application persistence and server-authoritative operations.
begin;
alter table public.ly_n5_maintenance_request drop constraint ly_n5_maintenance_request_state_check;
alter table public.ly_n5_maintenance_request add constraint ly_n5_maintenance_request_state_check check(state in ('received','awaiting_landlord_reactivation','qualified','clarification_requested','assigned','in_progress','work_completed','rework_requested','closed'));
alter table public.ly_n5_maintenance_request add column priority text check(priority in ('low','normal','urgent','critical')), add column assignee_id uuid references public.ly_auth_accounts(id);
grant update on public.ly_n5_maintenance_request to service_role;
create table public.ly_n5_listing(
 id uuid primary key,org_id uuid not null references public.ly_auth_orgs(id),unit_id uuid,actor uuid not null references public.ly_auth_accounts(id),
 title text not null check(length(trim(title)) between 1 and 120),description text not null check(length(trim(description)) between 10 and 2000),
 city text not null check(length(trim(city)) between 1 and 120),neighborhood text not null check(length(neighborhood)<=120),property_type text not null default '' check(length(property_type)<=80),
 rent bigint check(rent between 1 and 1000000000),partner boolean not null,state text not null check(state in ('draft','published','withdrawn','under_review')),
 duration_days integer check(duration_days between 1 and 365),expires_at timestamptz,created_at timestamptz not null default now(),
 foreign key(unit_id,org_id) references public.ly_property_unit(id,org_id),
 check((partner and unit_id is not null and rent is not null and duration_days is null) or (not partner and unit_id is null and duration_days is not null))
);
-- These directories and acknowledgements are populated only by a trusted integration, never by a browser.
-- Manual external settlement evidence; never a bank confirmation or automatic billing.
create table public.ly_n5_assisted_settlement(
 id uuid primary key,org_id uuid not null references public.ly_auth_orgs(id),
 external_landlord_ref text not null check(length(trim(external_landlord_ref)) between 3 and 120),
 payment_reference text not null check(length(trim(payment_reference)) between 3 and 160),
 amount bigint not null check(amount>=500 and amount<=1000000000 and amount%500=0),
 declared_on date not null,channel text not null check(channel in ('cash','mtn_momo','orange_money','bank','other')),
 declared_by uuid not null references public.ly_auth_accounts(id),
 validation_note text not null check(length(trim(validation_note)) between 10 and 500),
 created_at timestamptz not null default now(),unique(org_id,payment_reference)
);
create table public.ly_n5_assisted_activation(
 id uuid primary key,listing_id uuid not null references public.ly_n5_listing(id),settlement_id uuid not null references public.ly_n5_assisted_settlement(id),
 actor uuid not null references public.ly_auth_accounts(id),started_at timestamptz not null,expires_at timestamptz not null,
 note text not null check(length(trim(note)) between 10 and 500),unique(listing_id,settlement_id)
);
alter table public.ly_n5_assisted_settlement enable row level security;
alter table public.ly_n5_assisted_activation enable row level security;
revoke all on public.ly_n5_assisted_settlement,public.ly_n5_assisted_activation from public,anon,authenticated;
grant select,insert on public.ly_n5_assisted_settlement,public.ly_n5_assisted_activation to service_role;
create table public.ly_n5_provider(
 id uuid primary key,name text not null,category text not null check(category in ('repair','carpentry')),city text not null,neighborhood text not null default '',specialty text not null default '',active boolean not null default false,available boolean not null default false,verified_at timestamptz not null
);
create table public.ly_n5_mission(
 id uuid primary key,org_id uuid not null references public.ly_auth_orgs(id),request_id uuid not null references public.ly_n5_maintenance_request(id),provider_id uuid references public.ly_n5_provider(id),
 category text not null check(category in ('repair','carpentry')),city text not null,neighborhood text not null default '',description text not null check(length(trim(description)) between 10 and 2000),
 state text not null check(state in ('draft','pending_transmission','acknowledged','accepted','refused','withdrawn','completed')),mode text check(mode in ('direct','network')),acknowledged_at timestamptz,created_at timestamptz not null default now()
);
create table public.ly_n5_quote(
 id uuid primary key,mission_id uuid not null references public.ly_n5_mission(id),amount bigint not null check(amount between 1 and 1000000000),state text not null check(state in ('submitted','approved','revision_requested')),valid_until timestamptz not null,received_at timestamptz not null
);
create table public.ly_n5_conversation(
 id uuid primary key,mission_id uuid not null references public.ly_n5_mission(id),provider_id uuid not null references public.ly_n5_provider(id),active boolean not null default false,authorized_at timestamptz not null
);
create table public.ly_n5_message(
 id uuid primary key,conversation_id uuid not null references public.ly_n5_conversation(id),actor uuid references public.ly_auth_accounts(id),body text not null check(length(trim(body)) between 1 and 2000),state text not null check(state in ('pending_transmission','server_received','delivered','read')),created_at timestamptz not null default now()
);
create table public.ly_n5_message_read(
 conversation_id uuid not null references public.ly_n5_conversation(id),actor uuid not null references public.ly_auth_accounts(id),read_at timestamptz not null,primary key(conversation_id,actor)
);
create table public.ly_n5_camera_link(
 id uuid primary key,org_id uuid not null,site_id uuid not null,camera_id uuid not null,actor uuid not null references public.ly_auth_accounts(id),
 state text not null check(state in ('pending_verification','verified','revoked')),last_seen_at timestamptz,created_at timestamptz not null default now(),foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id)
);
-- Separate camera permission; ordinary property management rights never authorize camera access.
create table public.ly_n5_camera_grant(
 link_id uuid not null references public.ly_n5_camera_link(id),account_id uuid not null references public.ly_auth_accounts(id),
 granted_by uuid not null references public.ly_auth_accounts(id),granted_at timestamptz not null default now(),active boolean not null default true,
 primary key(link_id,account_id)
);
alter table public.ly_n5_camera_grant enable row level security;
revoke all on public.ly_n5_camera_grant from public,anon,authenticated;
grant select,insert,update on public.ly_n5_camera_grant to service_role;
create table public.ly_n5_app_event(
 id uuid primary key,org_id uuid not null references public.ly_auth_orgs(id),actor uuid not null references public.ly_auth_accounts(id),operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now()
);
do $acl$ declare t text;begin foreach t in array array['ly_n5_listing','ly_n5_provider','ly_n5_mission','ly_n5_quote','ly_n5_conversation','ly_n5_message','ly_n5_message_read','ly_n5_camera_link','ly_n5_app_event'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update on public.%I to service_role',t);
end loop;end $acl$;
create function public.ly_n5_unit_available(p_unit uuid,p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select exists(select 1 from public.ly_property_unit u join public.ly_auth_sites s on s.id=u.site_id and s.org_id=u.org_id and s.active where u.id=p_unit and u.org_id=p_org)
 and not exists(select 1 from public.ly_property_lease l where l.unit_id=p_unit and l.org_id=p_org and l.ends_on>=(now() at time zone 'Africa/Douala')::date and not exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id))
$fn$;
-- Approximate public locality centroids only. Never store the tenant address or GPS search point.
create table public.ly_n5_locality(
 city text not null,neighborhood text not null,latitude numeric(5,2) not null check(latitude between -90 and 90),
 longitude numeric(5,2) not null check(longitude between -180 and 180),primary key(city,neighborhood)
);
alter table public.ly_n5_locality enable row level security;
revoke all on public.ly_n5_locality from public,anon,authenticated;
grant select,insert,update on public.ly_n5_locality to service_role;
create function public.ly_n5_approx_distance(p jsonb,lat numeric,lon numeric) returns numeric language plpgsql immutable security invoker set search_path=pg_catalog,public as $distance$
declare a double precision; b double precision; q double precision;
begin
 if lat is null or lon is null or coalesce(p->>'latitude','') !~ '^-?[0-9]{1,3}(\.[0-9]{1,6})? returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb)) from (
 select l.id,l.title,l.description,l.city,l.neighborhood,l.property_type,l.rent,'available'::text as availability,dist.km as distance_km
 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active left join public.ly_n5_locality loc on loc.city=l.city and loc.neighborhood=l.neighborhood cross join lateral (select public.ly_n5_approx_distance(p,loc.latitude,loc.longitude) as km) dist
 where l.state='published' and (l.expires_at is null or l.expires_at>now())
 and ((l.partner and public.ly_bill_active(l.org_id) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now()))
 and (nullif(p->>'city','') is null or lower(l.city)=lower(p->>'city'))
 and (nullif(p->>'neighborhood','') is null or lower(l.neighborhood)=lower(p->>'neighborhood'))
 and (nullif(p->>'property_type','') is null or lower(l.property_type)=lower(p->>'property_type'))
 and (nullif(p->>'max_rent','') is null or l.rent<=case when p->>'max_rent' ~ '^[0-9]{1,10}$' then (p->>'max_rent')::bigint else 0 end)
 and (nullif(p->>'radius_km','') is null or dist.km<=case when p->>'radius_km' ~ '^[0-9]{1,3}
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and (l.actor=p_actor or role='support' and exists(select 1 from public.ly_auth_operators o where o.account_id=p_actor and o.active));return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_assisted_listing_settlements' and role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active) then
 select coalesce(jsonb_agg(jsonb_build_object('id',z.id,'external_landlord_ref',z.external_landlord_ref,'payment_reference',z.payment_reference,'amount',z.amount,'declared_on',z.declared_on,'channel',z.channel) order by z.created_at desc),'[]'::jsonb) into rows from public.ly_n5_assisted_settlement z where z.org_id=p_org;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select pr.id,pr.name,pr.category,pr.city,pr.neighborhood,pr.specialty,case when pr.available then 'declared_available' else 'unknown' end as availability,dist.km as distance_km from public.ly_n5_provider pr left join public.ly_n5_locality loc on loc.city=pr.city and loc.neighborhood=pr.neighborhood cross join lateral (select public.ly_n5_approx_distance(p,loc.latitude,loc.longitude) as km) dist where pr.active and pr.available and (nullif(p->>'category','') is null or pr.category=p->>'category') and (nullif(p->>'city','') is null or lower(pr.city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(pr.neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(pr.specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null and (nullif(p->>'radius_km','') is null or dist.km<=case when p->>'radius_km' ~ '^[0-9]{1,3}) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') or p_operation in ('n5_assisted_listing_declare_payment','n5_assisted_listing_activate') and (role<>'support' or not exists(select 1 from public.ly_auth_operators where account_id=p_actor and active)) then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation='n5_assisted_listing_declare_payment' and role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active) then
 if (p->>'declared_on')::date>(now() at time zone 'Africa/Douala')::date then return null;end if;
 insert into public.ly_n5_assisted_settlement(id,org_id,external_landlord_ref,payment_reference,amount,declared_on,channel,declared_by,validation_note) values(eid,p_org,trim(p->>'external_landlord_ref'),trim(p->>'payment_reference'),(p->>'amount')::bigint,(p->>'declared_on')::date,p->>'channel',p_actor,trim(p->>'note'));nxt:='external_payment_declared';
 elsif p_operation='n5_assisted_listing_activate' and role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active) then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and not partner for update;
 if not found or not (r.state='under_review' or r.state='published' and r.expires_at<=now()) or r.rent is null then return null;end if;
 if not exists(select 1 from public.ly_n5_assisted_settlement z where z.id=(p->>'settlement_id')::uuid and z.org_id=p_org and z.external_landlord_ref=trim(p->>'external_landlord_ref')) then return null;end if;
 -- Explicit human attestation is required. This does not implement the undecided six-listing counting or renewal tariff.
 if p->'manual_tariff_review' is distinct from 'true'::jsonb then return null;end if;
 insert into public.ly_n5_assisted_activation(id,listing_id,settlement_id,actor,started_at,expires_at,note) values(eid,rid,(p->>'settlement_id')::uuid,p_actor,now(),now()+interval '2 months',trim(p->>'note'));
 update public.ly_n5_listing set state='published',expires_at=now()+interval '2 months' where id=rid;nxt:='published';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and not partner and (actor=p_actor or role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active)) for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 or coalesce(p->>'longitude','') !~ '^-?[0-9]{1,3}(\.[0-9]{1,6})? returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb)) from (
 select l.id,l.title,l.description,l.city,l.neighborhood,l.property_type,l.rent,'available'::text as availability
 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active
 where l.state='published' and (l.expires_at is null or l.expires_at>now())
 and ((l.partner and public.ly_bill_active(l.org_id) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now()))
 and (nullif(p->>'city','') is null or lower(l.city)=lower(p->>'city'))
 and (nullif(p->>'neighborhood','') is null or lower(l.neighborhood)=lower(p->>'neighborhood'))
 and (nullif(p->>'property_type','') is null or lower(l.property_type)=lower(p->>'property_type'))
 and (nullif(p->>'max_rent','') is null or l.rent<=case when p->>'max_rent' ~ '^[0-9]{1,10}$' then (p->>'max_rent')::bigint else 0 end)
 order by l.created_at desc,l.id limit 100
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and l.actor=p_actor;return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select id,name,category,city,neighborhood,specialty,case when available then 'declared_available' else 'unknown' end as availability from public.ly_n5_provider where active and available and (nullif(p->>'category','') is null or category=p->>'category') and (nullif(p->>'city','') is null or lower(city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null order by name,id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 then return null;end if;
 a:=round((p->>'latitude')::numeric,2)::double precision;b:=round((p->>'longitude')::numeric,2)::double precision;
 if abs(a)>90 or abs(b)>180 then return null;end if;
 q:=power(sin(radians((lat::double precision-a)/2)),2)+cos(radians(a))*cos(radians(lat::double precision))*power(sin(radians((lon::double precision-b)/2)),2);
 return round((6371*2*asin(sqrt(greatest(0.0,least(1.0,q)))))::numeric,0);
end $distance$;
revoke all on function public.ly_n5_approx_distance(jsonb,numeric,numeric) from public,anon,authenticated;
grant execute on function public.ly_n5_approx_distance(jsonb,numeric,numeric) to service_role;
create function public.ly_n5_market_search(p jsonb) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb)) from (
 select l.id,l.title,l.description,l.city,l.neighborhood,l.property_type,l.rent,'available'::text as availability
 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active
 where l.state='published' and (l.expires_at is null or l.expires_at>now())
 and ((l.partner and public.ly_bill_active(l.org_id) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now()))
 and (nullif(p->>'city','') is null or lower(l.city)=lower(p->>'city'))
 and (nullif(p->>'neighborhood','') is null or lower(l.neighborhood)=lower(p->>'neighborhood'))
 and (nullif(p->>'property_type','') is null or lower(l.property_type)=lower(p->>'property_type'))
 and (nullif(p->>'max_rent','') is null or l.rent<=case when p->>'max_rent' ~ '^[0-9]{1,10}$' then (p->>'max_rent')::bigint else 0 end)
 order by l.created_at desc,l.id limit 100
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and l.actor=p_actor;return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select id,name,category,city,neighborhood,specialty,case when available then 'declared_available' else 'unknown' end as availability from public.ly_n5_provider where active and available and (nullif(p->>'category','') is null or category=p->>'category') and (nullif(p->>'city','') is null or lower(city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null order by name,id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 then (p->>'radius_km')::numeric else -1 end)
 order by dist.km nulls last,l.created_at desc,l.id limit 100
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and l.actor=p_actor;return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select id,name,category,city,neighborhood,specialty,case when available then 'declared_available' else 'unknown' end as availability from public.ly_n5_provider where active and available and (nullif(p->>'category','') is null or category=p->>'category') and (nullif(p->>'city','') is null or lower(city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null order by name,id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 or coalesce(p->>'longitude','') !~ '^-?[0-9]{1,3}(\.[0-9]{1,6})? returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb)) from (
 select l.id,l.title,l.description,l.city,l.neighborhood,l.property_type,l.rent,'available'::text as availability
 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active
 where l.state='published' and (l.expires_at is null or l.expires_at>now())
 and ((l.partner and public.ly_bill_active(l.org_id) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now()))
 and (nullif(p->>'city','') is null or lower(l.city)=lower(p->>'city'))
 and (nullif(p->>'neighborhood','') is null or lower(l.neighborhood)=lower(p->>'neighborhood'))
 and (nullif(p->>'property_type','') is null or lower(l.property_type)=lower(p->>'property_type'))
 and (nullif(p->>'max_rent','') is null or l.rent<=case when p->>'max_rent' ~ '^[0-9]{1,10}$' then (p->>'max_rent')::bigint else 0 end)
 order by l.created_at desc,l.id limit 100
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and l.actor=p_actor;return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select id,name,category,city,neighborhood,specialty,case when available then 'declared_available' else 'unknown' end as availability from public.ly_n5_provider where active and available and (nullif(p->>'category','') is null or category=p->>'category') and (nullif(p->>'city','') is null or lower(city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null order by name,id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 then return null;end if;
 a:=round((p->>'latitude')::numeric,2)::double precision;b:=round((p->>'longitude')::numeric,2)::double precision;
 if abs(a)>90 or abs(b)>180 then return null;end if;
 q:=power(sin(radians((lat::double precision-a)/2)),2)+cos(radians(a))*cos(radians(lat::double precision))*power(sin(radians((lon::double precision-b)/2)),2);
 return round((6371*2*asin(sqrt(greatest(0.0,least(1.0,q)))))::numeric,0);
end $distance$;
revoke all on function public.ly_n5_approx_distance(jsonb,numeric,numeric) from public,anon,authenticated;
grant execute on function public.ly_n5_approx_distance(jsonb,numeric,numeric) to service_role;
create function public.ly_n5_market_search(p jsonb) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb)) from (
 select l.id,l.title,l.description,l.city,l.neighborhood,l.property_type,l.rent,'available'::text as availability
 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active
 where l.state='published' and (l.expires_at is null or l.expires_at>now())
 and ((l.partner and public.ly_bill_active(l.org_id) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now()))
 and (nullif(p->>'city','') is null or lower(l.city)=lower(p->>'city'))
 and (nullif(p->>'neighborhood','') is null or lower(l.neighborhood)=lower(p->>'neighborhood'))
 and (nullif(p->>'property_type','') is null or lower(l.property_type)=lower(p->>'property_type'))
 and (nullif(p->>'max_rent','') is null or l.rent<=case when p->>'max_rent' ~ '^[0-9]{1,10}$' then (p->>'max_rent')::bigint else 0 end)
 order by l.created_at desc,l.id limit 100
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and l.actor=p_actor;return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select id,name,category,city,neighborhood,specialty,case when available then 'declared_available' else 'unknown' end as availability from public.ly_n5_provider where active and available and (nullif(p->>'category','') is null or category=p->>'category') and (nullif(p->>'city','') is null or lower(city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null order by name,id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 then (p->>'radius_km')::numeric else -1 end) order by dist.km nulls last,pr.name,pr.id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 or coalesce(p->>'longitude','') !~ '^-?[0-9]{1,3}(\.[0-9]{1,6})? returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb)) from (
 select l.id,l.title,l.description,l.city,l.neighborhood,l.property_type,l.rent,'available'::text as availability
 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active
 where l.state='published' and (l.expires_at is null or l.expires_at>now())
 and ((l.partner and public.ly_bill_active(l.org_id) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now()))
 and (nullif(p->>'city','') is null or lower(l.city)=lower(p->>'city'))
 and (nullif(p->>'neighborhood','') is null or lower(l.neighborhood)=lower(p->>'neighborhood'))
 and (nullif(p->>'property_type','') is null or lower(l.property_type)=lower(p->>'property_type'))
 and (nullif(p->>'max_rent','') is null or l.rent<=case when p->>'max_rent' ~ '^[0-9]{1,10}$' then (p->>'max_rent')::bigint else 0 end)
 order by l.created_at desc,l.id limit 100
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and l.actor=p_actor;return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select id,name,category,city,neighborhood,specialty,case when available then 'declared_available' else 'unknown' end as availability from public.ly_n5_provider where active and available and (nullif(p->>'category','') is null or category=p->>'category') and (nullif(p->>'city','') is null or lower(city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null order by name,id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 then return null;end if;
 a:=round((p->>'latitude')::numeric,2)::double precision;b:=round((p->>'longitude')::numeric,2)::double precision;
 if abs(a)>90 or abs(b)>180 then return null;end if;
 q:=power(sin(radians((lat::double precision-a)/2)),2)+cos(radians(a))*cos(radians(lat::double precision))*power(sin(radians((lon::double precision-b)/2)),2);
 return round((6371*2*asin(sqrt(greatest(0.0,least(1.0,q)))))::numeric,0);
end $distance$;
revoke all on function public.ly_n5_approx_distance(jsonb,numeric,numeric) from public,anon,authenticated;
grant execute on function public.ly_n5_approx_distance(jsonb,numeric,numeric) to service_role;
create function public.ly_n5_market_search(p jsonb) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb)) from (
 select l.id,l.title,l.description,l.city,l.neighborhood,l.property_type,l.rent,'available'::text as availability
 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active
 where l.state='published' and (l.expires_at is null or l.expires_at>now())
 and ((l.partner and public.ly_bill_active(l.org_id) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now()))
 and (nullif(p->>'city','') is null or lower(l.city)=lower(p->>'city'))
 and (nullif(p->>'neighborhood','') is null or lower(l.neighborhood)=lower(p->>'neighborhood'))
 and (nullif(p->>'property_type','') is null or lower(l.property_type)=lower(p->>'property_type'))
 and (nullif(p->>'max_rent','') is null or l.rent<=case when p->>'max_rent' ~ '^[0-9]{1,10}$' then (p->>'max_rent')::bigint else 0 end)
 order by l.created_at desc,l.id limit 100
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and l.actor=p_actor;return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select id,name,category,city,neighborhood,specialty,case when available then 'declared_available' else 'unknown' end as availability from public.ly_n5_provider where active and available and (nullif(p->>'category','') is null or category=p->>'category') and (nullif(p->>'city','') is null or lower(city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null order by name,id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 then (p->>'radius_km')::numeric else -1 end)
 order by dist.km nulls last,l.created_at desc,l.id limit 100
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and l.actor=p_actor;return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select id,name,category,city,neighborhood,specialty,case when available then 'declared_available' else 'unknown' end as availability from public.ly_n5_provider where active and available and (nullif(p->>'category','') is null or category=p->>'category') and (nullif(p->>'city','') is null or lower(city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null order by name,id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 or coalesce(p->>'longitude','') !~ '^-?[0-9]{1,3}(\.[0-9]{1,6})? returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb)) from (
 select l.id,l.title,l.description,l.city,l.neighborhood,l.property_type,l.rent,'available'::text as availability
 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active
 where l.state='published' and (l.expires_at is null or l.expires_at>now())
 and ((l.partner and public.ly_bill_active(l.org_id) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now()))
 and (nullif(p->>'city','') is null or lower(l.city)=lower(p->>'city'))
 and (nullif(p->>'neighborhood','') is null or lower(l.neighborhood)=lower(p->>'neighborhood'))
 and (nullif(p->>'property_type','') is null or lower(l.property_type)=lower(p->>'property_type'))
 and (nullif(p->>'max_rent','') is null or l.rent<=case when p->>'max_rent' ~ '^[0-9]{1,10}$' then (p->>'max_rent')::bigint else 0 end)
 order by l.created_at desc,l.id limit 100
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and l.actor=p_actor;return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select id,name,category,city,neighborhood,specialty,case when available then 'declared_available' else 'unknown' end as availability from public.ly_n5_provider where active and available and (nullif(p->>'category','') is null or category=p->>'category') and (nullif(p->>'city','') is null or lower(city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null order by name,id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
 then return null;end if;
 a:=round((p->>'latitude')::numeric,2)::double precision;b:=round((p->>'longitude')::numeric,2)::double precision;
 if abs(a)>90 or abs(b)>180 then return null;end if;
 q:=power(sin(radians((lat::double precision-a)/2)),2)+cos(radians(a))*cos(radians(lat::double precision))*power(sin(radians((lon::double precision-b)/2)),2);
 return round((6371*2*asin(sqrt(greatest(0.0,least(1.0,q)))))::numeric,0);
end $distance$;
revoke all on function public.ly_n5_approx_distance(jsonb,numeric,numeric) from public,anon,authenticated;
grant execute on function public.ly_n5_approx_distance(jsonb,numeric,numeric) to service_role;
create function public.ly_n5_market_search(p jsonb) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb)) from (
 select l.id,l.title,l.description,l.city,l.neighborhood,l.property_type,l.rent,'available'::text as availability
 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active
 where l.state='published' and (l.expires_at is null or l.expires_at>now())
 and ((l.partner and public.ly_bill_active(l.org_id) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now()))
 and (nullif(p->>'city','') is null or lower(l.city)=lower(p->>'city'))
 and (nullif(p->>'neighborhood','') is null or lower(l.neighborhood)=lower(p->>'neighborhood'))
 and (nullif(p->>'property_type','') is null or lower(l.property_type)=lower(p->>'property_type'))
 and (nullif(p->>'max_rent','') is null or l.rent<=case when p->>'max_rent' ~ '^[0-9]{1,10}$' then (p->>'max_rent')::bigint else 0 end)
 order by l.created_at desc,l.id limit 100
 ) v
$fn$;
create function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'];
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'visibility',case when l.state='published' and public.ly_bill_active(p_org) and public.ly_n5_unit_available(l.unit_id,p_org) then 'visible' else 'hidden' end) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and l.actor=p_actor;return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select id,name,category,city,neighborhood,specialty,case when available then 'declared_available' else 'unknown' end as availability from public.ly_n5_provider where active and available and (nullif(p->>'category','') is null or category=p->>'category') and (nullif(p->>'city','') is null or lower(city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null order by name,id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and not public.ly_n5_unit_available(r.unit_id,p_org) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and actor=p_actor and not partner for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;
revoke all on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_unit_available(uuid,uuid),public.ly_n5_market_search(jsonb),public.ly_n5_application(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
