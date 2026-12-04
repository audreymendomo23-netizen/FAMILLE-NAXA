-- Complement to naxa_services_postgres_bootstrap.sql for the disposable contract test only.
alter table auth.users add column email text unique, add column email_confirmed_at timestamptz,
  add column raw_app_meta_data jsonb not null default '{}', add column created_at timestamptz not null default clock_timestamp();
alter table auth.sessions add column aal text;
create schema naxa_control_private;
create table naxa_control_private.operators (user_id uuid primary key references auth.users, role_code text not null, active boolean not null default true, sessions_valid_after timestamptz);
create table naxa_control_private.password_lifecycle (user_id uuid primary key references auth.users, state text not null);
create table naxa_control_private.action_log (id bigint generated always as identity primary key, actor uuid not null references auth.users, action_code text not null, target uuid not null, reason text not null);
create schema famille_core;
create table famille_core.memberships (user_id uuid not null);
create table famille_core.client_app_access (user_id uuid not null);
create schema famille_private;
create table famille_private.account_app_access (user_id uuid not null);
