-- ZIPPLE owner staging candidate. Apply only in an isolated PostgreSQL recipe.
-- The caller is a trusted back end. It verifies the administrator and separately
-- creates and verifies the dedicated account through the official Auth Admin API.
begin;

create table public.zp_owner_staging_requests (
  id uuid primary key,
  operator_id uuid not null references auth.users(id),
  member_id uuid not null unique,
  org_id uuid not null unique,
  site_id uuid not null unique,
  request_digest bytea not null,
  staged_at timestamptz not null default clock_timestamp(),
  foreign key (member_id, org_id) references public.zp_members(id, org_id),
  foreign key (site_id, org_id) references public.zp_sites(id, org_id)
);

alter table public.zp_owner_staging_requests enable row level security;
revoke all on public.zp_owner_staging_requests from public, anon, authenticated, service_role;
grant select, insert on public.zp_owner_staging_requests to service_role;

create function public.zp_stage_owner(
  p_request_id uuid,
  p_operator_id uuid,
  p_auth_user_id uuid,
  p_organization_name text,
  p_site_name text
) returns jsonb
language plpgsql security invoker set search_path = pg_catalog, public
as $$
declare
  v_org_name text := btrim(p_organization_name);
  v_site_name text := btrim(p_site_name);
  v_login text := 'zp-' || replace(p_request_id::text, '-', '');
  v_alias text := v_login || '@example.invalid';
  v_request_digest bytea;
  v_org_id uuid;
  v_member_id uuid;
  v_site_id uuid;
  v_existing record;
begin
  if p_request_id is null or p_operator_id is null or p_auth_user_id is null
    or p_operator_id = p_auth_user_id
    or coalesce(length(v_org_name), 0) not between 2 and 160
    or coalesce(length(v_site_name), 0) not between 2 and 160 then
    raise exception 'ZIPPLE_OWNER_STAGE_INVALID' using errcode = '22023';
  end if;

  v_request_digest := sha256(convert_to(jsonb_build_array(
    p_operator_id, p_auth_user_id, v_org_name, v_site_name
  )::text, 'UTF8'));

  perform pg_advisory_xact_lock(hashtextextended('zipple-owner-stage:' || p_request_id::text, 0));

  select q.org_id, q.member_id, q.site_id, q.request_digest
  into v_existing
  from public.zp_owner_staging_requests q
  where q.id = p_request_id;

  if found then
    if v_existing.request_digest <> v_request_digest then
      raise exception 'ZIPPLE_OWNER_STAGE_CONFLICT' using errcode = '23505';
    end if;
    v_org_id := v_existing.org_id;
    v_member_id := v_existing.member_id;
    v_site_id := v_existing.site_id;
  else
    v_org_id := gen_random_uuid();
    v_member_id := gen_random_uuid();
    v_site_id := gen_random_uuid();
    insert into public.zp_organizations(id, name, active)
      values (v_org_id, v_org_name, false);
    insert into public.zp_members(id, org_id, auth_user_id, login_id, auth_alias, role_code, active)
      values (v_member_id, v_org_id, p_auth_user_id, v_login, v_alias, 'promoteur', false);
    insert into public.zp_sites(id, org_id, name, active)
      values (v_site_id, v_org_id, v_site_name, false);
    insert into public.zp_site_scopes(member_id, org_id, site_id)
      values (v_member_id, v_org_id, v_site_id);
    insert into public.zp_owner_staging_requests(id, operator_id, member_id, org_id, site_id, request_digest)
      values (p_request_id, p_operator_id, v_member_id, v_org_id, v_site_id, v_request_digest);
  end if;

  return jsonb_build_object('state', 'staged', 'request_id', p_request_id,
    'login_id', v_login, 'organization_id', v_org_id, 'member_id', v_member_id, 'site_id', v_site_id);
end;
$$;

revoke all on function public.zp_stage_owner(uuid, uuid, uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.zp_stage_owner(uuid, uuid, uuid, text, text) to service_role;

commit;
