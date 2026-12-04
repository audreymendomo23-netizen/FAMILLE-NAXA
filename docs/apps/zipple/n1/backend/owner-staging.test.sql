\set ON_ERROR_STOP on
begin;

insert into auth.users(id) values
  ('10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002'),
  ('10000000-0000-4000-8000-000000000003');

do $$
begin
  if has_function_privilege('anon', 'public.zp_stage_owner(uuid,uuid,uuid,text,text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.zp_stage_owner(uuid,uuid,uuid,text,text)', 'EXECUTE')
    or has_table_privilege('authenticated', 'public.zp_owner_staging_requests', 'SELECT')
    or has_table_privilege('service_role', 'public.zp_owner_staging_requests', 'UPDATE,DELETE') then
    raise exception 'ACL_CLIENT_UNEXPECTED';
  end if;
end;
$$;

set local role service_role;

do $$
declare
  v_request uuid := '20000000-0000-4000-8000-000000000001';
  v_other_request uuid := '20000000-0000-4000-8000-000000000002';
  v_operator uuid := '10000000-0000-4000-8000-000000000001';
  v_auth_user uuid := '10000000-0000-4000-8000-000000000002';
  v_other_user uuid := '10000000-0000-4000-8000-000000000003';
  first_result jsonb;
  second_result jsonb;
begin
  first_result := public.zp_stage_owner(v_request, v_operator, v_auth_user, ' Organisation de recette ', 'Site de recette');
  second_result := public.zp_stage_owner(v_request, v_operator, v_auth_user, 'Organisation de recette', 'Site de recette');
  if first_result is distinct from second_result
    or first_result->>'state' is distinct from 'staged'
    or first_result ? 'password'
    or first_result ? 'auth_alias' then
    raise exception 'CONTRACT_OR_RETRY_INVALID';
  end if;
  if (select count(*) from public.zp_owner_staging_requests) <> 1 then
    raise exception 'RETRY_DUPLICATES';
  end if;
  if not exists(
    select 1
    from public.zp_members m
    join public.zp_organizations o on o.id = m.org_id
    join public.zp_site_scopes sc on sc.member_id = m.id and sc.org_id = m.org_id
    join public.zp_sites s on s.id = sc.site_id and s.org_id = sc.org_id
    where m.id = (first_result->>'member_id')::uuid and m.auth_user_id = v_auth_user
      and m.role_code = 'promoteur' and not m.active and not o.active and not s.active
  ) then
    raise exception 'NATIVE_SCOPE_NOT_STAGED';
  end if;
  if public.zp_identity((first_result->>'member_id')::uuid) is not null then
    raise exception 'STAGED_OWNER_HAS_ACCESS';
  end if;
  update public.zp_organizations set name = 'Nom édité' where id = (first_result->>'organization_id')::uuid;
  if public.zp_stage_owner(v_request, v_operator, v_auth_user, 'Organisation de recette', 'Site de recette')
    is distinct from first_result then
    raise exception 'REQUEST_REPLAY_DEPENDS_ON_MUTABLE_NAME';
  end if;

  begin
    perform public.zp_stage_owner(v_request, v_operator, v_other_user, 'Organisation de recette', 'Site de recette');
    raise exception 'CHANGED_AUTH_ID_ACCEPTED';
  exception when unique_violation then
    if sqlerrm <> 'ZIPPLE_OWNER_STAGE_CONFLICT' then raise; end if;
  end;
  begin
    perform public.zp_stage_owner(v_other_request, v_operator, v_auth_user, 'Autre organisation', 'Autre site');
    raise exception 'MOVED_EXISTING_IDENTITY';
  exception when unique_violation then null;
  end;
  begin
    perform public.zp_stage_owner(v_other_request, v_operator, v_operator, 'Autre organisation', 'Autre site');
    raise exception 'SELF_STAGE_ACCEPTED';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.zp_stage_owner(v_other_request, '30000000-0000-4000-8000-000000000001', v_other_user, 'Autre organisation', 'Autre site');
    raise exception 'ABSENT_OPERATOR_ACCEPTED';
  exception when foreign_key_violation then null;
  end;
  begin
    perform public.zp_stage_owner(v_other_request, v_operator, '30000000-0000-4000-8000-000000000001', 'Autre organisation', 'Autre site');
    raise exception 'ABSENT_AUTH_ID_ACCEPTED';
  exception when foreign_key_violation then null;
  end;
  if (select count(*) from public.zp_organizations) <> 1
    or (select count(*) from public.zp_sites) <> 1
    or (select count(*) from public.zp_members) <> 1 then
    raise exception 'PARTIAL_NATIVE_WRITES';
  end if;
end;
$$;

select 'ZIPPLE_OWNER_STAGING_PASS: role, scope, replay, conflicts, FK, rollback and no access' as evidence;
rollback;
