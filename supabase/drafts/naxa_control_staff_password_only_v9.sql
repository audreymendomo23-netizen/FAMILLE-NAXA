-- Candidate only: no automatic grants and no hosted activation.
-- Reuse the per-user fresh password session pattern; preserve existing AAL2 and all other roles.
begin;
create table naxa_control_private.scoped_staff_password_grants(
 user_id uuid primary key references naxa_control_private.operators(user_id),
 granted_at timestamptz not null default clock_timestamp(),
 active boolean not null default true
);
alter table naxa_control_private.scoped_staff_password_grants enable row level security;
revoke all on naxa_control_private.scoped_staff_password_grants from public,anon,authenticated,service_role;
create function naxa_control_private.scoped_staff_password_session() returns boolean
language sql stable security definer set search_path=pg_catalog as $gate$
 select exists(
 select 1 from naxa_control_private.scoped_staff_password_grants g
 join naxa_control_private.operators o on o.user_id=g.user_id
 join auth.users u on u.id=o.user_id
 join auth.sessions s on s.user_id=u.id
 join naxa_control_private.password_lifecycle p on p.user_id=u.id
 join naxa_control_private.operator_territories t on t.user_id=u.id
 where g.user_id=auth.uid() and g.active and o.active and o.role_code in ('finance','support')
 and t.region_code='ALL' and t.territory is null
 and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
 and u.raw_app_meta_data->>'control_password_managed'='true' and p.state='ready'
 and auth.jwt()->>'aal'='aal1' and s.aal::text='aal1' and s.id::text=auth.jwt()->>'session_id'
 and naxa_control_private.session_allowed()
 and s.created_at>=greatest(g.granted_at,now()-interval '15 minutes')
 and (s.not_after is null or s.not_after>now())
 and exists(select 1 from auth.mfa_amr_claims m where m.session_id=s.id and m.authentication_method='password' and m.created_at>=now()-interval '15 minutes')
 and not exists(select 1 from auth.mfa_factors f where f.user_id=u.id and f.status='verified')
 and exists(select 1 from naxa_control_private.operator_app_scopes a join famille_core.applications b on b.id=a.app_id and b.status='active' where a.user_id=u.id and a.revoked_at is null)
 )
$gate$;
revoke all on function naxa_control_private.scoped_staff_password_session() from public,anon,authenticated,service_role;
create or replace function naxa_control_private.operator_role() returns text
language sql stable security definer set search_path=pg_catalog as $$
 select o.role_code from naxa_control_private.operators o
 join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed()
 and u.raw_app_meta_data->>'app_code'='naxa-control'
 and (
  (p.state='ready' and (auth.jwt()->>'aal'='aal2' or (auth.jwt()->>'aal'='aal1' and (o.role_code in ('commercial','technical','brand_ambassador') or naxa_control_private.scoped_staff_password_session()))))
  or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true' and auth.jwt()->>'aal'='aal2')
 )
$$;
create or replace function naxa_control_private.password_status() returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('state',case when p.state='temporary' and p.expires_at<=now() then 'expired' else coalesce(p.state,case when u.raw_app_meta_data->>'control_password_managed'='true' then 'blocked' else 'legacy' end) end,
 'mfa_required',(o.role_code not in ('commercial','technical','brand_ambassador') and not naxa_control_private.scoped_staff_password_session()) or p.user_id is null,
 'generation',p.generation)
 from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed() and u.raw_app_meta_data->>'app_code'='naxa-control'
$$;
commit;
