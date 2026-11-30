-- Receiver candidate for the existing NAXA SERVICES database. Explicit provider mapping and opt-in required.
begin;
create table public.ly_bridge_ns_provider(provider_id uuid primary key,org_id uuid not null,site_id uuid not null,category text not null check(category in ('repair','carpentry')),city text not null,active boolean not null default false,foreign key(site_id,org_id) references public.ns_sites(id,org_id));
create table public.ly_bridge_ns_mission(id uuid primary key,mode text not null check(mode in ('invite','publish')),category text not null,city text not null,neighborhood text not null,description text not null check(length(trim(description)) between 10 and 2000),state text not null default 'offered' check(state in ('offered','accepted','refused','withdrawn','completed')),provider_id uuid references public.ly_bridge_ns_provider(provider_id),created_at timestamptz not null default now());
create table public.ly_bridge_ns_offer(mission_id uuid not null references public.ly_bridge_ns_mission(id),provider_id uuid not null references public.ly_bridge_ns_provider(provider_id),primary key(mission_id,provider_id));
create table public.ly_bridge_ns_message(id uuid primary key,mission_id uuid not null references public.ly_bridge_ns_mission(id),conversation_id uuid not null,body text not null check(length(trim(body)) between 1 and 2000),author_role text not null default 'landlord' check(author_role in ('landlord','provider')),read_at timestamptz,created_at timestamptz not null default now());
create table public.ly_bridge_ns_quote(id uuid primary key,mission_id uuid not null references public.ly_bridge_ns_mission(id),provider_id uuid not null references public.ly_bridge_ns_provider(provider_id),version integer not null check(version>0),parent_id uuid references public.ly_bridge_ns_quote(id),detail jsonb not null,amount bigint not null check(amount between 1 and 1000000000),valid_until timestamptz not null,created_at timestamptz not null default now(),unique(mission_id,version));
create table public.ly_bridge_ns_quote_decision(quote_id uuid primary key,mission_id uuid not null references public.ly_bridge_ns_mission(id),provider_id uuid not null references public.ly_bridge_ns_provider(provider_id),version integer not null check(version>0),decision text not null check(decision in ('approved','revision_requested','declined')),reason text not null check(length(trim(reason)) between 3 and 500),received_at timestamptz not null default now(),unique(mission_id,version));
create table public.ly_bridge_ns_receipt(id uuid primary key,payload jsonb not null,remote_ref text not null,created_at timestamptz not null default now());
create function public.ly_bridge_ns_receive(p_id uuid,p jsonb) returns text language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare k text;mid uuid;provider uuid;ref text;msg uuid;
begin
 if p->>'app' is distinct from 'loyable' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));select remote_ref into ref from public.ly_bridge_ns_receipt where id=p_id and payload=p;if found then return ref;end if;if exists(select 1 from public.ly_bridge_ns_receipt where id=p_id) then return null;end if;
 k:=p->>'kind';mid:=(p->>'mission_id')::uuid;perform pg_advisory_xact_lock(hashtextextended(mid::text,1));
 if k in ('invite','publish') then
 provider:=nullif(p->>'provider_id','')::uuid;
 if k='invite' and provider is null or p->>'category' not in ('repair','carpentry') or length(trim(p->>'description')) not between 10 and 2000 then return null;end if;
 if not exists(select 1 from public.ly_bridge_ns_provider x join public.ns_sites s on s.id=x.site_id and s.org_id=x.org_id and s.status='active' join public.ns_organizations o on o.id=x.org_id and o.status='active' where x.active and x.category=p->>'category' and lower(x.city)=lower(p->>'city') and (k='publish' or x.provider_id=provider)) then return null;end if;
 insert into public.ly_bridge_ns_mission(id,mode,category,city,neighborhood,description) values(mid,k,p->>'category',p->>'city',coalesce(p->>'neighborhood',''),trim(p->>'description')) on conflict do nothing;
 if not exists(select 1 from public.ly_bridge_ns_mission where id=mid and mode=k and category=p->>'category' and city=p->>'city' and description=trim(p->>'description') and state='offered') then return null;end if;
 insert into public.ly_bridge_ns_offer select mid,x.provider_id from public.ly_bridge_ns_provider x join public.ns_sites s on s.id=x.site_id and s.org_id=x.org_id and s.status='active' join public.ns_organizations o on o.id=x.org_id and o.status='active' where x.active and x.category=p->>'category' and lower(x.city)=lower(p->>'city') and (k='publish' or x.provider_id=provider) on conflict do nothing;
 elsif k='withdraw' then
 update public.ly_bridge_ns_mission set state='withdrawn' where id=mid and state in ('offered','accepted','withdrawn');if not found then return null;end if;
 elsif k='quote_decision' then
 provider:=(p->>'provider_id')::uuid;
 if not exists(select 1 from public.ly_bridge_ns_mission m join public.ly_bridge_ns_provider v on v.provider_id=m.provider_id and v.active where m.id=mid and m.provider_id=provider and m.state='accepted') then return null;end if;
 if not exists(select 1 from public.ly_bridge_ns_quote q where q.id=(p->>'quote_id')::uuid and q.mission_id=mid and q.provider_id=provider and q.version=(p->>'version')::integer) then return null;end if;
 insert into public.ly_bridge_ns_quote_decision(quote_id,mission_id,provider_id,version,decision,reason) values((p->>'quote_id')::uuid,mid,provider,(p->>'version')::integer,p->>'decision',trim(p->>'reason')) on conflict do nothing;
 if not exists(select 1 from public.ly_bridge_ns_quote_decision d where d.quote_id=(p->>'quote_id')::uuid and d.mission_id=mid and d.provider_id=provider and d.version=(p->>'version')::integer and d.decision=p->>'decision' and d.reason=trim(p->>'reason')) then return null;end if;
 elsif k='provider_message' then
 msg:=(p->>'message_id')::uuid;provider:=(p->>'provider_id')::uuid;
 if not exists(select 1 from public.ly_bridge_ns_mission m join public.ly_bridge_ns_provider v on v.provider_id=m.provider_id and v.active where m.id=mid and m.provider_id=provider and m.state='accepted') or length(trim(p->>'body')) not between 1 and 2000 then return null;end if;
 if (p->>'conversation_id')::uuid is distinct from md5('loyable:conversation:'||mid::text||':'||provider::text)::uuid then return null;end if;
 insert into public.ly_bridge_ns_message(id,mission_id,conversation_id,body) values(msg,mid,(p->>'conversation_id')::uuid,trim(p->>'body')) on conflict do nothing;
 if not exists(select 1 from public.ly_bridge_ns_message where id=msg and mission_id=mid and author_role='landlord' and conversation_id=(p->>'conversation_id')::uuid and body=trim(p->>'body')) then return null;end if;
 elsif k='provider_message_read' then
 provider:=(p->>'provider_id')::uuid;msg:=(p->>'message_id')::uuid;
 if not exists(select 1 from public.ly_bridge_ns_mission m join public.ly_bridge_ns_provider v on v.provider_id=m.provider_id and v.active where m.id=mid and m.provider_id=provider and m.state='accepted') then return null;end if;
 update public.ly_bridge_ns_message set read_at=coalesce(read_at,now()) where id=msg and mission_id=mid and author_role='provider' and conversation_id=(p->>'conversation_id')::uuid;if not found then return null;end if;
 else return null;end if;
 ref:=mid::text;insert into public.ly_bridge_ns_receipt values(p_id,p,ref,now());return ref;
