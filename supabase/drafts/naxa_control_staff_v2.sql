-- B1 additive qualification candidate; NOT applied to hosted environments.
-- Do not grant scopes or provision operators in production from this file.
begin;
alter table naxa_control_private.operators drop constraint operators_role_code_check;
alter table naxa_control_private.operators add constraint operators_role_code_check
 check(role_code in ('administrator','finance','support','commercial','technical','brand_ambassador'));
create table naxa_control_private.operator_app_scopes(
 user_id uuid not null references naxa_control_private.operators(user_id) on delete restrict,
 app_id uuid not null references famille_core.applications(id) on delete restrict,
 granted_at timestamptz not null default now(),
 revoked_at timestamptz,
 primary key(user_id,app_id),
 check(revoked_at is null or revoked_at>=granted_at)
);
alter table naxa_control_private.operator_app_scopes enable row level security;
revoke all on naxa_control_private.operator_app_scopes from public,anon,authenticated,service_role;
create or replace function naxa_control_private.dashboard(p_app uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); result jsonb;
begin
 if r is null then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if r in ('commercial','technical','brand_ambassador') then
  -- New roles see only active applications explicitly assigned to their identity.
  if p_app is not null and not exists(
   select 1 from naxa_control_private.operator_app_scopes s
   join famille_core.applications a on a.id=s.app_id and a.status='active'
   where s.user_id=auth.uid() and s.app_id=p_app and s.revoked_at is null
  ) then raise exception 'CONTROL_SCOPE_DENIED' using errcode='42501';end if;
  result:=jsonb_build_object('role',r,'applications',coalesce((
   select jsonb_agg(to_jsonb(x) order by x.display_name) from (
    select a.id,a.code,a.display_name,a.status from famille_core.applications a
    join naxa_control_private.operator_app_scopes s on s.app_id=a.id
    where s.user_id=auth.uid() and s.revoked_at is null and a.status='active'
   )x),'[]'::jsonb));
  if r='technical' then
   -- Administrative access states only, not measured usage or dormant accounts.
   result:=result||jsonb_build_object('access_counts',coalesce((
    select jsonb_agg(to_jsonb(x) order by x.app_id,x.status) from (
     select c.app_id,c.status,count(*) as account_count
     from famille_core.client_app_access c
     join naxa_control_private.operator_app_scopes s on s.app_id=c.app_id and s.user_id=auth.uid() and s.revoked_at is null
     join famille_core.applications a on a.id=c.app_id and a.status='active'
     where p_app is null or c.app_id=p_app
     group by c.app_id,c.status
    )x),'[]'::jsonb));
  end if;
  return result;
 end if;
 if p_app is not null and not exists(select 1 from famille_core.applications where id=p_app) then raise exception 'CONTROL_UNKNOWN_APP' using errcode='22023';end if;
 result:=jsonb_build_object('role',r,'applications',coalesce((select jsonb_agg(to_jsonb(x) order by x.display_name) from (select id,code,display_name,status from famille_core.applications)x),'[]'::jsonb));
 if r='administrator' then
 result:=result||jsonb_build_object('accounts',coalesce((select jsonb_agg(to_jsonb(x)) from (select c.user_id,c.app_id,c.status,c.granted_at from famille_core.client_app_access c where p_app is null or c.app_id=p_app order by (c.status='pending') desc,c.granted_at desc limit 200)x),'[]'::jsonb),'organizations',coalesce((select jsonb_agg(to_jsonb(x)) from (select distinct o.id,o.legal_name,o.status from famille_core.organizations o join famille_core.organization_apps a on a.organization_id=o.id where (p_app is null or a.app_id=p_app) and o.deleted_at is null order by o.legal_name limit 200)x),'[]'::jsonb));
 result:=result||jsonb_build_object('decisions',coalesce((select jsonb_agg(to_jsonb(x)) from (select user_id,app_id,decision,actor,reason,decided_at from naxa_control_private.account_decisions where p_app is null or app_id=p_app order by decided_at desc limit 200)x),'[]'::jsonb));
 elsif r='finance' then
 result:=result||jsonb_build_object('plans',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,app_id,name,amount_fcfa,billing_period,status from famille_core.plans where p_app is null or app_id=p_app order by name limit 200)x),'[]'::jsonb),'subscriptions',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,organization_id,app_id,plan_id,status,starts_at,ends_at from famille_core.subscriptions where p_app is null or app_id=p_app order by created_at desc limit 200)x),'[]'::jsonb),'payments',coalesce((select jsonb_agg(to_jsonb(x)) from (select i.id,s.app_id,i.expected_amount_fcfa,i.channel,i.status,i.created_at from famille_core.payment_intents i join famille_core.subscriptions s on s.id=i.subscription_id where p_app is null or s.app_id=p_app order by i.created_at desc limit 200)x),'[]'::jsonb));
 elsif r='support' then
 result:=result||jsonb_build_object('tickets',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,app_id,subject,description,status,created_at,updated_at from famille_core.support_tickets where deleted_at is null and (p_app is null or app_id=p_app) order by updated_at desc limit 200)x),'[]'::jsonb),'recoveries',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,app_code,channel,status,created_at from famille_private.recovery_requests where p_app is null or app_code=(select code from famille_core.applications where id=p_app) order by created_at desc limit 200)x),'[]'::jsonb));
 end if;return result;
end $$;
revoke all on function naxa_control_private.dashboard(uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.dashboard(uuid) to authenticated;
commit;
