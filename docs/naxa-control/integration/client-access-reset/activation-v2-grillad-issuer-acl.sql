-- Qualification candidate: only the dedicated issuance runtime receives these privileges.
-- No password, LOGIN role or hosted migration in this file.
begin;
create role naxa_grillad_v2_issuer nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant usage on schema naxa_control_private to naxa_grillad_v2_issuer;
grant execute on function naxa_control_private.gr_v2_prepare_scoped(uuid,uuid,uuid,uuid,uuid,text,text),naxa_control_private.gr_v2_issue_scoped(uuid,uuid,uuid,uuid,uuid,text,text) to naxa_grillad_v2_issuer;
commit;
