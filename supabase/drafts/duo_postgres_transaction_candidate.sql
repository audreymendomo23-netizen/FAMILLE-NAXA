-- EPHEMERAL qualification only. Not a production migration. No client grants.
BEGIN;
CREATE SCHEMA duo_command_candidate;
REVOKE ALL ON SCHEMA duo_command_candidate FROM PUBLIC;
CREATE TABLE duo_command_candidate.aggregate_versions (
 app_id text NOT NULL CHECK (app_id IN ('campus237','naxa-hotel')),
 organization_id uuid NOT NULL, site_id uuid NOT NULL, aggregate_id uuid NOT NULL,
 body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'),
 version bigint NOT NULL CHECK(version BETWEEN 0 AND 9007199254740991),
 PRIMARY KEY(app_id,organization_id,site_id,aggregate_id)
);
CREATE TABLE duo_command_candidate.committed_commands (
 app_id text NOT NULL, organization_id uuid NOT NULL, site_id uuid NOT NULL,
 command_id uuid NOT NULL, aggregate_id uuid NOT NULL, actor_id uuid NOT NULL, device_id uuid NOT NULL,
 action text NOT NULL, expected_version bigint NOT NULL CHECK(expected_version BETWEEN 0 AND 9007199254740990),
 committed_version bigint NOT NULL CHECK(committed_version=expected_version+1),
 committed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(app_id,organization_id,site_id,command_id),
 UNIQUE(app_id,organization_id,site_id,aggregate_id,committed_version),
 FOREIGN KEY(app_id,organization_id,site_id,aggregate_id)
 REFERENCES duo_command_candidate.aggregate_versions(app_id,organization_id,site_id,aggregate_id),
 CHECK((app_id='naxa-hotel' AND action IN ('linen.transfer','room.transition')) OR
       (app_id='campus237' AND action IN ('teacher.transition','library.return')))
);
ALTER TABLE duo_command_candidate.aggregate_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_command_candidate.aggregate_versions FORCE ROW LEVEL SECURITY;
ALTER TABLE duo_command_candidate.committed_commands ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_command_candidate.committed_commands FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA duo_command_candidate FROM PUBLIC;
-- No policies/permissions intentionally: fail closed until real session binding, tenant grants,
-- and transactional domain mutations are verified. No payload or student/guest details stored.


-- Alternative full draft, not cumulative with duo_command_registry_candidate.sql.
CREATE TABLE duo_command_candidate.verified_intents (
 app_id text NOT NULL CHECK(app_id IN ('naxa-hotel','campus237')), organization_id uuid NOT NULL, site_id uuid NOT NULL,
 command_id uuid NOT NULL, body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'),
 PRIMARY KEY(app_id,organization_id,site_id,command_id)
);
CREATE TABLE duo_command_candidate.command_audit (
 app_id text NOT NULL, organization_id uuid NOT NULL, site_id uuid NOT NULL, command_id uuid NOT NULL,
 committed_version bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(app_id,organization_id,site_id,command_id),
 FOREIGN KEY(app_id,organization_id,site_id,command_id) REFERENCES duo_command_candidate.committed_commands(app_id,organization_id,site_id,command_id)
);
ALTER TABLE duo_command_candidate.verified_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_command_candidate.verified_intents FORCE ROW LEVEL SECURITY;
ALTER TABLE duo_command_candidate.command_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_command_candidate.command_audit FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA duo_command_candidate FROM PUBLIC;
-- No policies or grants: deny by default, including the proposed runtime role.
-- Role provisioning, RLS policies and read grants on Identity V2 are separate reviewed gates.
-- No direct client access; no real student/guest data in qualification.
COMMIT;
