-- Test-only database. No real Auth credentials or production records.
create schema auth;
create schema naxa_control_private;
create schema grillad_private;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_app_meta_data jsonb);
create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id),created_at timestamptz,not_after timestamptz,tag text);
create table naxa_control_private.client_provision_requests(id uuid primary key,target_user uuid,phone text,state text);
grant usage on schema grillad_private to service_role;
