-- Isolated candidate only. No public API grants, no production migration.
BEGIN;
CREATE SCHEMA duo_episode_candidate;
REVOKE ALL ON SCHEMA duo_episode_candidate FROM PUBLIC;
CREATE ROLE duo_episode_writer NOLOGIN NOBYPASSRLS;
CREATE ROLE duo_episode_reader NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA duo_episode_candidate TO duo_episode_writer,duo_episode_reader;
-- Immutable, minimized projections of committed domain events. Not an independent business authority.
-- A trusted domain transaction must write the projection and its actual business event atomically.
CREATE TABLE duo_episode_candidate.events(
 app_id text NOT NULL,organization_id uuid NOT NULL,site_id uuid NOT NULL,
 episode_id uuid NOT NULL,event_id uuid NOT NULL,domain text NOT NULL,
 source_version bigint NOT NULL CHECK(source_version BETWEEN 0 AND 9007199254740991),
 aggregate_id uuid NOT NULL,closed boolean NOT NULL,due_at bigint NOT NULL CHECK(due_at BETWEEN 0 AND 9007199254740991),
 record jsonb NOT NULL CHECK(jsonb_typeof(record)='object' AND pg_column_size(record)<=4096),
 PRIMARY KEY(app_id,organization_id,site_id,episode_id,source_version),
 UNIQUE(app_id,organization_id,site_id,event_id),
 CHECK((app_id='naxa-hotel' AND domain IN ('maintenance','booking_conflict','cash_review')) OR (app_id='campus237' AND domain IN ('admission_conflict','library_return','administrative_followup')))
);
CREATE INDEX episode_latest ON duo_episode_candidate.events(app_id,organization_id,site_id,episode_id,source_version DESC);
ALTER TABLE duo_episode_candidate.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE duo_episode_candidate.events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON duo_episode_candidate.events FROM PUBLIC;
CREATE POLICY scoped_read ON duo_episode_candidate.events FOR SELECT TO duo_episode_writer,duo_episode_reader USING(app_id=current_setting('duo.episode.app',true) AND organization_id::text=current_setting('duo.episode.org',true) AND site_id::text=current_setting('duo.episode.site',true));
CREATE POLICY scoped_insert ON duo_episode_candidate.events FOR INSERT TO duo_episode_writer WITH CHECK(app_id=current_setting('duo.episode.app',true) AND organization_id::text=current_setting('duo.episode.org',true) AND site_id::text=current_setting('duo.episode.site',true));
GRANT SELECT ON duo_episode_candidate.events TO duo_episode_reader,duo_episode_writer;
GRANT INSERT ON duo_episode_candidate.events TO duo_episode_writer;
COMMIT;
