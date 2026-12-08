-- Candidate only: restricted activation worker, distinct from staff issuance.
begin;
create role naxa_grillad_v2_activator nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
create function naxa_control_private.gr_v2_take_source(p_digest text) returns boolean
language sql security definer set search_path=pg_catalog as $$
 select naxa_control_private.activation_v2_take_source('grillad',p_digest)
$$;
revoke all on function naxa_control_private.gr_v2_take_source(text) from public,anon,authenticated,service_role;
grant usage on schema naxa_control_private to naxa_grillad_v2_activator;
grant execute on function naxa_control_private.gr_v2_take_source(text),naxa_control_private.activation_v2_exchange(text,text,text),naxa_control_private.activation_v2_reserve(text,text),naxa_control_private.gr_v2_rotation_context(uuid,uuid,uuid),naxa_control_private.gr_v2_finish_verified(uuid),naxa_control_private.activation_v2_review(uuid) to naxa_grillad_v2_activator;
commit;
