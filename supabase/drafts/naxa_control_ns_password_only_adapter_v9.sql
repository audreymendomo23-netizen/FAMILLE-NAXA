-- My NAXA / NAXA SERVICES adapter only. Keep native role, ownership, session and rotation constraints.
begin;
CREATE OR REPLACE FUNCTION ns_control_private.promoter_operator_allowed(p_actor uuid, p_session uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
  select exists (
    select 1
    from naxa_control_private.operators as operator
    join auth.users as identity on identity.id = operator.user_id
    join auth.sessions as session on session.user_id = operator.user_id and session.id = p_session
    left join naxa_control_private.password_lifecycle as lifecycle on lifecycle.user_id = operator.user_id
    where operator.user_id = p_actor
      and operator.active
      and operator.role_code = 'administrator'
      and identity.email_confirmed_at is not null
      and identity.raw_app_meta_data->>'app_code' = 'naxa-control'
      and (session.aal::text = 'aal2' or naxa_control_private.staff_password_session(p_actor, p_session))
      and session.created_at is not null
      and (session.not_after is null or session.not_after > clock_timestamp())
      and (operator.sessions_valid_after is null or session.created_at > operator.sessions_valid_after)
      and (
        lifecycle.state = 'ready'
        or (lifecycle.user_id is null and identity.raw_app_meta_data->>'control_password_managed' is distinct from 'true')
      )
  )
$function$;
revoke all on function ns_control_private.promoter_operator_allowed(uuid,uuid) from public,anon,authenticated,service_role;
commit;
