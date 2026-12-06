-- Disposable database only. Reuse exact hosted native admin and GrillaD identity contracts.
alter table famille_core.applications add unique(code);
create schema ns_control_private;
create table ns_control_private.promoter_requests(id uuid primary key,login_id text,auth_alias text,completed_at timestamptz,auth_user_id uuid,account_id uuid);
create table public.ns_accounts(id uuid primary key,auth_user_id uuid,login_id text unique,auth_alias text,status text);
