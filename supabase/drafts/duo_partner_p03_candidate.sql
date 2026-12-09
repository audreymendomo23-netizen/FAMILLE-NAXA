-- Private candidate only; no production grants, no hosted migration.
CREATE SCHEMA IF NOT EXISTS duo_partner_candidate;
REVOKE ALL ON SCHEMA duo_partner_candidate FROM PUBLIC;
CREATE TABLE duo_partner_candidate.inbox(
 source_app text NOT NULL CHECK(source_app IN ('zipple','naxa-services')),
 target_app text NOT NULL CHECK(target_app='naxa-hotel'),
 organization_id uuid NOT NULL, site_id uuid NOT NULL,
 event_id text NOT NULL CHECK(length(event_id) BETWEEN 1 AND 128),
 digest text NOT NULL CHECK(digest ~ '^[0-9a-f]{64}$'),
 reference text NOT NULL CHECK(length(reference) BETWEEN 1 AND 512),
 kind text NOT NULL CHECK(kind IN ('folio_proposal','service_proposal')),
 body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(source_app,target_app,organization_id,site_id,event_id),
 UNIQUE(source_app,target_app,organization_id,site_id,kind,reference),
 CHECK((source_app='zipple' AND kind='folio_proposal') OR (source_app='naxa-services' AND kind='service_proposal'))
);
CREATE TABLE duo_partner_candidate.security_review(
 target_app text NOT NULL CHECK(target_app IN ('naxa-hotel','campus237')),
 organization_id uuid NOT NULL,site_id uuid NOT NULL,
 event_id text NOT NULL CHECK(length(event_id) BETWEEN 1 AND 128),
 body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(target_app,organization_id,site_id,event_id)
);
ALTER TABLE duo_partner_candidate.inbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_partner_candidate.inbox FORCE ROW LEVEL SECURITY;
ALTER TABLE duo_partner_candidate.security_review ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_partner_candidate.security_review FORCE ROW LEVEL SECURITY;
-- Policies only narrow scope for a separately trusted non-client server role.
CREATE POLICY inbox_scope ON duo_partner_candidate.inbox
 USING (source_app=current_setting('duo.partner.source',true) AND target_app=current_setting('duo.partner.target',true)
  AND organization_id::text=current_setting('duo.partner.org',true) AND site_id::text=current_setting('duo.partner.site',true))
 WITH CHECK (source_app=current_setting('duo.partner.source',true) AND target_app=current_setting('duo.partner.target',true)
  AND organization_id::text=current_setting('duo.partner.org',true) AND site_id::text=current_setting('duo.partner.site',true));
CREATE POLICY security_scope ON duo_partner_candidate.security_review
 USING (current_setting('duo.partner.source',true)='naxa-security' AND target_app=current_setting('duo.partner.target',true)
  AND organization_id::text=current_setting('duo.partner.org',true) AND site_id::text=current_setting('duo.partner.site',true))
 WITH CHECK (current_setting('duo.partner.source',true)='naxa-security' AND target_app=current_setting('duo.partner.target',true)
  AND organization_id::text=current_setting('duo.partner.org',true) AND site_id::text=current_setting('duo.partner.site',true));
REVOKE ALL ON ALL TABLES IN SCHEMA duo_partner_candidate FROM PUBLIC;