exception when data_exception or check_violation or not_null_violation or foreign_key_violation then return null;
end $f$;
-- Existing NAXA SERVICES site membership is the authorization source; not the LOYABLE client.
create table public.ly_bridge_ns_return(id uuid primary key default gen_random_uuid(),mission_id uuid not null references public.ly_bridge_ns_mission(id),provider_id uuid not null references public.ly_bridge_ns_provider(provider_id),payload jsonb not null,created_at timestamptz not null default clock_timestamp(),acknowledged_at timestamptz,state text not null default 'queued' check(state in ('queued','dispatching','acknowledged','failed','unknown')),changed_at timestamptz not null default now(),remote_ref text,actor uuid references public.ns_members(id));
create function public.ly_bridge_ns_quote_total(p jsonb) returns bigint language plpgsql immutable security invoker set search_path=pg_catalog,public as $f$
declare x jsonb; qty bigint; price bigint; total numeric:=0;
begin
 if jsonb_typeof(p->'lines') is distinct from 'array' or jsonb_array_length(p->'lines') not between 1 and 100 or coalesce(length(trim(p->>'diagnosis')),0) not between 3 and 2000 or coalesce(length(trim(p->>'scope')),0) not between 3 and 2000 or coalesce(length(trim(p->>'duration')),0) not between 1 and 160 or coalesce(length(p->>'warranty'),0)>500 then return null;end if;
 for x in select value from jsonb_array_elements(p->'lines') loop
  if jsonb_typeof(x) is distinct from 'object' or coalesce(x->>'category','') not in ('labor','parts','consumables','travel') or coalesce(length(trim(x->>'label')),0) not between 1 and 160 or jsonb_typeof(x->'quantity') is distinct from 'number' or jsonb_typeof(x->'unit_price') is distinct from 'number' or coalesce(x->>'quantity','') !~ '^[0-9]{1,6}$' or coalesce(x->>'unit_price','') !~ '^[0-9]{1,10}$' then return null;end if;
  qty:=(x->>'quantity')::bigint;price:=(x->>'unit_price')::bigint;
  if qty<1 or price<0 or price>1000000000 then return null;end if;
  total:=total+qty::numeric*price;if total>1000000000 then return null;end if;
 end loop;
 if total<1 then return null;end if;return total::bigint;
