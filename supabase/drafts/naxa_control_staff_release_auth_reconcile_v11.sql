-- Candidate overlay only; never apply directly to hosted without an exact baseline review.
-- Must follow V9 AND an existing qualified V8 staff_password_session helper.
-- Preserve established password-only behavior for non-Finance/Support roles.
-- Finance/Support must not fall through the broad historical V8 helper.
-- V10 grant mutations continue to require AAL2; this does not grant new admin powers.
begin;
do $gate$
begin
 if to_regprocedure('naxa_control_private.staff_password_session(uuid,uuid)') is null
 or to_regprocedure('naxa_control_private.scoped_staff_password_session()') is null
 then raise exception 'CONTROL_RELEASE_BASELINE_REQUIRED';end if;
end $gate$;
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
  or (auth.jwt()->>'aal'='aal1' and o.role_code not in ('finance','support') and naxa_control_private.staff_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36}$' then (auth.jwt()->>'session_id')::uuid else null end))
 )
$$;
create or replace function naxa_control_private.password_status() returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('state',case when p.state='temporary' and p.expires_at<=now() then 'expired' else coalesce(p.state,case when u.raw_app_meta_data->>'control_password_managed'='true' then 'blocked' else 'legacy' end) end,
 'mfa_required',case when (auth.jwt()->>'aal'='aal1' and o.role_code not in ('finance','support') and naxa_control_private.staff_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36}$' then (auth.jwt()->>'session_id')::uuid else null end)) then false else (o.role_code not in ('commercial','technical','brand_ambassador') and not naxa_control_private.scoped_staff_password_session()) or p.user_id is null end,
 'generation',p.generation)
 from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed() and u.raw_app_meta_data->>'app_code'='naxa-control'
$$;
commit;
