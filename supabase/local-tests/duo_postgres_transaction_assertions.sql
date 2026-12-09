\set ON_ERROR_STOP on
-- Only on an isolated, disposable CI PostgreSQL cluster after the alternative DUO draft.
-- No production role, data, endpoint, or connection settings.
BEGIN;
INSERT INTO duo_command_candidate.aggregate_versions(app_id,organization_id,site_id,aggregate_id,body,version)
VALUES ('naxa-hotel','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','{"fixture":true,"version":1}',1);
DO $$
DECLARE a integer;
BEGIN
 IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='duo_command_candidate' AND c.relkind='r' AND NOT(c.relrowsecurity AND c.relforcerowsecurity)) THEN RAISE EXCEPTION 'RLS required'; END IF;
 IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='duo_command_candidate' AND c.relkind='r')<>4 THEN RAISE EXCEPTION 'candidate table count'; END IF;
 -- Nested subtransaction deliberately aborts after aggregate update and command append.
 BEGIN
 UPDATE duo_command_candidate.aggregate_versions SET version=2 WHERE app_id='naxa-hotel' AND organization_id='00000000-0000-4000-8000-000000000001' AND site_id='00000000-0000-4000-8000-000000000002' AND aggregate_id='00000000-0000-4000-8000-000000000003' AND version=1;
 GET DIAGNOSTICS a=ROW_COUNT; IF a<>1 THEN RAISE EXCEPTION 'CAS expected'; END IF;
 INSERT INTO duo_command_candidate.committed_commands(app_id,organization_id,site_id,command_id,aggregate_id,actor_id,device_id,action,expected_version,committed_version)
 VALUES ('naxa-hotel','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000006','room.transition',1,2);
 RAISE EXCEPTION USING ERRCODE='P0101',MESSAGE='synthetic rollback';
 EXCEPTION WHEN SQLSTATE 'P0101' THEN NULL;
 END;
 IF (SELECT version FROM duo_command_candidate.aggregate_versions WHERE app_id='naxa-hotel')<>1 OR EXISTS(SELECT 1 FROM duo_command_candidate.committed_commands) THEN RAISE EXCEPTION 'rollback failed'; END IF;
 -- Successful write, exact scope and version.
 UPDATE duo_command_candidate.aggregate_versions SET version=2,body='{"fixture":true,"version":2}' WHERE app_id='naxa-hotel' AND organization_id='00000000-0000-4000-8000-000000000001' AND site_id='00000000-0000-4000-8000-000000000002' AND aggregate_id='00000000-0000-4000-8000-000000000003' AND version=1;
 GET DIAGNOSTICS a=ROW_COUNT; IF a<>1 THEN RAISE EXCEPTION 'CAS expected'; END IF;
 INSERT INTO duo_command_candidate.committed_commands(app_id,organization_id,site_id,command_id,aggregate_id,actor_id,device_id,action,expected_version,committed_version)
 VALUES ('naxa-hotel','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000006','room.transition',1,2);
 INSERT INTO duo_command_candidate.command_audit(app_id,organization_id,site_id,command_id,committed_version)
 SELECT app_id,organization_id,site_id,command_id,committed_version FROM duo_command_candidate.committed_commands;
 IF (SELECT count(*) FROM duo_command_candidate.command_audit)<>1 THEN RAISE EXCEPTION 'audit missing'; END IF;
 UPDATE duo_command_candidate.aggregate_versions SET version=2 WHERE app_id='naxa-hotel' AND organization_id='00000000-0000-4000-8000-000000000001' AND site_id='00000000-0000-4000-8000-000000000002' AND aggregate_id='00000000-0000-4000-8000-000000000003' AND version=1;
 GET DIAGNOSTICS a=ROW_COUNT; IF a<>0 THEN RAISE EXCEPTION 'stale CAS allowed'; END IF;
 BEGIN
 INSERT INTO duo_command_candidate.committed_commands SELECT * FROM duo_command_candidate.committed_commands;
 RAISE EXCEPTION 'duplicate allowed';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;
 BEGIN
 INSERT INTO duo_command_candidate.command_audit(app_id,organization_id,site_id,command_id,committed_version)
 VALUES ('campus237','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004',2);
 RAISE EXCEPTION 'foreign audit allowed';
 EXCEPTION WHEN foreign_key_violation THEN NULL;
 END;
END $$;
CREATE ROLE duo_ci_untrusted NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA duo_command_candidate TO duo_ci_untrusted;
GRANT SELECT,INSERT,UPDATE ON ALL TABLES IN SCHEMA duo_command_candidate TO duo_ci_untrusted;
SET LOCAL ROLE duo_ci_untrusted;
DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM duo_command_candidate.aggregate_versions) OR EXISTS(SELECT 1 FROM duo_command_candidate.committed_commands) OR EXISTS(SELECT 1 FROM duo_command_candidate.command_audit) THEN RAISE EXCEPTION 'default deny failed'; END IF;
 BEGIN
 INSERT INTO duo_command_candidate.aggregate_versions(app_id,organization_id,site_id,aggregate_id,body,version)
 VALUES ('campus237','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','{}',1);
 RAISE EXCEPTION 'RLS insert allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'DUO SQL qualification: rollback, CAS, uniqueness, FK and default deny passed' AS result;
