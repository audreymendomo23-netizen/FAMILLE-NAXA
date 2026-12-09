-- Isolated candidate, no production migration. Trusted provisioner creates sites and initial administrators.
begin;
create table agricolte_candidate.sites(
 id uuid primary key, organization_id uuid not null, unique(id,organization_id)
);
create table agricolte_candidate.site_roles(
 site_id uuid not null,organization_id uuid not null,user_id uuid not null,
 role text not null check(role in ('administrator','finance','field','logistics','viewer')),
 active boolean not null default true,version integer not null default 1,
 primary key(site_id,user_id),foreign key(site_id,organization_id) references agricolte_candidate.sites(id,organization_id),
 foreign key(organization_id,user_id) references agricolte_candidate.memberships(organization_id,user_id)
);
create table agricolte_candidate.role_audit(
 id bigint generated always as identity primary key,site_id uuid not null,organization_id uuid not null,
 actor uuid not null,target uuid not null,role text not null,active boolean not null,version integer not null,
 created_at timestamptz not null default now()
);
create table agricolte_candidate.finance_entries(
 id uuid primary key,site_id uuid not null,organization_id uuid not null,
 date date not null,nature text not null check(nature in ('income','expense','budget','receivable','payable')),
 amount_xaf bigint not null check(amount_xaf between 1 and 9007199254740991),
 reference text not null check(length(reference) between 1 and 120),locked boolean not null default false,
 version integer not null default 1, unique(id,site_id,organization_id),
 foreign key(site_id,organization_id) references agricolte_candidate.sites(id,organization_id)
);
create unique index finance_ref_unique on agricolte_candidate.finance_entries(site_id,lower(reference));
create table agricolte_candidate.finance_events(
 id uuid primary key,site_id uuid not null,organization_id uuid not null,actor uuid not null,
 sequence bigint generated always as identity,entry_id uuid not null,command jsonb not null,result jsonb not null,
 unique(site_id,sequence),foreign key(entry_id,site_id,organization_id) references agricolte_candidate.finance_entries(id,site_id,organization_id)
);
alter table agricolte_candidate.sites enable row level security;
alter table agricolte_candidate.site_roles enable row level security;
alter table agricolte_candidate.role_audit enable row level security;
alter table agricolte_candidate.finance_entries enable row level security;
alter table agricolte_candidate.finance_events enable row level security;
revoke all on agricolte_candidate.sites,agricolte_candidate.site_roles,agricolte_candidate.role_audit,agricolte_candidate.finance_entries,agricolte_candidate.finance_events from public,anon,authenticated;
-- Check current database membership, not role claims from client. No recursive RLS.
create function agricolte_candidate.has_site_role(p_site uuid,p_roles text[])
returns boolean language sql stable security definer set search_path=pg_catalog as $f$
 select exists(select 1 from agricolte_candidate.site_roles r join agricolte_candidate.memberships m on m.organization_id=r.organization_id and m.user_id=r.user_id
 where r.site_id=p_site and r.user_id=auth.uid() and r.active and m.active and r.role=any(p_roles))
$f$;
revoke all on function agricolte_candidate.has_site_role(uuid,text[]) from public,anon,authenticated;
grant execute on function agricolte_candidate.has_site_role(uuid,text[]) to authenticated;
grant select on agricolte_candidate.finance_entries,agricolte_candidate.finance_events to authenticated;
create policy finance_read on agricolte_candidate.finance_entries for select to authenticated using(agricolte_candidate.has_site_role(site_id,array['administrator','finance']));
create policy finance_event_read on agricolte_candidate.finance_events for select to authenticated using(agricolte_candidate.has_site_role(site_id,array['administrator','finance']));
-- Admin may assign non-admin roles to existing active members only. Cannot change administrators.
create function agricolte_candidate.assign_site_role(p_site uuid,p_target uuid,p_role text,p_active boolean,p_expected integer)
returns integer language plpgsql security definer set search_path=pg_catalog as $f$
declare st agricolte_candidate.sites%rowtype; r agricolte_candidate.site_roles%rowtype; v integer;
begin
 select * into st from agricolte_candidate.sites where id=p_site for update;
 if not found or not agricolte_candidate.has_site_role(p_site,array['administrator']) then raise exception 'denied' using errcode='42501';end if;
 if p_role is null or p_role not in ('finance','field','logistics','viewer') or p_active is null or p_expected is null or p_target=auth.uid() or not exists(select 1 from agricolte_candidate.memberships m where m.organization_id=st.organization_id and m.user_id=p_target and m.active) then raise exception 'invalid role' using errcode='22023';end if;
 select * into r from agricolte_candidate.site_roles where site_id=p_site and user_id=p_target;
 if found then
  if r.role='administrator' or r.version<>p_expected then raise exception 'role conflict' using errcode='40001';end if;
  update agricolte_candidate.site_roles set role=p_role,active=p_active,version=version+1 where site_id=p_site and user_id=p_target returning version into v;
 else
  if p_expected<>0 or not p_active then raise exception 'role conflict' using errcode='40001';end if;
  insert into agricolte_candidate.site_roles(site_id,organization_id,user_id,role,active) values(p_site,st.organization_id,p_target,p_role,p_active) returning version into v;
 end if;
 insert into agricolte_candidate.role_audit(site_id,organization_id,actor,target,role,active,version) values(p_site,st.organization_id,auth.uid(),p_target,p_role,p_active,v);
 return v;
