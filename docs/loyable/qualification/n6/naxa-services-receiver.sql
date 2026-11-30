-- Receiver candidate for the existing NAXA SERVICES database. Explicit provider mapping and opt-in required.
begin;
create table public.ly_bridge_ns_provider(provider_id uuid primary key,org_id uuid not null,site_id uuid not null,category text not null check(category in ('repair','carpentry')),city text not null,active boolean not null default false,foreign key(site_id,org_id) references public.ns_sites(id,org_id));
create table public.ly_bridge_ns_mission(id uuid primary key,mode text not null check(mode in ('invite','publish')),category text not null,city text not null,neighborhood text not null,description text not null check(length(trim(description)) between 10 and 2000),state text not null default 'offered' check(state in ('offered','accepted','refused','withdrawn','completed')),provider_id uuid references public.ly_bridge_ns_provider(provider_id),created_at timestamptz not null default now());
create table public.ly_bridge_ns_offer(mission_id uuid not null references public.ly_bridge_ns_mission(id),provider_id uuid not null references public.ly_bridge_ns_provider(provider_id),primary key(mission_id,provider_id));
create table public.ly_bridge_ns_message(id uuid primary key,mission_id uuid not null references public.ly_bridge_ns_mission(id),conversation_id uuid not null,body text not null check(length(trim(body)) between 1 and 2000),created_at timestamptz not null default now());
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
 insert into public.ly_bridge_ns_quote_decision(quote_id,mission_id,provider_id,version,decision,reason) values((p->>'quote_id')::uuid,mid,provider,(p->>'version')::integer,p->>'decision',trim(p->>'reason')) on conflict do nothing;
 if not exists(select 1 from public.ly_bridge_ns_quote_decision d where d.quote_id=(p->>'quote_id')::uuid and d.mission_id=mid and d.provider_id=provider and d.version=(p->>'version')::integer and d.decision=p->>'decision' and d.reason=trim(p->>'reason')) then return null;end if;
 elsif k='provider_message' then
 msg:=(p->>'message_id')::uuid;provider:=(p->>'provider_id')::uuid;
 if not exists(select 1 from public.ly_bridge_ns_mission m join public.ly_bridge_ns_provider v on v.provider_id=m.provider_id and v.active where m.id=mid and m.provider_id=provider and m.state='accepted') or length(trim(p->>'body')) not between 1 and 2000 then return null;end if;
 insert into public.ly_bridge_ns_message(id,mission_id,conversation_id,body) values(msg,mid,(p->>'conversation_id')::uuid,trim(p->>'body')) on conflict do nothing;
 if not exists(select 1 from public.ly_bridge_ns_message where id=msg and mission_id=mid and body=trim(p->>'body')) then return null;end if;
 else return null;end if;
 ref:=mid::text;insert into public.ly_bridge_ns_receipt values(p_id,p,ref,now());return ref;
exception when data_exception or check_violation or not_null_violation or foreign_key_violation then return null;
end $f$;
-- Existing NAXA SERVICES site membership is the authorization source; not the LOYABLE client.
create table public.ly_bridge_ns_return(id uuid primary key default gen_random_uuid(),mission_id uuid not null references public.ly_bridge_ns_mission(id),provider_id uuid not null references public.ly_bridge_ns_provider(provider_id),payload jsonb not null,created_at timestamptz not null default now(),acknowledged_at timestamptz);
create function public.ly_bridge_ns_decide(p_mission uuid,p_provider uuid,p_state text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare x public.ly_bridge_ns_provider;
begin
 select * into x from public.ly_bridge_ns_provider where provider_id=p_provider and active;if not found or auth.uid() is null or public.ns_current_account_id() is null or not public.ns_can_access_site(x.org_id,x.site_id) then return false;end if;
 if p_state not in ('accepted','refused','completed') then return false;end if;
 if not exists(select 1 from public.ly_bridge_ns_offer where mission_id=p_mission and provider_id=p_provider) then return false;end if;
 -- A refusal of a network offer is not refusal of the whole network.
 if p_state='refused' and exists(select 1 from public.ly_bridge_ns_mission where id=p_mission and mode='publish') then return false;end if;
 update public.ly_bridge_ns_mission set state=p_state,provider_id=p_provider where id=p_mission and ((state='offered' and p_state in ('accepted','refused')) or (state='accepted' and provider_id=p_provider and p_state='completed'));if not found then return false;end if;
 insert into public.ly_bridge_ns_return(mission_id,provider_id,payload) values(p_mission,p_provider,jsonb_build_object('app','loyable','kind','mission_state','mission_id',p_mission,'remote_ref',p_mission::text,'provider_id',p_provider,'state',p_state));return true;
end $f$;
do $f$ declare t text;begin foreach t in array array['ly_bridge_ns_provider','ly_bridge_ns_mission','ly_bridge_ns_offer','ly_bridge_ns_message','ly_bridge_ns_receipt','ly_bridge_ns_return','ly_bridge_ns_quote_decision'] loop execute format('alter table public.%I enable row level security',t);execute format('alter table public.%I force row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update on public.%I to service_role',t);end loop;end $f$;
-- No direct client grants to integration tables. The operator installs the service-facing
-- authenticated decision adapter with its own session verification before enabling provider access.
revoke all on function public.ly_bridge_ns_receive(uuid,jsonb),public.ly_bridge_ns_decide(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.ly_bridge_ns_receive(uuid,jsonb),public.ly_bridge_ns_decide(uuid,uuid,text) to service_role;
commit;
