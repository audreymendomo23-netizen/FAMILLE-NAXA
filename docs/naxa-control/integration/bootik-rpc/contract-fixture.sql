-- Isolated contract fixture only, NOT a copy of BOOTIK production schema.
-- Never run against Supabase production.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create role bootik_provision_runtime nologin;
create schema auth;
create schema naxa_control_private;
create schema bootik;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,is_anonymous boolean,raw_app_meta_data jsonb);
create table naxa_control_private.native_client_requests(id uuid primary key,app_code text,actor uuid,auth_session uuid,state text);
create function naxa_control_private.native_client_admin(uuid,uuid) returns boolean language sql as $$
 select $1='00000000-0000-4000-8000-000000000002'::uuid and $2='00000000-0000-4000-8000-000000000007'::uuid
$$;
create table bootik.fixture_events(id uuid primary key,actor uuid,payload jsonb);
revoke all on schema bootik from public;
grant usage on schema bootik to bootik_provision_runtime;
grant select,insert on bootik.fixture_events to bootik_provision_runtime;
create function bootik.bk_family_provision(p_event uuid,p_actor uuid,p_payload jsonb,p_salt text,p_hash text) returns jsonb language plpgsql security invoker as $$
declare fresh boolean;
begin
 if current_user<>'bootik_provision_runtime' then raise exception 'WRONG_ROLE';end if;
 insert into bootik.fixture_events values(p_event,p_actor,p_payload) on conflict do nothing;
 fresh:=found;
 return jsonb_build_object('state','provisioned','fresh',fresh,'member_id',p_payload->>'central_user_id','organization_id',p_payload->>'organization_id','site_id',p_payload->>'site_id','identifier',p_payload->>'identifier');
end $$;
revoke all on function bootik.bk_family_provision(uuid,uuid,jsonb,text,text) from public;
grant execute on function bootik.bk_family_provision(uuid,uuid,jsonb,text,text) to bootik_provision_runtime;
insert into auth.users values('00000000-0000-4000-8000-000000000003','bk-00000000000040008000000000000001@example.invalid',now(),null,false,'{"app_code":"bootik","bootik_provision_request":"00000000-0000-4000-8000-000000000001"}');
insert into naxa_control_private.native_client_requests values('00000000-0000-4000-8000-000000000001','bootik','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000007','reserved');
