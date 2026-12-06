-- CANDIDATE ONLY: do not apply or enable until native login/rotation are qualified.
-- Fixed-purpose RPC for organization creation, not a generic SQL bridge.
-- No LOGIN grants, no direct table grants, no service_role membership in BOOTIK roles.
begin;
create schema bootik_control_private;
revoke all on schema bootik_control_private from public, anon, authenticated, service_role;
grant usage on schema bootik_control_private to bootik_provision_runtime, service_role;

-- Read-only check under a controlled existing central authorization boundary.
-- Lock the exact central reservation for the duration of native provision.
create function bootik_control_private.require_reserved_owner(
 p_event uuid,p_actor uuid,p_session uuid,p_user uuid
) returns boolean language plpgsql security definer
set search_path=pg_catalog as $$
begin
 if not naxa_control_private.native_client_admin(p_actor,p_session) then return false; end if;
 perform 1 from naxa_control_private.native_client_requests r
 where r.id=p_event and r.app_code='bootik' and r.actor=p_actor
 and r.auth_session=p_session and r.state='reserved' for update;
 if not found then return false; end if;
 return exists(select 1 from auth.users u where u.id=p_user
 and u.email_confirmed_at is not null and u.deleted_at is null and not u.is_anonymous
 and u.raw_app_meta_data->>'app_code'='bootik'
 and u.raw_app_meta_data->>'bootik_provision_request'=p_event::text
 and lower(u.email)='bk-'||replace(p_event::text,'-','')||'@example.invalid');
end $$;
revoke all on function bootik_control_private.require_reserved_owner(uuid,uuid,uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function bootik_control_private.require_reserved_owner(uuid,uuid,uuid,uuid) to bootik_provision_runtime;

-- Executes as the already restricted native provision role, not postgres.
-- That role remains NOLOGIN and has the native function's existing permissions.
create function bootik_control_private.create_owner(
 p_event uuid,p_actor uuid,p_session uuid,p_payload jsonb,p_salt text,p_hash text
) returns jsonb language plpgsql security definer
set search_path=pg_catalog as $$
declare u uuid; result jsonb;
begin
 if p_event is null or p_actor is null or p_session is null
 or jsonb_typeof(p_payload) is distinct from 'object'
 or p_payload->>'kind' is distinct from 'organization'
 or p_payload->>'identifier' is distinct from 'bk-'||replace(p_event::text,'-','')
 or coalesce(p_salt,'') !~ '^[0-9a-f]{32}$'
 or coalesce(p_hash,'') !~ '^[0-9a-f]{128}$'
 then raise exception 'BOOTIK_PROVISION_INVALID' using errcode='22023'; end if;
 u:=(p_payload->>'central_user_id')::uuid;
 if u is null or not bootik_control_private.require_reserved_owner(p_event,p_actor,p_session,u)
 then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501'; end if;
 result:=bootik.bk_family_provision(p_event,p_actor,p_payload,p_salt,p_hash);
 return result;
end $$;
revoke all on function bootik_control_private.create_owner(uuid,uuid,uuid,jsonb,text,text) from public, anon, authenticated, service_role;
-- ALTER OWNER requires the migration principal to have authority over the target role.
-- Temporary CREATE privilege is revoked in the same transaction.
grant create on schema bootik_control_private to bootik_provision_runtime;
grant execute on function bootik_control_private.create_owner(uuid,uuid,uuid,jsonb,text,text) to service_role;
alter function bootik_control_private.create_owner(uuid,uuid,uuid,jsonb,text,text) owner to bootik_provision_runtime;
revoke create on schema bootik_control_private from bootik_provision_runtime;

-- Only the public invoker wrapper is routable through PostgREST.
create function public.naxa_control_bootik_owner_create(
 p_event uuid,p_actor uuid,p_session uuid,p_payload jsonb,p_salt text,p_hash text
) returns jsonb language sql security invoker
set search_path=pg_catalog as $$
 select bootik_control_private.create_owner(p_event,p_actor,p_session,p_payload,p_salt,p_hash)
$$;
revoke all on function public.naxa_control_bootik_owner_create(uuid,uuid,uuid,jsonb,text,text) from public, anon, authenticated, service_role;
grant execute on function public.naxa_control_bootik_owner_create(uuid,uuid,uuid,jsonb,text,text) to service_role;
commit;
