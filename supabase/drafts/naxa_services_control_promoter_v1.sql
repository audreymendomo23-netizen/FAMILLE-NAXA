-- NAXA Services x My NAXA. Candidate to qualify in isolation.
-- The central server verifies the incoming JWT and calls these RPCs with its service role.
begin;

create schema if not exists ns_control_private;
revoke all on schema ns_control_private from public, anon, authenticated, service_role;
grant usage on schema ns_control_private to service_role;

create table if not exists ns_control_private.promoter_requests (
  id uuid primary key,
  actor uuid not null,
  reserved_session uuid not null,
  owner_name text not null,
  org_name text not null,
  login_id text not null unique,
  auth_alias text not null unique,
  created_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz,
  auth_user_id uuid unique,
  account_id uuid,
  org_id uuid,
  member_id uuid,
  site_id uuid,
  check (
    (completed_at is null and auth_user_id is null and account_id is null
      and org_id is null and member_id is null and site_id is null)
    or
    (completed_at is not null and auth_user_id is not null and account_id is not null
      and org_id is not null and member_id is not null and site_id is not null)
  )
);
alter table ns_control_private.promoter_requests enable row level security;
revoke all on table ns_control_private.promoter_requests from public, anon, authenticated, service_role;

create or replace function ns_control_private.promoter_operator_allowed(
  p_actor uuid, p_session uuid
) returns boolean
language sql stable
set search_path = pg_catalog
as $$
  select exists (
    select 1
    from naxa_control_private.operators as operator
    join auth.users as identity on identity.id = operator.user_id
    join auth.sessions as session on session.user_id = operator.user_id and session.id = p_session
    left join naxa_control_private.password_lifecycle as lifecycle on lifecycle.user_id = operator.user_id
    where operator.user_id = p_actor
      and operator.active
      and operator.role_code = 'administrator'
      and identity.email_confirmed_at is not null
      and identity.raw_app_meta_data->>'app_code' = 'naxa-control'
      and session.aal::text = 'aal2'
      and session.created_at is not null
      and (session.not_after is null or session.not_after > clock_timestamp())
      and (operator.sessions_valid_after is null or session.created_at > operator.sessions_valid_after)
      and (
        lifecycle.state = 'ready'
        or (lifecycle.user_id is null and identity.raw_app_meta_data->>'control_password_managed' is distinct from 'true')
      )
  )
$$;

create or replace function ns_control_private.promoter_receipt(
  p_request ns_control_private.promoter_requests, p_created boolean
) returns jsonb
language sql immutable
set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'status', 'onboarding_required', 'created', p_created,
    'login_id', p_request.login_id, 'account_id', p_request.account_id,
    'organization_id', p_request.org_id, 'member_id', p_request.member_id, 'site_id', p_request.site_id
  )
$$;

