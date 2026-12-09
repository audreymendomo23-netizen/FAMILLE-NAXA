-- Qualification only; do not apply to production without approved migration and runtime grants.
BEGIN;
CREATE SCHEMA duo_business_candidate;
REVOKE ALL ON SCHEMA duo_business_candidate FROM PUBLIC;
CREATE TABLE duo_business_candidate.records (
 app_id text NOT NULL CHECK(app_id IN ('naxa-hotel','campus237')), organization_id uuid NOT NULL, site_id uuid NOT NULL, kind text NOT NULL CHECK((app_id='naxa-hotel' AND kind IN ('stay','room','night')) OR (app_id='campus237' AND kind IN ('fee','transfer'))),
 id uuid NOT NULL, version bigint NOT NULL CHECK(version BETWEEN 0 AND 9007199254740991), body jsonb NOT NULL,
 PRIMARY KEY(app_id,organization_id,site_id,kind,id),
 CHECK(jsonb_typeof(body)='object' AND body ? 'id' AND body ? 'version' AND body->>'id'=id::text AND body->>'version'=version::text)
);
CREATE TABLE duo_business_candidate.intents (
 app_id text NOT NULL CHECK(app_id IN ('naxa-hotel','campus237')), organization_id uuid NOT NULL, site_id uuid NOT NULL, command_id uuid NOT NULL, body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'),
 PRIMARY KEY(app_id,organization_id,site_id,command_id)
);
CREATE TABLE duo_business_candidate.commits (
 app_id text NOT NULL CHECK(app_id IN ('naxa-hotel','campus237')), organization_id uuid NOT NULL, site_id uuid NOT NULL, command_id uuid NOT NULL, actor_id uuid NOT NULL, device_id uuid NOT NULL, operation text NOT NULL,
 body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'), committed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(app_id,organization_id,site_id,command_id),
 CHECK((app_id='naxa-hotel' AND operation IN ('reception','night.close')) OR (app_id='campus237' AND operation IN ('payment','transfer.repair')))
);
CREATE TABLE duo_business_candidate.effects (
 app_id text NOT NULL CHECK(app_id IN ('naxa-hotel','campus237')), organization_id uuid NOT NULL, site_id uuid NOT NULL, command_id uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('audit','receipt','notice','closure','transfer')),
 effect_id text NOT NULL, body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'),
 PRIMARY KEY(app_id,organization_id,site_id,command_id,kind,effect_id),
 FOREIGN KEY(app_id,organization_id,site_id,command_id) REFERENCES duo_business_candidate.commits(app_id,organization_id,site_id,command_id)
);
CREATE TABLE duo_business_candidate.payment_refs (
 app_id text NOT NULL CHECK(app_id IN ('naxa-hotel','campus237')), organization_id uuid NOT NULL, site_id uuid NOT NULL, command_id uuid NOT NULL, transaction_ref text NOT NULL CHECK(length(transaction_ref) BETWEEN 1 AND 256),
 PRIMARY KEY(app_id,transaction_ref), CHECK(app_id='campus237'),
 FOREIGN KEY(app_id,organization_id,site_id,command_id) REFERENCES duo_business_candidate.commits(app_id,organization_id,site_id,command_id)
);
ALTER TABLE duo_business_candidate.records ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_business_candidate.records FORCE ROW LEVEL SECURITY;
ALTER TABLE duo_business_candidate.intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_business_candidate.intents FORCE ROW LEVEL SECURITY;
ALTER TABLE duo_business_candidate.commits ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_business_candidate.commits FORCE ROW LEVEL SECURITY;
ALTER TABLE duo_business_candidate.effects ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_business_candidate.effects FORCE ROW LEVEL SECURITY;
ALTER TABLE duo_business_candidate.payment_refs ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_business_candidate.payment_refs FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA duo_business_candidate FROM PUBLIC;
-- No runtime role or positive policies in this draft. A separately approved server-only role is required.
COMMIT;