exception when data_exception then return null;
end $f$;
create function public.ly_bridge_ns_workspace(p_auth_user uuid,p_session text,p_installation text,p_operation text,p jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare actor record; v public.ly_bridge_ns_provider; m public.ly_bridge_ns_mission; last_quote public.ly_bridge_ns_quote; eid uuid; mid uuid; provider uuid; k text; reason text; decision text; total bigint; validity timestamptz; payload jsonb; old public.ly_bridge_ns_return; rows jsonb; version_no integer; parent uuid;
begin
 if jsonb_typeof(p) is distinct from 'object' or nullif(p_session,'') is null or nullif(p_installation,'') is null then return null;end if;
 select a.id as account_id,n.id as member_id,n.org_id,n.role_code into actor from public.ns_accounts a join public.ns_members n on n.account_id=a.id and n.status='active' join public.ns_organizations o on o.id=n.org_id and o.status='active' join public.ns_devices d on d.account_id=a.id and d.session_id=p_session and d.installation_id=p_installation and d.revoked_at is null where a.auth_user_id=p_auth_user and a.status='active' and not a.password_change_required and n.role_code in ('promoter','network_manager','site_manager','workstation_manager');
 if not found then return null;end if;
 if p_operation='missions' then
  select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into rows from (select m1.id,m1.category,m1.city,m1.neighborhood,m1.description,m1.state,v1.provider_id,v1.site_id,
  (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'version',q.version,'amount',q.amount,'valid_until',q.valid_until,'decision',d.decision,'reason',d.reason) order by q.version desc),'[]'::jsonb) from public.ly_bridge_ns_quote q left join public.ly_bridge_ns_quote_decision d on d.quote_id=q.id where q.mission_id=m1.id and q.provider_id=v1.provider_id) as quotes,
  (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'kind',r.payload->>'kind','state',r.state) order by r.created_at desc),'[]'::jsonb) from public.ly_bridge_ns_return r where r.mission_id=m1.id and r.provider_id=v1.provider_id) as transmissions,
  (select coalesce(jsonb_agg(to_jsonb(z) order by z.created_at,z.id),'[]'::jsonb) from (select msg.id,msg.body,msg.author_role,msg.read_at is not null as read,msg.created_at from public.ly_bridge_ns_message msg where msg.mission_id=m1.id and m1.state='accepted' and m1.provider_id=v1.provider_id order by msg.created_at desc,msg.id limit 100) z) as messages
  from public.ly_bridge_ns_offer ofr join public.ly_bridge_ns_provider v1 on v1.provider_id=ofr.provider_id and v1.active join public.ns_sites st on st.id=v1.site_id and st.org_id=v1.org_id and st.status='active' join public.ly_bridge_ns_mission m1 on m1.id=ofr.mission_id
  where v1.org_id=actor.org_id and (m1.provider_id is null or m1.provider_id=v1.provider_id) and exists(select 1 from public.ns_member_scopes sc where sc.member_id=actor.member_id and sc.org_id=v1.org_id and sc.can_read and (sc.scope_type='organization' or sc.scope_type='site' and sc.site_id=v1.site_id)) order by m1.created_at desc,m1.id limit 100) x;
  return jsonb_build_object('rows',rows);
 end if;
 if p_operation not in ('decide','quote','message','message_read') or p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;mid:=(p->>'mission_id')::uuid;provider:=(p->>'provider_id')::uuid;
 if eid is null or mid is null or provider is null then return null;end if;
 select v1.* into v from public.ly_bridge_ns_provider v1 join public.ns_sites st on st.id=v1.site_id and st.org_id=v1.org_id and st.status='active' where v1.provider_id=provider and v1.org_id=actor.org_id and v1.active and exists(select 1 from public.ns_member_scopes sc where sc.member_id=actor.member_id and sc.org_id=v1.org_id and (sc.can_operate or sc.can_manage) and (sc.scope_type='organization' or sc.scope_type='site' and sc.site_id=v1.site_id));
 if not found or not exists(select 1 from public.ly_bridge_ns_offer where mission_id=mid and provider_id=provider) then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(mid::text,1));
 perform pg_advisory_xact_lock(hashtextextended(eid::text,2));
 select * into m from public.ly_bridge_ns_mission where id=mid for update;
 if not found or m.provider_id is not null and m.provider_id<>provider or m.state='withdrawn' then return null;end if;
 select * into old from public.ly_bridge_ns_return where id=eid;
 if found then
  if old.actor is distinct from actor.member_id or old.mission_id<>mid or old.provider_id<>provider or old.payload->>'kind' is distinct from (case p_operation when 'quote' then 'provider_quote' when 'message' then 'provider_message' when 'message_read' then 'message_delivery' else 'mission_state' end) then return null;end if;
  if p_operation='decide' and (old.payload->>'state' is distinct from p->>'state' or old.payload->>'reason' is distinct from trim(p->>'reason')) or p_operation='quote' and (old.payload->'detail' is distinct from p->'detail' or (old.payload->>'valid_until')::timestamptz is distinct from (p->>'valid_until')::timestamptz) or p_operation='message' and old.payload->>'body' is distinct from trim(p->>'body') or p_operation='message_read' and old.payload->>'message_id' is distinct from p->>'message_id' then return null;end if;
  return jsonb_build_object('id',eid,'transmission',old.state);
 end if;
 if p_operation='decide' then
  decision:=p->>'state';reason:=trim(p->>'reason');
  if decision is null or decision not in ('accepted','refused','completed') or reason is null or length(reason) not between 3 and 500 then return null;end if;
  if decision='refused' and m.mode='publish' then return null;end if;
  if not ((m.state='offered' and decision in ('accepted','refused')) or (m.state='accepted' and m.provider_id=provider and decision='completed')) then return null;end if;
  if decision='completed' and not exists(select 1 from public.ly_bridge_ns_quote q join public.ly_bridge_ns_return r on r.id=q.id and r.state='acknowledged' join public.ly_bridge_ns_quote_decision d on d.quote_id=q.id and d.decision='approved' where q.mission_id=mid and q.provider_id=provider and q.version=(select max(version) from public.ly_bridge_ns_quote where mission_id=mid)) then return null;end if;
  update public.ly_bridge_ns_mission set state=decision,provider_id=provider where id=mid;
  payload:=jsonb_build_object('app','loyable','kind','mission_state','mission_id',mid,'remote_ref',mid::text,'provider_id',provider,'state',decision,'reason',reason);
 elsif p_operation in ('message','message_read') then
  if m.state<>'accepted' or m.provider_id<>provider then return null;end if;
  if p_operation='message' then
   reason:=trim(p->>'body');if reason is null or length(reason) not between 1 and 2000 then return null;end if;
   insert into public.ly_bridge_ns_message(id,mission_id,conversation_id,body,author_role) values(eid,mid,md5('loyable:conversation:'||mid::text||':'||provider::text)::uuid,reason,'provider');
   payload:=jsonb_build_object('app','loyable','kind','provider_message','mission_id',mid,'remote_ref',mid::text,'provider_id',provider,'conversation_id',md5('loyable:conversation:'||mid::text||':'||provider::text)::uuid,'body',reason);
  else
   update public.ly_bridge_ns_message set read_at=now() where id=(p->>'message_id')::uuid and mission_id=mid and author_role='landlord' and read_at is null;
   if not found then return null;end if;
   payload:=jsonb_build_object('app','loyable','kind','message_delivery','mission_id',mid,'remote_ref',mid::text,'provider_id',provider,'message_id',p->>'message_id','state','read');
  end if;
 else
  if m.state<>'accepted' or m.provider_id<>provider then return null;end if;
  total:=public.ly_bridge_ns_quote_total(p->'detail');validity:=(p->>'valid_until')::timestamptz;
  if total is null or validity is null or validity<=now() then return null;end if;
  select * into last_quote from public.ly_bridge_ns_quote where mission_id=mid order by version desc limit 1;
  if found then
   if not exists(select 1 from public.ly_bridge_ns_quote_decision d join public.ly_bridge_ns_return r on r.id=d.quote_id and r.state='acknowledged' where d.quote_id=last_quote.id) then return null;end if;
   version_no:=last_quote.version+1;parent:=last_quote.id;
  else version_no:=1;end if;
  insert into public.ly_bridge_ns_quote(id,mission_id,provider_id,version,parent_id,detail,amount,valid_until) values(eid,mid,provider,version_no,parent,p->'detail',total,validity);
  payload:=jsonb_build_object('app','loyable','kind','provider_quote','mission_id',mid,'remote_ref',mid::text,'provider_id',provider,'version',version_no,'parent_id',parent,'detail',p->'detail','amount',total,'valid_until',validity);
 end if;
 insert into public.ly_bridge_ns_return(id,mission_id,provider_id,payload,actor) values(eid,mid,provider,payload,actor.member_id);
 return jsonb_build_object('id',eid,'transmission','queued');
