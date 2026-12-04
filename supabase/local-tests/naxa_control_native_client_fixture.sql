-- Minimal isolated shape of hosted GoTrue and Control tables used by this draft.
-- Run in the dedicated native-client test database.
do $$begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin;end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin;end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin;end if;
end$$;
create schema auth;
create schema naxa_control_private;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,raw_app_meta_data jsonb,is_anonymous boolean);
create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id),aal text,created_at timestamptz,not_after timestamptz);
create table naxa_control_private.operators(user_id uuid references auth.users(id),role_code text,active boolean,sessions_valid_after timestamptz);
create table naxa_control_private.password_lifecycle(user_id uuid,state text);
create table naxa_control_private.action_log(actor uuid,action_code text,target uuid,reason text);
