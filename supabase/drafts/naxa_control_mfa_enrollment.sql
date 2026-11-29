begin;
create function naxa_control_private.mfa_enrollment_allowed() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from naxa_control_private.operators o
 join auth.sessions s on s.user_id=o.user_id
 where o.user_id=auth.uid() and o.active and auth.jwt()->>'aal'='aal1'
 and s.id::text=auth.jwt()->>'session_id')
$$;
revoke all on function naxa_control_private.mfa_enrollment_allowed() from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.mfa_enrollment_allowed() to authenticated;
create function public.naxa_control_mfa_enrollment_allowed() returns boolean
language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.mfa_enrollment_allowed()$$;
revoke all on function public.naxa_control_mfa_enrollment_allowed() from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_mfa_enrollment_allowed() to authenticated;
commit;