create or replace function ns_control_private.promoter_reserve(
  p_request uuid, p_actor uuid, p_session uuid, p_owner_name text, p_org_name text
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog
as $$
declare
  reservation ns_control_private.promoter_requests%rowtype;
  normalized_owner_name text := btrim(p_owner_name);
  normalized_org_name text := btrim(p_org_name);
  login_id text := 'NS-' || upper(substr(replace(p_request::text, '-', ''), 1, 12));
  alias text := 'ns-' || p_request::text || '@example.invalid';
begin
  if not ns_control_private.promoter_operator_allowed(p_actor, p_session) then
    raise exception 'NS_CONTROL_ACCESS_DENIED' using errcode = '42501';
  end if;
  if p_request is null or normalized_owner_name is null or normalized_org_name is null
    or char_length(normalized_owner_name) not between 1 and 120
    or char_length(normalized_org_name) not between 1 and 160
    or normalized_owner_name ~ '[[:cntrl:]]' or normalized_org_name ~ '[[:cntrl:]]'
  then
    raise exception 'NS_CONTROL_INVALID_REQUEST' using errcode = '22023';
  end if;

  -- A same-request collision is handled below. A cross-request collision is rejected.
  insert into ns_control_private.promoter_requests
    (id, actor, reserved_session, owner_name, org_name, login_id, auth_alias)
  values (p_request, p_actor, p_session, normalized_owner_name, normalized_org_name, login_id, alias)
  on conflict (id) do nothing
  returning * into reservation;

  if found then
    if exists (select 1 from public.ns_accounts a where a.login_id = reservation.login_id or a.auth_alias = reservation.auth_alias)
      or exists (select 1 from auth.users u where lower(u.email) = reservation.auth_alias) then
      raise exception 'NS_CONTROL_IDENTITY_COLLISION' using errcode = '23505';
    end if;
    return jsonb_build_object('status', 'reserved', 'created', true, 'auth_alias', reservation.auth_alias);
  end if;

  select * into strict reservation
  from ns_control_private.promoter_requests r where r.id = p_request
  for update;
  if reservation.actor <> p_actor or reservation.owner_name <> normalized_owner_name or reservation.org_name <> normalized_org_name then
    raise exception 'NS_CONTROL_REQUEST_MISMATCH' using errcode = '42501';
  end if;
  if reservation.completed_at is not null then
    return ns_control_private.promoter_receipt(reservation, false);
  end if;
  if reservation.reserved_session <> p_session or reservation.created_at < clock_timestamp() - interval '10 minutes' then
    return jsonb_build_object('status', 'reconciliation_required', 'created', false);
  end if;
  -- Only the initial caller is allowed to start Auth Admin creation.
  return jsonb_build_object('status', 'reserved', 'created', false);
end
$$;

create or replace function ns_control_private.promoter_finish(
  p_request uuid, p_actor uuid, p_session uuid, p_user uuid
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog
as $$
declare
  reservation ns_control_private.promoter_requests%rowtype;
  new_org_id uuid;
  new_account_id uuid;
  new_member_id uuid;
  new_site_id uuid;
begin
  if not ns_control_private.promoter_operator_allowed(p_actor, p_session) then
    raise exception 'NS_CONTROL_ACCESS_DENIED' using errcode = '42501';
  end if;
  select * into reservation
  from ns_control_private.promoter_requests r where r.id = p_request
  for update;
  if not found or reservation.actor <> p_actor or p_user is null then
    raise exception 'NS_CONTROL_REQUEST_MISMATCH' using errcode = '42501';
  end if;
  if reservation.completed_at is not null then
    if reservation.auth_user_id <> p_user then
      raise exception 'NS_CONTROL_IDENTITY_MISMATCH' using errcode = '42501';
    end if;
    return ns_control_private.promoter_receipt(reservation, false);
  end if;
  if reservation.reserved_session <> p_session or reservation.created_at < clock_timestamp() - interval '10 minutes' then
    raise exception 'NS_CONTROL_RECONCILIATION_REQUIRED' using errcode = '42501';
  end if;

  -- The server creates a new Auth identity. The immutable application marker
  -- and exact alias tie it to this request. Existing memberships are refused.
  perform 1 from auth.users u
  where u.id = p_user and lower(u.email) = reservation.auth_alias
    and u.email_confirmed_at is not null and u.created_at >= reservation.created_at
    and u.raw_app_meta_data->>'app_code' = 'naxa-services'
    and u.raw_app_meta_data->>'control_naxa_services_request' = reservation.id::text
  for update;
  if not found
    or exists (select 1 from naxa_control_private.operators o where o.user_id = p_user)
    or exists (select 1 from famille_core.memberships m where m.user_id = p_user)
    or exists (select 1 from famille_core.client_app_access a where a.user_id = p_user)
    or exists (select 1 from famille_private.account_app_access a where a.user_id = p_user)
    or exists (select 1 from public.ns_accounts a where a.auth_user_id = p_user
      or a.login_id = reservation.login_id or a.auth_alias = reservation.auth_alias)
  then
    raise exception 'NS_CONTROL_IDENTITY_MISMATCH' using errcode = '42501';
  end if;

  -- Native first-promoter bootstrap without its empty-project restriction.
  insert into public.ns_organizations (display_name, business_mode)
    values (reservation.org_name, 'solo') returning id into new_org_id;
  insert into public.ns_accounts (auth_user_id, login_id, auth_alias, password_change_required)
    values (p_user, reservation.login_id, reservation.auth_alias, true) returning id into new_account_id;
  insert into public.ns_members (org_id, account_id, display_name, role_code)
    values (new_org_id, new_account_id, reservation.owner_name, 'promoter') returning id into new_member_id;
  insert into public.ns_sites (org_id, code, name)
    values (new_org_id, 'SITE01', 'Site principal') returning id into new_site_id;
  insert into public.ns_member_scopes
    (org_id, member_id, scope_type, scope_id, can_read, can_operate, can_manage)
    values (new_org_id, new_member_id, 'organization', new_org_id, true, true, true);

  insert into public.ns_audit_events
    (org_id, site_id, actor_auth_user_id, action_code, object_type, object_id, reason, metadata_redacted)
    values (new_org_id, new_site_id, p_actor, 'organization.bootstrap', 'organization', new_org_id,
      'Création du premier promoteur depuis My NAXA',
      jsonb_build_object('app_code', 'naxa-services', 'source', 'naxa-control', 'request_id', p_request));
  insert into naxa_control_private.action_log (actor, action_code, target, reason)
    values (p_actor, 'client.naxa_services.promoter.provision', p_request, 'Creation of native promoter. Onboarding required.');

  update ns_control_private.promoter_requests
     set completed_at = clock_timestamp(), auth_user_id = p_user, account_id = new_account_id,
         org_id = new_org_id, member_id = new_member_id, site_id = new_site_id
   where id = p_request
   returning * into reservation;
  return ns_control_private.promoter_receipt(reservation, true);
end
$$;

create or replace function ns_control_private.promoter_status(
  p_request uuid, p_actor uuid, p_session uuid
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog
as $$
declare
  reservation ns_control_private.promoter_requests%rowtype;
begin
  if not ns_control_private.promoter_operator_allowed(p_actor, p_session) then
    raise exception 'NS_CONTROL_ACCESS_DENIED' using errcode = '42501';
  end if;
  select * into reservation from ns_control_private.promoter_requests r
  where r.id = p_request and r.actor = p_actor;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  if reservation.completed_at is not null then
    return ns_control_private.promoter_receipt(reservation, false);
  end if;
  if reservation.reserved_session <> p_session or reservation.created_at < clock_timestamp() - interval '10 minutes' then
    return jsonb_build_object('status', 'reconciliation_required');
  end if;
  return jsonb_build_object('status', 'reserved');
end
$$;

create or replace function public.ns_control_promoter_reserve(
  p_request uuid, p_actor uuid, p_session uuid, p_owner_name text, p_org_name text
) returns jsonb
language sql security invoker
set search_path = pg_catalog
as $$
  select ns_control_private.promoter_reserve(p_request, p_actor, p_session, p_owner_name, p_org_name)
$$;

create or replace function public.ns_control_promoter_finish(
  p_request uuid, p_actor uuid, p_session uuid, p_user uuid
) returns jsonb
language sql security invoker
set search_path = pg_catalog
as $$
  select ns_control_private.promoter_finish(p_request, p_actor, p_session, p_user)
$$;

create or replace function public.ns_control_promoter_status(
  p_request uuid, p_actor uuid, p_session uuid
) returns jsonb
language sql security invoker
set search_path = pg_catalog
as $$
  select ns_control_private.promoter_status(p_request, p_actor, p_session)
$$;

revoke all on function ns_control_private.promoter_operator_allowed(uuid, uuid),
  ns_control_private.promoter_receipt(ns_control_private.promoter_requests, boolean),
  ns_control_private.promoter_reserve(uuid, uuid, uuid, text, text),
  ns_control_private.promoter_finish(uuid, uuid, uuid, uuid),
  ns_control_private.promoter_status(uuid, uuid, uuid),
  public.ns_control_promoter_reserve(uuid, uuid, uuid, text, text),
  public.ns_control_promoter_finish(uuid, uuid, uuid, uuid),
  public.ns_control_promoter_status(uuid, uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  ns_control_private.promoter_reserve(uuid, uuid, uuid, text, text),
  ns_control_private.promoter_finish(uuid, uuid, uuid, uuid),
  ns_control_private.promoter_status(uuid, uuid, uuid),
  public.ns_control_promoter_reserve(uuid, uuid, uuid, text, text),
  public.ns_control_promoter_finish(uuid, uuid, uuid, uuid),
  public.ns_control_promoter_status(uuid, uuid, uuid)
  to service_role;

rollback;