end $f$;
-- Exact replay only by same active actor. Site lock serializes role changes and journal changes.
create function agricolte_candidate.apply_finance_event(p_site uuid,p_event uuid,p_entry uuid,p_expected integer,p_command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare st agricolte_candidate.sites%rowtype; e agricolte_candidate.finance_entries%rowtype; prior agricolte_candidate.finance_events%rowtype; cmd jsonb; seq bigint; receipt jsonb;
begin
 select * into st from agricolte_candidate.sites where id=p_site for update;
 if not found or not agricolte_candidate.has_site_role(p_site,array['administrator','finance']) then raise exception 'denied' using errcode='42501';end if;
 if p_event is null or p_entry is null or p_expected is null or p_expected<0 or jsonb_typeof(p_command) is distinct from 'object' or length(p_command::text)>2048 then raise exception 'invalid command' using errcode='22023';end if;
 cmd=jsonb_build_object('expectedVersion',p_expected,'payload',p_command);
 select * into prior from agricolte_candidate.finance_events where id=p_event;
 if found then
  if prior.site_id<>p_site or prior.actor is distinct from auth.uid() or prior.entry_id<>p_entry or prior.command<>cmd then raise exception 'event collision' using errcode='40001';end if;
  return prior.result;
 end if;
 if p_command->>'kind'='record' then
  if p_expected<>0 or (select count(*) from jsonb_object_keys(p_command))<>5 or jsonb_typeof(p_command->'amountXaf') is distinct from 'number' or coalesce(p_command->>'amountXaf','') !~ '^[1-9][0-9]{0,15}$' or coalesce(p_command->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or jsonb_typeof(p_command->'reference') is distinct from 'string' then raise exception 'invalid record' using errcode='22023';end if;
  insert into agricolte_candidate.finance_entries(id,site_id,organization_id,date,nature,amount_xaf,reference) values(p_entry,p_site,st.organization_id,(p_command->>'date')::date,p_command->>'nature',(p_command->>'amountXaf')::bigint,btrim(p_command->>'reference')) returning * into e;
 elsif p_command->>'kind'='lock' then
  if (select count(*) from jsonb_object_keys(p_command))<>3 or coalesce(p_command->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or jsonb_typeof(p_command->'reference') is distinct from 'string' or length(btrim(p_command->>'reference')) not between 1 and 120 then raise exception 'invalid lock' using errcode='22023';end if;
  select * into e from agricolte_candidate.finance_entries where id=p_entry and site_id=p_site for update;
  if not found or e.version<>p_expected or e.locked or (p_command->>'date')::date<e.date then raise exception 'entry conflict' using errcode='40001';end if;
  update agricolte_candidate.finance_entries set locked=true,version=version+1 where id=p_entry returning * into e;
 else raise exception 'unknown command' using errcode='22023';end if;
 insert into agricolte_candidate.finance_events(id,site_id,organization_id,actor,entry_id,command,result) values(p_event,p_site,st.organization_id,auth.uid(),p_entry,cmd,'{}') returning sequence into seq;
 receipt=jsonb_build_object('eventId',p_event,'siteId',p_site,'organizationId',st.organization_id,'entryId',p_entry,'version',e.version,'sequence',seq::text,'state','acknowledged','posted',false,'verifiedPayment',false);
 update agricolte_candidate.finance_events set result=receipt where id=p_event;
 return receipt;
end $f$;
revoke all on function agricolte_candidate.assign_site_role(uuid,uuid,text,boolean,integer),agricolte_candidate.apply_finance_event(uuid,uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function agricolte_candidate.assign_site_role(uuid,uuid,text,boolean,integer),agricolte_candidate.apply_finance_event(uuid,uuid,uuid,integer,jsonb) to authenticated;
create function agricolte_candidate.finance_site_scope(p_site uuid,p_org uuid)
returns boolean language sql stable security definer set search_path=pg_catalog as $f$
 select exists(select 1 from agricolte_candidate.sites s where s.id=p_site and s.organization_id=p_org) and agricolte_candidate.has_site_role(p_site,array['administrator','finance'])
$f$;
revoke all on function agricolte_candidate.finance_site_scope(uuid,uuid) from public,anon,authenticated;
grant execute on function agricolte_candidate.finance_site_scope(uuid,uuid) to authenticated;
commit;
