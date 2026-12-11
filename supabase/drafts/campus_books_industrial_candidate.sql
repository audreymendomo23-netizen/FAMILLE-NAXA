-- Candidate only; apply to disposable PostgreSQL first. Never expose these tables to browser roles.
BEGIN;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='campus_books_runtime') THEN CREATE ROLE campus_books_runtime NOLOGIN NOBYPASSRLS; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='campus_books_source') THEN CREATE ROLE campus_books_source NOLOGIN NOBYPASSRLS; END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS campus_books_candidate;
REVOKE ALL ON SCHEMA campus_books_candidate FROM PUBLIC;
GRANT USAGE ON SCHEMA campus_books_candidate TO campus_books_runtime,campus_books_source;
CREATE TABLE campus_books_candidate.schools(
 school_id uuid PRIMARY KEY, organization_id uuid NOT NULL, network_id uuid, network_enabled boolean NOT NULL DEFAULT false, peers uuid[] NOT NULL DEFAULT '{}', 
 CHECK(cardinality(peers)<=50 AND (NOT network_enabled OR network_id IS NOT NULL))
);
CREATE TABLE campus_books_candidate.parent_grants(
 school_id uuid REFERENCES campus_books_candidate.schools, actor_id uuid NOT NULL, child_ref uuid NOT NULL, active boolean NOT NULL DEFAULT false, adult_verified boolean NOT NULL DEFAULT false, expires_at timestamptz NOT NULL, PRIMARY KEY(school_id,actor_id)
);
CREATE TABLE campus_books_candidate.years(
 school_id uuid REFERENCES campus_books_candidate.schools, year_id uuid NOT NULL,label text NOT NULL CHECK(length(label) BETWEEN 1 AND 80),approved boolean NOT NULL DEFAULT false, PRIMARY KEY(school_id,year_id)
);
CREATE TABLE campus_books_candidate.catalogue(
 school_id uuid NOT NULL,year_id uuid NOT NULL,id uuid NOT NULL,title text NOT NULL CHECK(length(title) BETWEEN 1 AND 200),grade text NOT NULL,subject text NOT NULL,edition text NOT NULL,isbn text,exchange_key uuid,equivalence_approved boolean NOT NULL DEFAULT false,approved boolean NOT NULL DEFAULT false,
 author text CHECK(author IS NULL OR length(author) BETWEEN 1 AND 160),publisher text CHECK(publisher IS NULL OR length(publisher) BETWEEN 1 AND 160),
 PRIMARY KEY(school_id,year_id,id),FOREIGN KEY(school_id,year_id) REFERENCES campus_books_candidate.years, CHECK(NOT equivalence_approved OR exchange_key IS NOT NULL)
);
CREATE TABLE campus_books_candidate.ledger(
 school_id uuid REFERENCES campus_books_candidate.schools,kind text NOT NULL CHECK(kind IN ('offers','exchanges','events','notices','watches','messages','reports','photos')),record_id text NOT NULL CHECK(length(record_id) BETWEEN 1 AND 240),recipient text NOT NULL DEFAULT '',digest text NOT NULL DEFAULT '',body text NOT NULL CHECK(jsonb_typeof(body::jsonb)='object' AND octet_length(body)<=65536),
 PRIMARY KEY(school_id,kind,record_id,recipient),
 CHECK((kind='notices')=(recipient<>'')),CHECK((kind='events')=(digest<>'')),CHECK(kind='notices' OR (body::jsonb->>'id'=record_id OR kind='events'))
);
CREATE FUNCTION campus_books_candidate.in_scope(s uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$ SELECT s::text=ANY(string_to_array(current_setting('campus.books.schools',true),',')) $$;
REVOKE ALL ON FUNCTION campus_books_candidate.in_scope(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION campus_books_candidate.in_scope(uuid) TO campus_books_runtime;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['schools','parent_grants','years','catalogue','ledger'] LOOP
  EXECUTE format('ALTER TABLE campus_books_candidate.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE campus_books_candidate.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY runtime_read ON campus_books_candidate.%I FOR SELECT TO campus_books_runtime USING (campus_books_candidate.in_scope(school_id))',t);
  IF t<>'ledger' THEN
   EXECUTE format('CREATE POLICY source_admin ON campus_books_candidate.%I TO campus_books_source USING (true) WITH CHECK (true)',t);
   EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON campus_books_candidate.%I TO campus_books_source',t);
  END IF;
  EXECUTE format('GRANT SELECT ON campus_books_candidate.%I TO campus_books_runtime',t);
 END LOOP;
END $$;
-- Runtime cannot alter source data; source provisioning is separately authorized.
CREATE POLICY runtime_insert ON campus_books_candidate.ledger FOR INSERT TO campus_books_runtime WITH CHECK(campus_books_candidate.in_scope(school_id));
CREATE POLICY runtime_update ON campus_books_candidate.ledger FOR UPDATE TO campus_books_runtime USING(campus_books_candidate.in_scope(school_id)) WITH CHECK(campus_books_candidate.in_scope(school_id));
CREATE POLICY runtime_delete ON campus_books_candidate.ledger FOR DELETE TO campus_books_runtime USING(campus_books_candidate.in_scope(school_id));
GRANT INSERT,UPDATE,DELETE ON campus_books_candidate.ledger TO campus_books_runtime;
REVOKE ALL ON ALL TABLES IN SCHEMA campus_books_candidate FROM PUBLIC;

-- Outbox dispatch metadata separate from immutable notification body.
CREATE TABLE campus_books_candidate.delivery_attempts(
 school_id uuid REFERENCES campus_books_candidate.schools,
 event_id text NOT NULL CHECK(length(event_id) BETWEEN 1 AND 240),
 recipient uuid NOT NULL,
 state text NOT NULL CHECK(state IN ('sending','pending','delivered','revoked','review_required')),
 attempts integer NOT NULL CHECK(attempts BETWEEN 1 AND 5),
 lease_token uuid NOT NULL, lease_until timestamptz NOT NULL, receipt_ref text,
 PRIMARY KEY(school_id,event_id,recipient),
 CHECK((state='delivered')=(receipt_ref IS NOT NULL))
);
ALTER TABLE campus_books_candidate.delivery_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE campus_books_candidate.delivery_attempts FORCE ROW LEVEL SECURITY;
CREATE POLICY runtime_dispatch ON campus_books_candidate.delivery_attempts TO campus_books_runtime USING(campus_books_candidate.in_scope(school_id)) WITH CHECK(campus_books_candidate.in_scope(school_id));
GRANT SELECT,INSERT,UPDATE ON campus_books_candidate.delivery_attempts TO campus_books_runtime;
REVOKE ALL ON campus_books_candidate.delivery_attempts FROM PUBLIC;
CREATE TABLE campus_books_candidate.source_revisions(
 school_id uuid PRIMARY KEY REFERENCES campus_books_candidate.schools,
 revision bigint NOT NULL CHECK(revision>=0),source_ref uuid NOT NULL,
 digest text NOT NULL CHECK(length(digest)=64),updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE campus_books_candidate.source_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE campus_books_candidate.source_revisions FORCE ROW LEVEL SECURITY;
CREATE POLICY source_revision_admin ON campus_books_candidate.source_revisions TO campus_books_source USING(true) WITH CHECK(true);
GRANT SELECT,INSERT,UPDATE ON campus_books_candidate.source_revisions TO campus_books_source;
REVOKE ALL ON campus_books_candidate.source_revisions FROM PUBLIC;
-- Private binary payloads are read individually after domain authorization.
CREATE TABLE campus_books_candidate.photo_bytes(
 school_id uuid NOT NULL REFERENCES campus_books_candidate.schools,
 photo_id uuid NOT NULL, sha256 text NOT NULL CHECK(length(sha256)=64 AND sha256 !~ '[^a-f0-9]'),
 bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 45 AND 2097152),
 PRIMARY KEY(school_id,photo_id)
);
ALTER TABLE campus_books_candidate.photo_bytes ENABLE ROW LEVEL SECURITY;
ALTER TABLE campus_books_candidate.photo_bytes FORCE ROW LEVEL SECURITY;
CREATE POLICY runtime_photo ON campus_books_candidate.photo_bytes TO campus_books_runtime USING(campus_books_candidate.in_scope(school_id)) WITH CHECK(campus_books_candidate.in_scope(school_id));
GRANT SELECT,INSERT,DELETE ON campus_books_candidate.photo_bytes TO campus_books_runtime;
REVOKE ALL ON campus_books_candidate.photo_bytes FROM PUBLIC;

-- Partial indexes keep unrelated history out of read paths; schema remains private.
CREATE INDEX books_live_offer_page ON campus_books_candidate.ledger
 (school_id,(body::jsonb->>'yearId'),record_id COLLATE "C")
 WHERE kind='offers' AND body::jsonb->>'state'='published';
CREATE INDEX books_notice_due ON campus_books_candidate.delivery_attempts
 (school_id,lease_until,event_id,recipient) WHERE state IN ('pending','sending');
CREATE INDEX books_grants_active ON campus_books_candidate.parent_grants
 (school_id,actor_id,expires_at) WHERE active AND adult_verified;
CREATE INDEX books_catalogue_approved ON campus_books_candidate.catalogue
 (school_id,year_id,id) WHERE approved;

-- Targeted transaction dependencies; indexes are restricted to the relevant ledger kinds.
CREATE INDEX books_offer_owner ON campus_books_candidate.ledger(school_id,(body::jsonb->>'ownerId'),record_id) WHERE kind='offers';
CREATE INDEX books_watch_year ON campus_books_candidate.ledger(school_id,(body::jsonb->>'yearId'),record_id) WHERE kind='watches' AND body::jsonb->>'active'='true';
CREATE INDEX books_watch_actor ON campus_books_candidate.ledger(school_id,(body::jsonb->>'actorId'),record_id) WHERE kind='watches' AND body::jsonb->>'active'='true';
CREATE INDEX books_exchange_proposer ON campus_books_candidate.ledger(school_id,(body::jsonb->>'proposer')) WHERE kind='exchanges';
CREATE INDEX books_exchange_recipient ON campus_books_candidate.ledger(school_id,(body::jsonb->>'recipient')) WHERE kind='exchanges';
CREATE INDEX books_exchange_related ON campus_books_candidate.ledger(school_id,kind,(body::jsonb->>'exchangeId')) WHERE kind IN ('messages','reports');
CREATE INDEX books_photo_offer ON campus_books_candidate.ledger(school_id,(body::jsonb->>'offerId')) WHERE kind='photos';
CREATE INDEX books_notice_watch ON campus_books_candidate.ledger(school_id,recipient,(body::jsonb->>'watchId')) WHERE kind='notices';
CREATE INDEX books_notice_offer ON campus_books_candidate.ledger(school_id,(body::jsonb->>'offerSchoolId'),(body::jsonb->>'offerId')) WHERE kind='notices';
CREATE INDEX books_notice_recipient ON campus_books_candidate.ledger(school_id,recipient,record_id) WHERE kind='notices';

-- Supabase may install explicit default privileges for API roles. Do not rely only on PUBLIC.
DO $$ DECLARE api_role text; BEGIN
 FOREACH api_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=api_role) THEN
   EXECUTE format('REVOKE ALL ON SCHEMA campus_books_candidate FROM %I',api_role);
   EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA campus_books_candidate FROM %I',api_role);
   EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA campus_books_candidate FROM %I',api_role);
   IF has_schema_privilege(api_role,'campus_books_candidate','USAGE') OR EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='campus_books_candidate' AND c.relkind='r' AND has_table_privilege(api_role,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) OR has_function_privilege(api_role,'campus_books_candidate.in_scope(uuid)','EXECUTE') THEN
    RAISE EXCEPTION 'CAMPUS_BOOKS_INHERITED_API_GRANT: %',api_role;
   END IF;
  END IF;
 END LOOP;
END $$;
COMMIT;