exception when data_exception or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $f$;
create function public.ly_bridge_ns_return_claim() returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare x public.ly_bridge_ns_return;
begin
 update public.ly_bridge_ns_return set state='unknown',changed_at=now() where state='dispatching' and changed_at<now()-interval '10 minutes';
 select r.* into x from public.ly_bridge_ns_return r join public.ly_bridge_ns_provider v on v.provider_id=r.provider_id and v.active join public.ns_sites s on s.id=v.site_id and s.org_id=v.org_id and s.status='active' join public.ns_organizations o on o.id=v.org_id and o.status='active' join public.ly_bridge_ns_mission m on m.id=r.mission_id and m.state<>'withdrawn' where r.state='queued' and not exists(select 1 from public.ly_bridge_ns_return prior where prior.mission_id=r.mission_id and (prior.created_at,prior.id)<(r.created_at,r.id) and prior.state<>'acknowledged') order by r.created_at,r.id limit 1 for update of r skip locked;
 if not found then return null;end if;
 update public.ly_bridge_ns_return set state='dispatching',changed_at=now() where id=x.id;
 return jsonb_build_object('id',x.id,'payload',x.payload);
end $f$;
create function public.ly_bridge_ns_return_finish(p_id uuid,p_state text,p_ref text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if p_state is null or p_state not in ('acknowledged','failed','unknown') or p_state='acknowledged' and (p_ref is null or length(p_ref) not between 1 and 250) then return false;end if;
 update public.ly_bridge_ns_return set state=p_state,remote_ref=case when p_state='acknowledged' then p_ref end,acknowledged_at=case when p_state='acknowledged' then now() end,changed_at=now() where id=p_id and state='dispatching';return found;
end $f$;
do $f$ declare t text;begin foreach t in array array['ly_bridge_ns_provider','ly_bridge_ns_mission','ly_bridge_ns_offer','ly_bridge_ns_message','ly_bridge_ns_receipt','ly_bridge_ns_return','ly_bridge_ns_quote_decision','ly_bridge_ns_quote'] loop execute format('alter table public.%I enable row level security',t);execute format('alter table public.%I force row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update on public.%I to service_role',t);end loop;end $f$;
-- No direct client grants to integration tables. The operator installs the service-facing
-- authenticated decision adapter with its own session verification before enabling provider access.
revoke all on function public.ly_bridge_ns_receive(uuid,jsonb),public.ly_bridge_ns_workspace(uuid,text,text,text,jsonb),public.ly_bridge_ns_return_claim(),public.ly_bridge_ns_return_finish(uuid,text,text),public.ly_bridge_ns_quote_total(jsonb) from public,anon,authenticated;
grant execute on function public.ly_bridge_ns_receive(uuid,jsonb),public.ly_bridge_ns_workspace(uuid,text,text,text,jsonb),public.ly_bridge_ns_return_claim(),public.ly_bridge_ns_return_finish(uuid,text,text),public.ly_bridge_ns_quote_total(jsonb) to service_role;
-- The recipient workspace is invoker-only; explicit service grants avoid relying on hosted default ACLs.
grant select on public.ns_accounts,public.ns_members,public.ns_devices,public.ns_member_scopes,public.ns_sites,public.ns_organizations to service_role;
commit;
