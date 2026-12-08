-- Isolated schema extension matching inspected NS native columns; never deploy.
alter table ns_control_private.promoter_requests add column actor uuid,add column org_id uuid,add column member_id uuid;
alter table public.ns_accounts add column password_change_required boolean,add column last_login_at timestamptz;
create table public.ns_organizations(id uuid primary key,status text);
create table public.ns_members(id uuid primary key,org_id uuid,account_id uuid,role_code text,status text);
-- Reuse the fixture's existing administrator/session gate. Real NS has its own native gate.
create function ns_control_private.promoter_operator_allowed(uuid,uuid) returns boolean language sql stable as $$select naxa_control_private.native_client_admin($1,$2)$$;
