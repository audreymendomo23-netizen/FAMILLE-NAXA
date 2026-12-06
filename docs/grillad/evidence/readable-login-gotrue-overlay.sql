-- Local CI overlay only, applied AFTER scripts/grillad/local-real-setup.sh.
-- No production migration. Auth tables and sessions are the real local GoTrue tables.
-- Synthetic central/NS schema shapes only; shared GrillaD business schema and native Auth retained.
begin;
create schema if not exists naxa_control_private;
create schema if not exists ns_control_private;
create table naxa_control_private.client_provision_requests(id uuid primary key, actor uuid, phone text, organization_name text, site_name text, plan_code text, identity_note text, state text, target_user uuid, result jsonb, created_at timestamptz default now());
create table naxa_control_private.operators(user_id uuid primary key,role_code text,active boolean,created_at timestamptz default now(),sessions_valid_after timestamptz);
create table naxa_control_private.password_lifecycle(user_id uuid primary key,state text,generation uuid,expires_at timestamptz,changed_at timestamptz);
-- Reset ledger installed below from the exact shared contract.
create table ns_control_private.promoter_requests(id uuid primary key,login_id text,auth_alias text,completed_at timestamptz,auth_user_id uuid,account_id uuid);
create table public.ns_accounts(id uuid primary key,auth_user_id uuid,login_id text unique,auth_alias text,status text);
alter table public.ns_accounts enable row level security;
revoke all on public.ns_accounts from public,anon,authenticated,service_role;
revoke all on all tables in schema naxa_control_private,ns_control_private from public,anon,authenticated,service_role;
grant usage on schema naxa_control_private to service_role;
-- Explicit isolated eligibility fixture; not a production My NAXA authorization claim.
create function naxa_control_private.operator_eligible(p_user uuid) returns boolean language sql stable as $$select exists(select 1 from naxa_control_private.operators where user_id=p_user and active)$$;
CREATE OR REPLACE FUNCTION naxa_control_private.staff_password_session(p_actor uuid, p_session uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select exists(
  select 1 from naxa_control_private.operators o
  join auth.users u on u.id=o.user_id
  join auth.sessions s on s.user_id=u.id
  left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
  where o.user_id=p_actor and naxa_control_private.operator_eligible(o.user_id)
   and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
   and (p.state='ready' or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true'))
   and s.id=p_session and s.aal::text='aal1'
   and s.created_at>=now()-interval '10 minutes'
   and (s.not_after is null or s.not_after>now())
   and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after)
   and exists(select 1 from auth.mfa_amr_claims m where m.session_id=s.id and m.authentication_method='password' and m.created_at>=now()-interval '10 minutes')
 )
$function$;
CREATE OR REPLACE FUNCTION naxa_control_private.native_client_admin(p_actor uuid, p_session uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
  select exists (
    select 1
    from naxa_control_private.operators o
    join auth.users u on u.id=o.user_id
    join auth.sessions s on s.user_id=u.id
    left join naxa_control_private.password_lifecycle w on w.user_id=o.user_id
    where o.user_id=p_actor and o.active and o.role_code='administrator'
      and s.id=p_session and (s.aal::text='aal2' or naxa_control_private.staff_password_session(p_actor,p_session))
      and (s.not_after is null or s.not_after>now())
      and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after)
      and u.raw_app_meta_data->>'app_code'='naxa-control'
      and (w.state='ready' or (w.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true'))
  )
$function$;
create table grillad_private.first_use_rotation(
 request_id uuid primary key references naxa_control_private.client_provision_requests(id),
 user_id uuid not null unique references auth.users(id),
 attempt uuid not null unique,
 started_at timestamptz not null default clock_timestamp(),
 completed_at timestamptz,
 check(completed_at is null or completed_at>=started_at)
);
alter table grillad_private.first_use_rotation enable row level security;
alter table grillad_private.first_use_rotation force row level security;
revoke all on grillad_private.first_use_rotation from public,anon,authenticated,service_role;
-- The service may identify only the precise confirmed central identity, never by a caller-selected tenant.
create function grillad_private.first_use_context(p_user uuid,p_request uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('state',case when t.completed_at is not null then 'complete' when t.attempt is not null then 'rotating' else 'pending' end,'attempt',t.attempt)
 from naxa_control_private.client_provision_requests r join auth.users u on u.id=r.target_user
 left join grillad_private.first_use_rotation t on t.request_id=r.id and t.user_id=u.id
 where r.id=p_request and r.state='complete' and u.id=p_user and u.email_confirmed_at is not null
 and u.raw_app_meta_data->'grillad_internal'='true'::jsonb
 and u.raw_app_meta_data->>'control_client_request'=r.id::text
 and u.raw_app_meta_data->>'grillad_username'='gr-'||left(replace(r.id::text,'-',''),20)
 and u.email='grillad-'||left(encode(sha256(convert_to('grillad:internal:'||(u.raw_app_meta_data->>'grillad_username'),'UTF8')),'hex'),48)||'@accounts.grillad.invalid'
 and u.raw_app_meta_data->>'grillad_central_phone_hash'=encode(sha256(convert_to('grillad:central:'||r.id::text||':'||r.phone,'UTF8')),'hex')
$$;
create function grillad_private.first_use_ready(p_user uuid,p_session uuid,p_bound boolean) returns boolean
language plpgsql stable security definer set search_path=pg_catalog as $$
declare m jsonb; rid uuid; completed timestamptz; ctx jsonb;
begin
 select raw_app_meta_data into m from auth.users where id=p_user;
 if not found then return false;end if;
 select id into rid from naxa_control_private.client_provision_requests where target_user=p_user and state='complete' limit 1;
 if rid is null then return not(coalesce(m->'grillad_internal'='true'::jsonb,false) and m ? 'control_client_request'); end if;
 ctx:=grillad_private.first_use_context(p_user,rid);
 if ctx->>'state' is distinct from 'complete' or m->>'grillad_first_use_attempt' is distinct from ctx->>'attempt' or m->'must_change_password' is distinct from 'false'::jsonb then return false;end if;
 select completed_at into completed from grillad_private.first_use_rotation where request_id=rid and user_id=p_user;
 return exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and s.created_at>=completed and (s.not_after is null or s.not_after>now()) and (not p_bound or s.tag='famille:grillad'));
end $$;
create function grillad_private.first_use_begin(p_user uuid,p_request uuid,p_attempt uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'state' is distinct from 'pending' or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->'must_change_password'='true'::jsonb) then return false;end if;
 insert into grillad_private.first_use_rotation(request_id,user_id,attempt) values(p_request,p_user,p_attempt) on conflict do nothing;
 return found;
end $$;
create function grillad_private.first_use_finish(p_user uuid,p_request uuid,p_attempt uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'attempt' is distinct from p_attempt::text or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->>'grillad_first_use_attempt'=p_attempt::text and raw_app_meta_data->'must_change_password'='false'::jsonb) then return false;end if;
 update grillad_private.first_use_rotation set completed_at=coalesce(completed_at,clock_timestamp()) where request_id=p_request and user_id=p_user and attempt=p_attempt;
 return found;
end $$;
create function public.grillad_first_use_context(p_user uuid,p_request uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $$select grillad_private.first_use_context(p_user,p_request)$$;
create function public.grillad_first_use_begin(p_user uuid,p_request uuid,p_attempt uuid) returns boolean language sql security invoker set search_path=pg_catalog as $$select grillad_private.first_use_begin(p_user,p_request,p_attempt)$$;
create function public.grillad_first_use_finish(p_user uuid,p_request uuid,p_attempt uuid) returns boolean language sql security invoker set search_path=pg_catalog as $$select grillad_private.first_use_finish(p_user,p_request,p_attempt)$$;
revoke all on function grillad_private.first_use_ready(uuid,uuid,boolean),grillad_private.first_use_context(uuid,uuid),grillad_private.first_use_begin(uuid,uuid,uuid),grillad_private.first_use_finish(uuid,uuid,uuid),public.grillad_first_use_context(uuid,uuid),public.grillad_first_use_begin(uuid,uuid,uuid),public.grillad_first_use_finish(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function grillad_private.first_use_context(uuid,uuid),grillad_private.first_use_begin(uuid,uuid,uuid),grillad_private.first_use_finish(uuid,uuid,uuid),public.grillad_first_use_context(uuid,uuid),public.grillad_first_use_begin(uuid,uuid,uuid),public.grillad_first_use_finish(uuid,uuid,uuid) to service_role;



-- Shared reset ledger and RPC contract, source blob dc2f0ff594da454fc0cad7ba0e8bf1b7771f3438. Local only.
-- Common reset ledger: no secrets, explicit per-product adapters. Initial activation: pending GrillaD only.
create table naxa_control_private.client_access_reset(
 id uuid primary key,
 app_code text not null,
 provision_id uuid not null,
 user_id uuid not null references auth.users(id),
 actor uuid not null,
 actor_session uuid not null,
 reason text not null check(char_length(reason) between 15 and 500),
 state text not null check(state in ('reserved','issued','review')),
 created_at timestamptz not null default clock_timestamp(),
 finished_at timestamptz
);
create unique index client_access_reset_open on naxa_control_private.client_access_reset(app_code,user_id) where state in ('reserved','review');
alter table naxa_control_private.client_access_reset enable row level security;
alter table naxa_control_private.client_access_reset force row level security;
revoke all on naxa_control_private.client_access_reset from public,anon,authenticated,service_role;

create function naxa_control_private.client_access_reset_reserve(p_app text,p_login text,p_id uuid,p_actor uuid,p_session uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $
declare u auth.users%rowtype; r naxa_control_private.client_provision_requests%rowtype;
begin
 if not naxa_control_private.native_client_admin(p_actor,p_session) or p_app is distinct from 'grillad'
    or p_id is null or p_login is null or p_login !~ '^gr-[0-9a-f]{20}
CREATE OR REPLACE FUNCTION grillad_private.auth_finish(p_hash text, p_user uuid, p_session uuid, p_installation uuid, p_platform text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare d famille_private.account_devices%rowtype;tag_value text;
begin
 if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' or p_user is null or p_session is null or p_installation is null or p_platform not in ('android','web') then return false;end if;
 if not grillad_private.first_use_ready(p_user,p_session,false) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-device:'||p_user::text,0));
 select tag into tag_value from auth.sessions where id=p_session and user_id=p_user for update;
 if not found or (tag_value is not null and tag_value<>'famille:grillad') then return false;end if;
 if not exists(select 1 from famille_private.account_app_access g where g.user_id=p_user and g.app_code='grillad' and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now())) then return false;end if;
 select * into d from famille_private.account_devices where user_id=p_user and app_code='grillad' and installation_id=p_installation::text;
 if found and d.status<>'active' then return false;end if;
 -- Adapt the family's two-device protection per individual, not per shop.
 -- Never evict a different seller or automatically revoke an active device.
 if d.id is null and (select count(*) from famille_private.account_devices where user_id=p_user and app_code='grillad' and status='active')>=2 then return false;end if;
 if not famille_private.bind_auth_session(p_user,p_session,'grillad') then return false;end if;
 if d.id is null then
  insert into famille_private.account_devices(user_id,app_code,installation_id,auth_session_id,platform,device_label) values(p_user,'grillad',p_installation::text,p_session,p_platform,'GRILLAD');
 else update famille_private.account_devices set auth_session_id=p_session,last_seen_at=now(),platform=p_platform where id=d.id;
 end if;
 perform famille_private.clear_login_failures(p_hash,'grillad');
 insert into famille_private.account_audit_log(actor_id,subject_user_id,app_code,event_code,outcome) values(p_user,p_user,'grillad','device.registered','success');
 return true;
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.first_use_begin(p_user uuid, p_request uuid, p_attempt uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||p_request::text,0));
 if exists(select 1 from naxa_control_private.client_access_reset where app_code='grillad' and provision_id=p_request)
 or p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'state' is distinct from 'pending'
 or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->'must_change_password'='true'::jsonb) then return false;end if;
 insert into grillad_private.first_use_rotation(request_id,user_id,attempt) values(p_request,p_user,p_attempt) on conflict do nothing;
 return found;
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.first_use_begin_generation(p_user uuid, p_request uuid, p_attempt uuid, p_generation uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 if p_generation is null then return grillad_private.first_use_begin(p_user,p_request,p_attempt);end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||p_request::text,0));
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'state' is distinct from 'pending'
 or not exists(select 1 from naxa_control_private.client_access_reset where id=p_generation and app_code='grillad' and user_id=p_user and provision_id=p_request and state='issued')
 or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->'must_change_password'='true'::jsonb and raw_app_meta_data->>'grillad_reset_generation'=p_generation::text)
 then return false;end if;
 insert into grillad_private.first_use_rotation(request_id,user_id,attempt) values(p_request,p_user,p_attempt) on conflict do nothing;
 return found;
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.first_use_context(p_user uuid, p_request uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select jsonb_build_object('state',case when t.completed_at is not null then 'complete' when t.attempt is not null then 'rotating' else 'pending' end,'attempt',t.attempt)
 from naxa_control_private.client_provision_requests r join auth.users u on u.id=r.target_user
 left join grillad_private.first_use_rotation t on t.request_id=r.id and t.user_id=u.id
 where r.id=p_request and r.state='complete' and u.id=p_user and u.email_confirmed_at is not null
 and u.raw_app_meta_data->'grillad_internal'='true'::jsonb
 and u.raw_app_meta_data->>'control_client_request'=r.id::text
 and u.raw_app_meta_data->>'grillad_username'='gr-'||left(replace(r.id::text,'-',''),20)
 and u.email='grillad-'||left(encode(sha256(convert_to('grillad:internal:'||(u.raw_app_meta_data->>'grillad_username'),'UTF8')),'hex'),48)||'@accounts.grillad.invalid'
 and u.raw_app_meta_data->>'grillad_central_phone_hash'=encode(sha256(convert_to('grillad:central:'||r.id::text||':'||r.phone,'UTF8')),'hex')
$function$;

CREATE OR REPLACE FUNCTION grillad_private.first_use_finish(p_user uuid, p_request uuid, p_attempt uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'attempt' is distinct from p_attempt::text or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->>'grillad_first_use_attempt'=p_attempt::text and raw_app_meta_data->'must_change_password'='false'::jsonb) then return false;end if;
 update grillad_private.first_use_rotation set completed_at=coalesce(completed_at,clock_timestamp()) where request_id=p_request and user_id=p_user and attempt=p_attempt;
 return found;
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.first_use_ready(p_user uuid, p_session uuid, p_bound boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare m jsonb; rid uuid; completed timestamptz; ctx jsonb;
begin
 select raw_app_meta_data into m from auth.users where id=p_user;
 if not found then return false;end if;
 select id into rid from naxa_control_private.client_provision_requests where target_user=p_user and state='complete' limit 1;
 if rid is null then return not(coalesce(m->'grillad_internal'='true'::jsonb,false) and m ? 'control_client_request'); end if;
 ctx:=grillad_private.first_use_context(p_user,rid);
 if ctx->>'state' is distinct from 'complete' or m->>'grillad_first_use_attempt' is distinct from ctx->>'attempt' or m->'must_change_password' is distinct from 'false'::jsonb then return false;end if;
 select completed_at into completed from grillad_private.first_use_rotation where request_id=rid and user_id=p_user;
 return exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and s.created_at>=completed and (s.not_after is null or s.not_after>now()) and (not p_bound or s.tag='famille:grillad'));
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.renewal_workspace()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.organization,x.site),'[]'::jsonb) from (
 select distinct on(e.org) e.org,e.site,l.name,o.legal_name organization,'owner'::text role
 from grillad_private.enabled_sites e join famille_core.locations l on l.id=e.site and l.organization_id=e.org
 join famille_core.organizations o on o.id=e.org and o.status='active'
 join famille_core.applications a on a.code='grillad' and a.id=famille_core.current_app_id() and a.status='active'
 join famille_core.memberships m on m.user_id=auth.uid() and m.organization_id=e.org and m.app_id=a.id and m.status='active'
 join famille_core.role_assignments ra on ra.membership_id=m.id and ra.app_id=a.id and ra.organization_id=e.org and ra.role_code='owner' and ra.location_id is null and ra.status='active' and ra.starts_at<=now() and (ra.expires_at is null or ra.expires_at>now())
 join famille_core.client_app_access ca on ca.user_id=m.user_id and ca.app_id=a.id and ca.status='granted'
 where e.enabled and grillad_private.first_use_ready(auth.uid(),case when auth.jwt()->>'session_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then (auth.jwt()->>'session_id')::uuid else null end,true) and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
 and famille_core.can_access_outlet(e.org,a.id,e.site)
 and exists(select 1 from famille_private.account_app_access g where g.user_id=auth.uid() and g.app_code='grillad' and g.organization_id=e.org and (g.location_id is null or g.location_id=e.site) and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now()))
 and not famille_core.subscription_allows_workspace(e.org,a.id)
 and exists(select 1 from famille_core.subscriptions s join famille_core.plans p on p.id=s.plan_id and p.app_id=s.app_id where s.organization_id=e.org and s.app_id=a.id and s.status in ('expired','past_due','active') and s.ends_at<now() and p.code in ('grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year'))
 and not exists(select 1 from famille_core.subscriptions s where s.organization_id=e.org and s.app_id=a.id and s.status='suspended')
 order by e.org,e.site)x
$function$;

CREATE OR REPLACE FUNCTION public.grillad_first_use_begin_generation(p_user uuid, p_request uuid, p_attempt uuid, p_generation uuid)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$select grillad_private.first_use_begin_generation(p_user,p_request,p_attempt,p_generation)$function$;

revoke all on function grillad_private.first_use_begin_generation(uuid,uuid,uuid,uuid),public.grillad_first_use_begin_generation(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function grillad_private.first_use_begin_generation(uuid,uuid,uuid,uuid),public.grillad_first_use_begin_generation(uuid,uuid,uuid,uuid) to service_role;
-- Candidate: public-facing aliases are not Auth emails, account IDs or permissions.
-- Initial adapters: central GrillaD and NAXA SERVICES promoter identities only.
create table naxa_control_private.client_login_aliases(
 app_code text not null references famille_core.applications(code),
 public_login text not null,
 native_login text not null,
 user_id uuid not null,
 provision_id uuid not null,
 assigned_by uuid not null,
 assigned_at timestamptz not null default clock_timestamp(),
 primary key(app_code,public_login),
 unique(app_code,native_login),
 unique(app_code,user_id),
 check(public_login=upper(public_login)),
 check(char_length(public_login) between 5 and 55)
);
alter table naxa_control_private.client_login_aliases enable row level security;
alter table naxa_control_private.client_login_aliases force row level security;
revoke all on naxa_control_private.client_login_aliases from public,anon,authenticated,service_role;

-- Resolve only through a product-qualified, existing native identity. Do not trust caller-supplied UUIDs.
create function naxa_control_private.alias_native_identity(p_app text,p_native text)
returns table(user_id uuid,provision_id uuid) language sql stable security definer set search_path=pg_catalog as $$
 select r.target_user,r.id from naxa_control_private.client_provision_requests r
 join auth.users u on u.id=r.target_user
 where p_app='grillad' and p_native ~ '^gr-[0-9a-f]{20}$' and r.state='complete'
 and u.raw_app_meta_data->>'grillad_username'=p_native and u.deleted_at is null
 and grillad_private.first_use_context(u.id,r.id) is not null
 union all
 select r.auth_user_id,r.id from ns_control_private.promoter_requests r
 join public.ns_accounts a on a.id=r.account_id and a.auth_user_id=r.auth_user_id
 join auth.users u on u.id=r.auth_user_id
 where p_app='naxa_services' and p_native ~ '^NS-[A-Z0-9]{4,12}$'
 and r.completed_at is not null and r.login_id=p_native and a.login_id=r.login_id and a.auth_alias=r.auth_alias
 and u.email=r.auth_alias and u.email_confirmed_at is not null and u.deleted_at is null and a.status='active'
 and u.raw_app_meta_data->>'app_code'='naxa-services' and u.raw_app_meta_data->>'control_naxa_services_request'=r.id::text
$$;

create function naxa_control_private.assign_client_login_alias(p_app text,p_native text,p_stem text,p_actor uuid,p_session uuid)
returns text language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid; rid uuid; existing text; candidate text; idx integer; prefix text;
begin
 if not naxa_control_private.native_client_admin(p_actor,p_session) then return null;end if;
 prefix:=case p_app when 'grillad' then 'GR' when 'naxa_services' then 'NS' else null end;
 if prefix is null or p_stem is null or char_length(p_stem) not between 2 and 40 or p_stem !~ '^[A-Z]+(-[A-Z]+)*$' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:'||p_app,0));
 select n.user_id,n.provision_id into uid,rid from naxa_control_private.alias_native_identity(p_app,p_native)n;
 if not found then return null;end if;
 select a.public_login into existing from naxa_control_private.client_login_aliases a where a.app_code=p_app and a.user_id=uid and a.provision_id=rid and a.native_login=p_native;
 if found then return existing;end if;
 for idx in 1..999999 loop
  candidate:=prefix||'-'||p_stem||case when idx=1 then '' else '-'||idx::text end;
  -- Never occupy generated legacy namespaces, even for a currently unused historical ID.
  if (p_app='grillad' and candidate ~ '^GR-[0-9A-F]{20}$') or (p_app='naxa_services' and candidate ~ '^NS-[0-9A-F]{12}$') then continue;end if;
  if p_app='naxa_services' and (exists(select 1 from public.ns_accounts where login_id=candidate) or exists(select 1 from ns_control_private.promoter_requests where login_id=candidate)) then continue;end if;
  insert into naxa_control_private.client_login_aliases(app_code,public_login,native_login,user_id,provision_id,assigned_by)
  values(p_app,candidate,p_native,uid,rid,p_actor) on conflict(app_code,public_login) do nothing;
  if found then return candidate;end if;
 end loop;
 return null;
end $$;

-- A legacy NS account must not silently claim a friendly alias after its allocation.
-- Keep the common transaction lock for competing registration and legacy insert/update.
create function naxa_control_private.ns_login_alias_collision_guard()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:naxa_services',0));
 if exists(select 1 from naxa_control_private.client_login_aliases a where a.app_code='naxa_services' and a.public_login=upper(new.login_id)) then
  raise exception 'NS_LOGIN_NAMESPACE_COLLISION' using errcode='23505';
 end if;
 return new;
end $$;
create trigger ns_login_alias_collision_guard before insert or update of login_id on public.ns_accounts
for each row execute function naxa_control_private.ns_login_alias_collision_guard();

create function naxa_control_private.resolve_client_login_alias(p_app text,p_login text)
returns text language sql stable security definer set search_path=pg_catalog as $$
 select a.native_login from naxa_control_private.client_login_aliases a
 join lateral naxa_control_private.alias_native_identity(a.app_code,a.native_login)n on n.user_id=a.user_id and n.provision_id=a.provision_id
 where a.app_code=p_app and a.public_login=upper(btrim(p_login))
$$;
create function public.naxa_control_assign_client_login_alias(p_app text,p_native text,p_stem text,p_actor uuid,p_session uuid)
returns text language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.assign_client_login_alias(p_app,p_native,p_stem,p_actor,p_session)$$;
create function public.naxa_control_resolve_client_login_alias(p_app text,p_login text)
returns text language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.resolve_client_login_alias(p_app,p_login)$$;
revoke all on function naxa_control_private.alias_native_identity(text,text),naxa_control_private.assign_client_login_alias(text,text,text,uuid,uuid),naxa_control_private.resolve_client_login_alias(text,text),naxa_control_private.ns_login_alias_collision_guard(),public.naxa_control_assign_client_login_alias(text,text,text,uuid,uuid),public.naxa_control_resolve_client_login_alias(text,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.assign_client_login_alias(text,text,text,uuid,uuid),naxa_control_private.resolve_client_login_alias(text,text),public.naxa_control_assign_client_login_alias(text,text,text,uuid,uuid),public.naxa_control_resolve_client_login_alias(text,text) to service_role;



alter table famille_core.subscriptions add column if not exists grace_until timestamptz;
-- GrillaD: one free 72-hour period after verified first-use, no payment evidence created.
create table grillad_private.central_trials(
 request_id uuid primary key references naxa_control_private.client_provision_requests(id),
 user_id uuid not null unique references auth.users(id),
 contact_hash text not null unique check(contact_hash ~ '^[0-9a-f]{64}$'),
 subscription_id uuid not null unique references famille_core.subscriptions(id),
 starts_at timestamptz not null, ends_at timestamptz not null,
 check(ends_at=starts_at+interval '72 hours')
);
alter table grillad_private.central_trials enable row level security;
revoke all on grillad_private.central_trials from public,anon,authenticated,service_role;
create function grillad_private.grant_central_trial(p_request uuid,p_user uuid,p_completed timestamptz) returns boolean
language plpgsql security definer set search_path=pg_catalog as $trial$
declare r naxa_control_private.client_provision_requests%rowtype; s famille_core.subscriptions%rowtype; h text;
begin
 if p_completed is null or p_completed>clock_timestamp() then return false; end if;
 select * into r from naxa_control_private.client_provision_requests where id=p_request and target_user=p_user and state='complete' for update;
 if not found or r.result->>'status' <> 'billing_only' or not exists(select 1 from grillad_private.first_use_rotation f where f.request_id=p_request and f.user_id=p_user and f.completed_at=p_completed) then return false;end if;
 if not exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and u.deleted_at is null and u.raw_app_meta_data->'grillad_internal'='true'::jsonb and u.raw_app_meta_data->'must_change_password'='false'::jsonb and u.raw_app_meta_data->>'control_client_request'=p_request::text) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-trial-contact:'||r.phone,0));
 h:=encode(sha256(convert_to('grillad-central-trial:'||r.phone,'UTF8')),'hex');
 if exists(select 1 from grillad_private.central_trials where request_id=p_request or user_id=p_user or contact_hash=h) or exists(select 1 from grillad_private.signup_trials where user_id=p_user or contact_phone=r.phone) then return false;end if;
 select * into s from famille_core.subscriptions where id=(r.result->>'subscription')::uuid and organization_id=(r.result->>'org')::uuid for update;
 if not found or s.status<>'expired' or s.starts_at is not null or s.grace_until is not null or not exists(select 1 from famille_core.plans pl join famille_core.applications a on a.id=pl.app_id where pl.id=s.plan_id and a.id=s.app_id and a.code='grillad' and pl.code=r.plan_code and pl.status='active') then return false;end if;
 if exists(select 1 from famille_core.subscriptions x where x.organization_id=s.organization_id and x.app_id=s.app_id and x.id<>s.id) or exists(select 1 from famille_core.payment_intents i where i.subscription_id=s.id) then return false;end if;
 insert into grillad_private.central_trials values(p_request,p_user,h,s.id,p_completed,p_completed+interval '72 hours');
 update famille_core.subscriptions set status=case when p_completed+interval '72 hours'>now() then 'active' else 'expired' end,starts_at=p_completed,ends_at=p_completed+interval '72 hours',updated_at=now() where id=s.id;
 return true;
end $trial$;
revoke all on function grillad_private.grant_central_trial(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
create function grillad_private.activate_central_trial_after_rotation() returns trigger
language plpgsql security definer set search_path=pg_catalog as $trigger$
begin
 if new.completed_at is not null and (old.completed_at is distinct from new.completed_at) then
  perform grillad_private.grant_central_trial(new.request_id,new.user_id,new.completed_at);
 end if;
 return new;
end $trigger$;
revoke all on function grillad_private.activate_central_trial_after_rotation() from public,anon,authenticated,service_role;
create trigger central_trial_after_rotation after update of completed_at on grillad_private.first_use_rotation for each row execute function grillad_private.activate_central_trial_after_rotation();
CREATE OR REPLACE FUNCTION grillad_private.self_trial(p_user uuid, p_session uuid, p_email text, p_name text, p_phone text, p_org text, p_site text, p_terms text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare a uuid;pl uuid;o uuid;s uuid;m uuid;sub uuid;t timestamptz:=now();h text;old grillad_private.signup_trials%rowtype;
begin
 if p_user is null or p_session is null or p_email is null or p_terms is distinct from 'grillad-2026-11-28-v1' or p_phone is null or p_phone!~'^\+[1-9][0-9]{7,14}$' or length(coalesce(btrim(p_name),'')) not between 2 and 80 or length(coalesce(btrim(p_org),'')) not between 2 and 160 or length(coalesce(btrim(p_site),'')) not between 2 and 160 or concat(p_name,p_org,p_site)~'[[:cntrl:]]' then raise exception 'GRILLAD_SIGNUP_INPUT' using errcode='22023';end if;
 if not exists(
  select 1 from auth.users u
  where u.id=p_user and lower(u.email)=lower(p_email)
    and coalesce(to_jsonb(u)->>'is_anonymous','false')='false'
    and (
      (p_email ~ '^grillad-[0-9a-f]{48}@accounts[.]grillad[.]invalid$' and u.raw_app_meta_data->>'grillad_internal'='true')
      or (p_email ~ '^grillad-naxa-[0-9a-f]{48}@accounts[.]grillad[.]invalid$' and u.raw_app_meta_data->>'grillad_federated'='true'
          and u.raw_app_meta_data->>'naxa_subject' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    )
 ) or not exists(
  select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and (s.tag is null or s.tag='famille:grillad')
 ) then raise exception 'GRILLAD_IDENTITY_UNVERIFIED' using errcode='42501';end if;
 h:=encode(sha256(convert_to('grillad-trial:'||lower(p_email),'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('grillad-central:'||p_user::text,0));
 perform pg_advisory_xact_lock(hashtextextended('grillad-trial:'||h,0));
 perform pg_advisory_xact_lock(hashtextextended('grillad-trial-contact:'||p_phone,0));
 select * into old from grillad_private.signup_trials where user_id=p_user;
 if found then return jsonb_build_object('org',old.org,'site',old.site,'trial_ends_at',old.ends_at);end if;
 if exists(select 1 from grillad_private.signup_trials where email_hash=h or contact_phone=p_phone) or exists(select 1 from grillad_private.central_trials where user_id=p_user or contact_hash=encode(sha256(convert_to('grillad-central-trial:'||p_phone,'UTF8')),'hex')) then raise exception 'GRILLAD_TRIAL_USED' using errcode='42501';end if;
 select id into a from famille_core.applications where code='grillad' and status in ('planned','active') for update;
 select id into pl from famille_core.plans where app_id=a and code='grillad_premium_month' and status='active';
 if pl is null then raise exception 'GRILLAD_PLAN' using errcode='22023';end if;
 if exists(select 1 from famille_core.memberships where user_id=p_user and app_id=a) or exists(select 1 from famille_core.client_app_access where user_id=p_user and app_id=a) or exists(select 1 from famille_private.account_app_access where user_id=p_user and app_code='grillad') then raise exception 'GRILLAD_EXISTING_ACCOUNT' using errcode='42501';end if;
 update famille_core.applications set status='active' where id=a and status='planned';
 insert into famille_core.organizations(legal_name,organization_type,status,created_by) values(btrim(p_org),'retail','active',p_user) returning id into o;
 insert into famille_core.organization_apps(organization_id,app_id,status,activated_at) values(o,a,'active',t);
 insert into famille_core.locations(organization_id,name) values(o,btrim(p_site)) returning id into s;
 insert into grillad_private.enabled_sites(org,site) values(o,s);
 insert into famille_core.memberships(user_id,organization_id,app_id,status,joined_at) values(p_user,o,a,'active',t) returning id into m;
 insert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code,granted_by) values(m,a,o,'owner',p_user);
 insert into famille_core.client_app_access(user_id,app_id,status,granted_by) values(p_user,a,'granted',p_user);
 insert into famille_private.account_app_access(user_id,app_code,account_kind,organization_id,role_code,granted_by) values(p_user,'grillad','professional',o,'owner',p_user);
 insert into famille_core.subscriptions(organization_id,app_id,plan_id,status,starts_at,ends_at) values(o,a,pl,'active',t,t+interval '72 hours') returning id into sub;
 insert into grillad_private.signup_trials values(p_user,h,o,s,sub,p_phone,p_terms,t,t+interval '72 hours');
 insert into grillad_private.personal_profiles(user_id,display_name,revision) values(p_user,btrim(p_name),1);
 return jsonb_build_object('org',o,'site',s,'trial_ends_at',t+interval '72 hours');
end $function$
;
-- Backfill only previously verified first-use activations, preserving their original timestamp.
select grillad_private.grant_central_trial(request_id,user_id,completed_at) from grillad_private.first_use_rotation where completed_at is not null order by completed_at;

notify pgrst,'reload schema';
commit;

    or p_reason is null or char_length(btrim(p_reason)) not between 15 and 500 then return null;end if;
 select a.* into u from auth.users a join naxa_control_private.client_provision_requests q on q.target_user=a.id
 where q.state='complete' and a.raw_app_meta_data->>'grillad_username'=p_login
 and a.raw_app_meta_data->'grillad_internal'='true'::jsonb
 and a.raw_app_meta_data->'must_change_password'='true'::jsonb
 and a.last_sign_in_at is null and a.email_confirmed_at is not null
 and a.deleted_at is null and (a.banned_until is null or a.banned_until<=now());
 if not found then return null;end if;
 select * into r from naxa_control_private.client_provision_requests where target_user=u.id and state='complete';
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||r.id::text,0));
 -- Recheck state and sessions after acquiring the rotation lock. Never reset an activated or shared identity.
 if grillad_private.first_use_context(u.id,r.id)->>'state' is distinct from 'pending'
 or exists(select 1 from auth.sessions where user_id=u.id)
 or exists(select 1 from auth.users where id=u.id and last_sign_in_at is not null)
 or exists(select 1 from naxa_control_private.client_access_reset where app_code=p_app and user_id=u.id)
 then return null;end if;
 insert into naxa_control_private.client_access_reset(id,app_code,provision_id,user_id,actor,actor_session,reason,state)
 values(p_id,p_app,r.id,u.id,p_actor,p_session,btrim(p_reason),'reserved');
 return jsonb_build_object('user_id',u.id,'provision_id',r.id,'login_id',p_login,'email',u.email);
end $;

create function naxa_control_private.client_access_reset_finish(p_id uuid,p_actor uuid,p_session uuid,p_success boolean)
returns boolean language plpgsql security definer set search_path=pg_catalog as $
declare r naxa_control_private.client_access_reset%rowtype;
begin
 select * into r from naxa_control_private.client_access_reset where id=p_id and actor=p_actor and actor_session=p_session and state='reserved' for update;
 if not found then return false;end if;
 if p_success is true and (not naxa_control_private.native_client_admin(p_actor,p_session)
 or not exists(select 1 from auth.users u where u.id=r.user_id and u.raw_app_meta_data->>'grillad_reset_generation'=p_id::text and u.raw_app_meta_data->'must_change_password'='true'::jsonb))
 then return false;end if;
 update naxa_control_private.client_access_reset set state=case when p_success is true then 'issued' else 'review' end,finished_at=clock_timestamp() where id=p_id;
 return true;
end $;
create function public.naxa_control_client_access_reset_reserve(p_app text,p_login text,p_id uuid,p_actor uuid,p_session uuid,p_reason text)
returns jsonb language sql security invoker set search_path=pg_catalog as $select naxa_control_private.client_access_reset_reserve(p_app,p_login,p_id,p_actor,p_session,p_reason)$;
create function public.naxa_control_client_access_reset_finish(p_id uuid,p_actor uuid,p_session uuid,p_success boolean)
returns boolean language sql security invoker set search_path=pg_catalog as $select naxa_control_private.client_access_reset_finish(p_id,p_actor,p_session,p_success)$;
revoke all on function naxa_control_private.client_access_reset_reserve(text,text,uuid,uuid,uuid,text),naxa_control_private.client_access_reset_finish(uuid,uuid,uuid,boolean),public.naxa_control_client_access_reset_reserve(text,text,uuid,uuid,uuid,text),public.naxa_control_client_access_reset_finish(uuid,uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.client_access_reset_reserve(text,text,uuid,uuid,uuid,text),naxa_control_private.client_access_reset_finish(uuid,uuid,uuid,boolean),public.naxa_control_client_access_reset_reserve(text,text,uuid,uuid,uuid,text),public.naxa_control_client_access_reset_finish(uuid,uuid,uuid,boolean) to service_role;


-- Current hosted hooks read from pg_get_functiondef; overwrite only in the disposable stack.
CREATE OR REPLACE FUNCTION grillad_private.auth_finish(p_hash text, p_user uuid, p_session uuid, p_installation uuid, p_platform text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare d famille_private.account_devices%rowtype;tag_value text;
begin
 if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' or p_user is null or p_session is null or p_installation is null or p_platform not in ('android','web') then return false;end if;
 if not grillad_private.first_use_ready(p_user,p_session,false) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-device:'||p_user::text,0));
 select tag into tag_value from auth.sessions where id=p_session and user_id=p_user for update;
 if not found or (tag_value is not null and tag_value<>'famille:grillad') then return false;end if;
 if not exists(select 1 from famille_private.account_app_access g where g.user_id=p_user and g.app_code='grillad' and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now())) then return false;end if;
 select * into d from famille_private.account_devices where user_id=p_user and app_code='grillad' and installation_id=p_installation::text;
 if found and d.status<>'active' then return false;end if;
 -- Adapt the family's two-device protection per individual, not per shop.
 -- Never evict a different seller or automatically revoke an active device.
 if d.id is null and (select count(*) from famille_private.account_devices where user_id=p_user and app_code='grillad' and status='active')>=2 then return false;end if;
 if not famille_private.bind_auth_session(p_user,p_session,'grillad') then return false;end if;
 if d.id is null then
  insert into famille_private.account_devices(user_id,app_code,installation_id,auth_session_id,platform,device_label) values(p_user,'grillad',p_installation::text,p_session,p_platform,'GRILLAD');
 else update famille_private.account_devices set auth_session_id=p_session,last_seen_at=now(),platform=p_platform where id=d.id;
 end if;
 perform famille_private.clear_login_failures(p_hash,'grillad');
 insert into famille_private.account_audit_log(actor_id,subject_user_id,app_code,event_code,outcome) values(p_user,p_user,'grillad','device.registered','success');
 return true;
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.first_use_begin(p_user uuid, p_request uuid, p_attempt uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||p_request::text,0));
 if exists(select 1 from naxa_control_private.client_access_reset where app_code='grillad' and provision_id=p_request)
 or p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'state' is distinct from 'pending'
 or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->'must_change_password'='true'::jsonb) then return false;end if;
 insert into grillad_private.first_use_rotation(request_id,user_id,attempt) values(p_request,p_user,p_attempt) on conflict do nothing;
 return found;
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.first_use_begin_generation(p_user uuid, p_request uuid, p_attempt uuid, p_generation uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 if p_generation is null then return grillad_private.first_use_begin(p_user,p_request,p_attempt);end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||p_request::text,0));
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'state' is distinct from 'pending'
 or not exists(select 1 from naxa_control_private.client_access_reset where id=p_generation and app_code='grillad' and user_id=p_user and provision_id=p_request and state='issued')
 or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->'must_change_password'='true'::jsonb and raw_app_meta_data->>'grillad_reset_generation'=p_generation::text)
 then return false;end if;
 insert into grillad_private.first_use_rotation(request_id,user_id,attempt) values(p_request,p_user,p_attempt) on conflict do nothing;
 return found;
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.first_use_context(p_user uuid, p_request uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select jsonb_build_object('state',case when t.completed_at is not null then 'complete' when t.attempt is not null then 'rotating' else 'pending' end,'attempt',t.attempt)
 from naxa_control_private.client_provision_requests r join auth.users u on u.id=r.target_user
 left join grillad_private.first_use_rotation t on t.request_id=r.id and t.user_id=u.id
 where r.id=p_request and r.state='complete' and u.id=p_user and u.email_confirmed_at is not null
 and u.raw_app_meta_data->'grillad_internal'='true'::jsonb
 and u.raw_app_meta_data->>'control_client_request'=r.id::text
 and u.raw_app_meta_data->>'grillad_username'='gr-'||left(replace(r.id::text,'-',''),20)
 and u.email='grillad-'||left(encode(sha256(convert_to('grillad:internal:'||(u.raw_app_meta_data->>'grillad_username'),'UTF8')),'hex'),48)||'@accounts.grillad.invalid'
 and u.raw_app_meta_data->>'grillad_central_phone_hash'=encode(sha256(convert_to('grillad:central:'||r.id::text||':'||r.phone,'UTF8')),'hex')
$function$;

CREATE OR REPLACE FUNCTION grillad_private.first_use_finish(p_user uuid, p_request uuid, p_attempt uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'attempt' is distinct from p_attempt::text or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->>'grillad_first_use_attempt'=p_attempt::text and raw_app_meta_data->'must_change_password'='false'::jsonb) then return false;end if;
 update grillad_private.first_use_rotation set completed_at=coalesce(completed_at,clock_timestamp()) where request_id=p_request and user_id=p_user and attempt=p_attempt;
 return found;
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.first_use_ready(p_user uuid, p_session uuid, p_bound boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare m jsonb; rid uuid; completed timestamptz; ctx jsonb;
begin
 select raw_app_meta_data into m from auth.users where id=p_user;
 if not found then return false;end if;
 select id into rid from naxa_control_private.client_provision_requests where target_user=p_user and state='complete' limit 1;
 if rid is null then return not(coalesce(m->'grillad_internal'='true'::jsonb,false) and m ? 'control_client_request'); end if;
 ctx:=grillad_private.first_use_context(p_user,rid);
 if ctx->>'state' is distinct from 'complete' or m->>'grillad_first_use_attempt' is distinct from ctx->>'attempt' or m->'must_change_password' is distinct from 'false'::jsonb then return false;end if;
 select completed_at into completed from grillad_private.first_use_rotation where request_id=rid and user_id=p_user;
 return exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and s.created_at>=completed and (s.not_after is null or s.not_after>now()) and (not p_bound or s.tag='famille:grillad'));
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.renewal_workspace()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.organization,x.site),'[]'::jsonb) from (
 select distinct on(e.org) e.org,e.site,l.name,o.legal_name organization,'owner'::text role
 from grillad_private.enabled_sites e join famille_core.locations l on l.id=e.site and l.organization_id=e.org
 join famille_core.organizations o on o.id=e.org and o.status='active'
 join famille_core.applications a on a.code='grillad' and a.id=famille_core.current_app_id() and a.status='active'
 join famille_core.memberships m on m.user_id=auth.uid() and m.organization_id=e.org and m.app_id=a.id and m.status='active'
 join famille_core.role_assignments ra on ra.membership_id=m.id and ra.app_id=a.id and ra.organization_id=e.org and ra.role_code='owner' and ra.location_id is null and ra.status='active' and ra.starts_at<=now() and (ra.expires_at is null or ra.expires_at>now())
 join famille_core.client_app_access ca on ca.user_id=m.user_id and ca.app_id=a.id and ca.status='granted'
 where e.enabled and grillad_private.first_use_ready(auth.uid(),case when auth.jwt()->>'session_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then (auth.jwt()->>'session_id')::uuid else null end,true) and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
 and famille_core.can_access_outlet(e.org,a.id,e.site)
 and exists(select 1 from famille_private.account_app_access g where g.user_id=auth.uid() and g.app_code='grillad' and g.organization_id=e.org and (g.location_id is null or g.location_id=e.site) and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now()))
 and not famille_core.subscription_allows_workspace(e.org,a.id)
 and exists(select 1 from famille_core.subscriptions s join famille_core.plans p on p.id=s.plan_id and p.app_id=s.app_id where s.organization_id=e.org and s.app_id=a.id and s.status in ('expired','past_due','active') and s.ends_at<now() and p.code in ('grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year'))
 and not exists(select 1 from famille_core.subscriptions s where s.organization_id=e.org and s.app_id=a.id and s.status='suspended')
 order by e.org,e.site)x
$function$;

CREATE OR REPLACE FUNCTION public.grillad_first_use_begin_generation(p_user uuid, p_request uuid, p_attempt uuid, p_generation uuid)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$select grillad_private.first_use_begin_generation(p_user,p_request,p_attempt,p_generation)$function$;

revoke all on function grillad_private.first_use_begin_generation(uuid,uuid,uuid,uuid),public.grillad_first_use_begin_generation(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function grillad_private.first_use_begin_generation(uuid,uuid,uuid,uuid),public.grillad_first_use_begin_generation(uuid,uuid,uuid,uuid) to service_role;
-- Candidate: public-facing aliases are not Auth emails, account IDs or permissions.
-- Initial adapters: central GrillaD and NAXA SERVICES promoter identities only.
create table naxa_control_private.client_login_aliases(
 app_code text not null references famille_core.applications(code),
 public_login text not null,
 native_login text not null,
 user_id uuid not null,
 provision_id uuid not null,
 assigned_by uuid not null,
 assigned_at timestamptz not null default clock_timestamp(),
 primary key(app_code,public_login),
 unique(app_code,native_login),
 unique(app_code,user_id),
 check(public_login=upper(public_login)),
 check(char_length(public_login) between 5 and 55)
);
alter table naxa_control_private.client_login_aliases enable row level security;
alter table naxa_control_private.client_login_aliases force row level security;
revoke all on naxa_control_private.client_login_aliases from public,anon,authenticated,service_role;

-- Resolve only through a product-qualified, existing native identity. Do not trust caller-supplied UUIDs.
create function naxa_control_private.alias_native_identity(p_app text,p_native text)
returns table(user_id uuid,provision_id uuid) language sql stable security definer set search_path=pg_catalog as $$
 select r.target_user,r.id from naxa_control_private.client_provision_requests r
 join auth.users u on u.id=r.target_user
 where p_app='grillad' and p_native ~ '^gr-[0-9a-f]{20}$' and r.state='complete'
 and u.raw_app_meta_data->>'grillad_username'=p_native and u.deleted_at is null
 and grillad_private.first_use_context(u.id,r.id) is not null
 union all
 select r.auth_user_id,r.id from ns_control_private.promoter_requests r
 join public.ns_accounts a on a.id=r.account_id and a.auth_user_id=r.auth_user_id
 join auth.users u on u.id=r.auth_user_id
 where p_app='naxa_services' and p_native ~ '^NS-[A-Z0-9]{4,12}$'
 and r.completed_at is not null and r.login_id=p_native and a.login_id=r.login_id and a.auth_alias=r.auth_alias
 and u.email=r.auth_alias and u.email_confirmed_at is not null and u.deleted_at is null and a.status='active'
 and u.raw_app_meta_data->>'app_code'='naxa-services' and u.raw_app_meta_data->>'control_naxa_services_request'=r.id::text
$$;

create function naxa_control_private.assign_client_login_alias(p_app text,p_native text,p_stem text,p_actor uuid,p_session uuid)
returns text language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid; rid uuid; existing text; candidate text; idx integer; prefix text;
begin
 if not naxa_control_private.native_client_admin(p_actor,p_session) then return null;end if;
 prefix:=case p_app when 'grillad' then 'GR' when 'naxa_services' then 'NS' else null end;
 if prefix is null or p_stem is null or char_length(p_stem) not between 2 and 40 or p_stem !~ '^[A-Z]+(-[A-Z]+)*$' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:'||p_app,0));
 select n.user_id,n.provision_id into uid,rid from naxa_control_private.alias_native_identity(p_app,p_native)n;
 if not found then return null;end if;
 select a.public_login into existing from naxa_control_private.client_login_aliases a where a.app_code=p_app and a.user_id=uid and a.provision_id=rid and a.native_login=p_native;
 if found then return existing;end if;
 for idx in 1..999999 loop
  candidate:=prefix||'-'||p_stem||case when idx=1 then '' else '-'||idx::text end;
  -- Never occupy generated legacy namespaces, even for a currently unused historical ID.
  if (p_app='grillad' and candidate ~ '^GR-[0-9A-F]{20}$') or (p_app='naxa_services' and candidate ~ '^NS-[0-9A-F]{12}$') then continue;end if;
  if p_app='naxa_services' and (exists(select 1 from public.ns_accounts where login_id=candidate) or exists(select 1 from ns_control_private.promoter_requests where login_id=candidate)) then continue;end if;
  insert into naxa_control_private.client_login_aliases(app_code,public_login,native_login,user_id,provision_id,assigned_by)
  values(p_app,candidate,p_native,uid,rid,p_actor) on conflict(app_code,public_login) do nothing;
  if found then return candidate;end if;
 end loop;
 return null;
end $$;

-- A legacy NS account must not silently claim a friendly alias after its allocation.
-- Keep the common transaction lock for competing registration and legacy insert/update.
create function naxa_control_private.ns_login_alias_collision_guard()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:naxa_services',0));
 if exists(select 1 from naxa_control_private.client_login_aliases a where a.app_code='naxa_services' and a.public_login=upper(new.login_id)) then
  raise exception 'NS_LOGIN_NAMESPACE_COLLISION' using errcode='23505';
 end if;
 return new;
end $$;
create trigger ns_login_alias_collision_guard before insert or update of login_id on public.ns_accounts
for each row execute function naxa_control_private.ns_login_alias_collision_guard();

create function naxa_control_private.resolve_client_login_alias(p_app text,p_login text)
returns text language sql stable security definer set search_path=pg_catalog as $$
 select a.native_login from naxa_control_private.client_login_aliases a
 join lateral naxa_control_private.alias_native_identity(a.app_code,a.native_login)n on n.user_id=a.user_id and n.provision_id=a.provision_id
 where a.app_code=p_app and a.public_login=upper(btrim(p_login))
$$;
create function public.naxa_control_assign_client_login_alias(p_app text,p_native text,p_stem text,p_actor uuid,p_session uuid)
returns text language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.assign_client_login_alias(p_app,p_native,p_stem,p_actor,p_session)$$;
create function public.naxa_control_resolve_client_login_alias(p_app text,p_login text)
returns text language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.resolve_client_login_alias(p_app,p_login)$$;
revoke all on function naxa_control_private.alias_native_identity(text,text),naxa_control_private.assign_client_login_alias(text,text,text,uuid,uuid),naxa_control_private.resolve_client_login_alias(text,text),naxa_control_private.ns_login_alias_collision_guard(),public.naxa_control_assign_client_login_alias(text,text,text,uuid,uuid),public.naxa_control_resolve_client_login_alias(text,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.assign_client_login_alias(text,text,text,uuid,uuid),naxa_control_private.resolve_client_login_alias(text,text),public.naxa_control_assign_client_login_alias(text,text,text,uuid,uuid),public.naxa_control_resolve_client_login_alias(text,text) to service_role;



alter table famille_core.subscriptions add column if not exists grace_until timestamptz;
-- GrillaD: one free 72-hour period after verified first-use, no payment evidence created.
create table grillad_private.central_trials(
 request_id uuid primary key references naxa_control_private.client_provision_requests(id),
 user_id uuid not null unique references auth.users(id),
 contact_hash text not null unique check(contact_hash ~ '^[0-9a-f]{64}$'),
 subscription_id uuid not null unique references famille_core.subscriptions(id),
 starts_at timestamptz not null, ends_at timestamptz not null,
 check(ends_at=starts_at+interval '72 hours')
);
alter table grillad_private.central_trials enable row level security;
revoke all on grillad_private.central_trials from public,anon,authenticated,service_role;
create function grillad_private.grant_central_trial(p_request uuid,p_user uuid,p_completed timestamptz) returns boolean
language plpgsql security definer set search_path=pg_catalog as $trial$
declare r naxa_control_private.client_provision_requests%rowtype; s famille_core.subscriptions%rowtype; h text;
begin
 if p_completed is null or p_completed>clock_timestamp() then return false; end if;
 select * into r from naxa_control_private.client_provision_requests where id=p_request and target_user=p_user and state='complete' for update;
 if not found or r.result->>'status' <> 'billing_only' or not exists(select 1 from grillad_private.first_use_rotation f where f.request_id=p_request and f.user_id=p_user and f.completed_at=p_completed) then return false;end if;
 if not exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and u.deleted_at is null and u.raw_app_meta_data->'grillad_internal'='true'::jsonb and u.raw_app_meta_data->'must_change_password'='false'::jsonb and u.raw_app_meta_data->>'control_client_request'=p_request::text) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-trial-contact:'||r.phone,0));
 h:=encode(sha256(convert_to('grillad-central-trial:'||r.phone,'UTF8')),'hex');
 if exists(select 1 from grillad_private.central_trials where request_id=p_request or user_id=p_user or contact_hash=h) or exists(select 1 from grillad_private.signup_trials where user_id=p_user or contact_phone=r.phone) then return false;end if;
 select * into s from famille_core.subscriptions where id=(r.result->>'subscription')::uuid and organization_id=(r.result->>'org')::uuid for update;
 if not found or s.status<>'expired' or s.starts_at is not null or s.grace_until is not null or not exists(select 1 from famille_core.plans pl join famille_core.applications a on a.id=pl.app_id where pl.id=s.plan_id and a.id=s.app_id and a.code='grillad' and pl.code=r.plan_code and pl.status='active') then return false;end if;
 if exists(select 1 from famille_core.subscriptions x where x.organization_id=s.organization_id and x.app_id=s.app_id and x.id<>s.id) or exists(select 1 from famille_core.payment_intents i where i.subscription_id=s.id) then return false;end if;
 insert into grillad_private.central_trials values(p_request,p_user,h,s.id,p_completed,p_completed+interval '72 hours');
 update famille_core.subscriptions set status=case when p_completed+interval '72 hours'>now() then 'active' else 'expired' end,starts_at=p_completed,ends_at=p_completed+interval '72 hours',updated_at=now() where id=s.id;
 return true;
end $trial$;
revoke all on function grillad_private.grant_central_trial(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
create function grillad_private.activate_central_trial_after_rotation() returns trigger
language plpgsql security definer set search_path=pg_catalog as $trigger$
begin
 if new.completed_at is not null and (old.completed_at is distinct from new.completed_at) then
  perform grillad_private.grant_central_trial(new.request_id,new.user_id,new.completed_at);
 end if;
 return new;
end $trigger$;
revoke all on function grillad_private.activate_central_trial_after_rotation() from public,anon,authenticated,service_role;
create trigger central_trial_after_rotation after update of completed_at on grillad_private.first_use_rotation for each row execute function grillad_private.activate_central_trial_after_rotation();
CREATE OR REPLACE FUNCTION grillad_private.self_trial(p_user uuid, p_session uuid, p_email text, p_name text, p_phone text, p_org text, p_site text, p_terms text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare a uuid;pl uuid;o uuid;s uuid;m uuid;sub uuid;t timestamptz:=now();h text;old grillad_private.signup_trials%rowtype;
begin
 if p_user is null or p_session is null or p_email is null or p_terms is distinct from 'grillad-2026-11-28-v1' or p_phone is null or p_phone!~'^\+[1-9][0-9]{7,14}$' or length(coalesce(btrim(p_name),'')) not between 2 and 80 or length(coalesce(btrim(p_org),'')) not between 2 and 160 or length(coalesce(btrim(p_site),'')) not between 2 and 160 or concat(p_name,p_org,p_site)~'[[:cntrl:]]' then raise exception 'GRILLAD_SIGNUP_INPUT' using errcode='22023';end if;
 if not exists(
  select 1 from auth.users u
  where u.id=p_user and lower(u.email)=lower(p_email)
    and coalesce(to_jsonb(u)->>'is_anonymous','false')='false'
    and (
      (p_email ~ '^grillad-[0-9a-f]{48}@accounts[.]grillad[.]invalid$' and u.raw_app_meta_data->>'grillad_internal'='true')
      or (p_email ~ '^grillad-naxa-[0-9a-f]{48}@accounts[.]grillad[.]invalid$' and u.raw_app_meta_data->>'grillad_federated'='true'
          and u.raw_app_meta_data->>'naxa_subject' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    )
 ) or not exists(
  select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and (s.tag is null or s.tag='famille:grillad')
 ) then raise exception 'GRILLAD_IDENTITY_UNVERIFIED' using errcode='42501';end if;
 h:=encode(sha256(convert_to('grillad-trial:'||lower(p_email),'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('grillad-central:'||p_user::text,0));
 perform pg_advisory_xact_lock(hashtextextended('grillad-trial:'||h,0));
 perform pg_advisory_xact_lock(hashtextextended('grillad-trial-contact:'||p_phone,0));
 select * into old from grillad_private.signup_trials where user_id=p_user;
 if found then return jsonb_build_object('org',old.org,'site',old.site,'trial_ends_at',old.ends_at);end if;
 if exists(select 1 from grillad_private.signup_trials where email_hash=h or contact_phone=p_phone) or exists(select 1 from grillad_private.central_trials where user_id=p_user or contact_hash=encode(sha256(convert_to('grillad-central-trial:'||p_phone,'UTF8')),'hex')) then raise exception 'GRILLAD_TRIAL_USED' using errcode='42501';end if;
 select id into a from famille_core.applications where code='grillad' and status in ('planned','active') for update;
 select id into pl from famille_core.plans where app_id=a and code='grillad_premium_month' and status='active';
 if pl is null then raise exception 'GRILLAD_PLAN' using errcode='22023';end if;
 if exists(select 1 from famille_core.memberships where user_id=p_user and app_id=a) or exists(select 1 from famille_core.client_app_access where user_id=p_user and app_id=a) or exists(select 1 from famille_private.account_app_access where user_id=p_user and app_code='grillad') then raise exception 'GRILLAD_EXISTING_ACCOUNT' using errcode='42501';end if;
 update famille_core.applications set status='active' where id=a and status='planned';
 insert into famille_core.organizations(legal_name,organization_type,status,created_by) values(btrim(p_org),'retail','active',p_user) returning id into o;
 insert into famille_core.organization_apps(organization_id,app_id,status,activated_at) values(o,a,'active',t);
 insert into famille_core.locations(organization_id,name) values(o,btrim(p_site)) returning id into s;
 insert into grillad_private.enabled_sites(org,site) values(o,s);
 insert into famille_core.memberships(user_id,organization_id,app_id,status,joined_at) values(p_user,o,a,'active',t) returning id into m;
 insert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code,granted_by) values(m,a,o,'owner',p_user);
 insert into famille_core.client_app_access(user_id,app_id,status,granted_by) values(p_user,a,'granted',p_user);
 insert into famille_private.account_app_access(user_id,app_code,account_kind,organization_id,role_code,granted_by) values(p_user,'grillad','professional',o,'owner',p_user);
 insert into famille_core.subscriptions(organization_id,app_id,plan_id,status,starts_at,ends_at) values(o,a,pl,'active',t,t+interval '72 hours') returning id into sub;
 insert into grillad_private.signup_trials values(p_user,h,o,s,sub,p_phone,p_terms,t,t+interval '72 hours');
 insert into grillad_private.personal_profiles(user_id,display_name,revision) values(p_user,btrim(p_name),1);
 return jsonb_build_object('org',o,'site',s,'trial_ends_at',t+interval '72 hours');
end $function$
;
-- Backfill only previously verified first-use activations, preserving their original timestamp.
select grillad_private.grant_central_trial(request_id,user_id,completed_at) from grillad_private.first_use_rotation where completed_at is not null order by completed_at;

notify pgrst,'reload schema';
commit;
