-- Candidate only. Apply solely to disposable PostgreSQL until release approval.
BEGIN;
CREATE SCHEMA duo_tasks_candidate;
CREATE ROLE duo_tasks_runtime NOLOGIN NOBYPASSRLS;
CREATE ROLE duo_tasks_source_writer NOLOGIN NOBYPASSRLS;
REVOKE ALL ON SCHEMA duo_tasks_candidate FROM PUBLIC;
GRANT USAGE ON SCHEMA duo_tasks_candidate TO duo_tasks_runtime,duo_tasks_source_writer;
CREATE TABLE duo_tasks_candidate.ledgers (
 app_id text NOT NULL CHECK (app_id IN ('naxa-hotel','campus237')),
 organization_id uuid NOT NULL, site_id uuid NOT NULL,
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object' AND pg_column_size(snapshot)<=16777216),
 PRIMARY KEY(app_id,organization_id,site_id)
);
-- The source writer is a trusted business repository integration, not a browser or a scheduler.
CREATE TABLE duo_tasks_candidate.references (
 app_id text NOT NULL CHECK(app_id IN ('naxa-hotel','campus237')),
 organization_id uuid NOT NULL, site_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('source','staff','evidence')),
 id uuid NOT NULL, body jsonb NOT NULL CHECK(jsonb_typeof(body)='object' AND pg_column_size(body)<=16384),
 PRIMARY KEY(app_id,organization_id,site_id,kind,id),
 CHECK(body->>'id' IS NOT NULL AND body->>'id'=id::text),
 CHECK(body->>'appId' IS NOT NULL AND body->>'appId'=app_id),
 CHECK(body->>'organizationId' IS NOT NULL AND body->>'organizationId'=organization_id::text),
 CHECK(body->>'siteId' IS NOT NULL AND body->>'siteId'=site_id::text)
);
-- Transactional read projection: rebuild from the durable ledger during each mutation.
CREATE TABLE duo_tasks_candidate.task_index(
 app_id text NOT NULL CHECK(app_id IN ('naxa-hotel','campus237')),
 organization_id uuid NOT NULL,site_id uuid NOT NULL,id uuid NOT NULL,
 kind text NOT NULL,state text NOT NULL CHECK(state IN ('open','assigned','in_progress','completed')),
 assignee_id uuid,version bigint NOT NULL CHECK(version>=0),due_at bigint NOT NULL CHECK(due_at>=0),
 record jsonb NOT NULL,
 PRIMARY KEY(app_id,organization_id,site_id,id),
 CHECK(record->>'id' IS NOT NULL AND record->>'id'=id::text)
);
CREATE INDEX task_index_open_page ON duo_tasks_candidate.task_index(app_id,organization_id,site_id,id) WHERE state<>'completed';
CREATE INDEX task_index_assignee_page ON duo_tasks_candidate.task_index(app_id,organization_id,site_id,assignee_id,id) WHERE state<>'completed';
CREATE INDEX task_index_kind_page ON duo_tasks_candidate.task_index(app_id,organization_id,site_id,kind,id) WHERE state<>'completed';
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['ledgers','references','task_index'] LOOP
  EXECUTE format('ALTER TABLE duo_tasks_candidate.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE duo_tasks_candidate.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY scoped_runtime ON duo_tasks_candidate.%I TO duo_tasks_runtime USING (app_id=current_setting(''duo.tasks.app'',true) AND organization_id::text=current_setting(''duo.tasks.org'',true) AND site_id::text=current_setting(''duo.tasks.site'',true)) WITH CHECK (app_id=current_setting(''duo.tasks.app'',true) AND organization_id::text=current_setting(''duo.tasks.org'',true) AND site_id::text=current_setting(''duo.tasks.site'',true))',t);
 END LOOP;
END $$;
CREATE POLICY scoped_source_writer ON duo_tasks_candidate.references TO duo_tasks_source_writer
 USING(app_id=current_setting('duo.tasks.app',true) AND organization_id::text=current_setting('duo.tasks.org',true) AND site_id::text=current_setting('duo.tasks.site',true))
 WITH CHECK(app_id=current_setting('duo.tasks.app',true) AND organization_id::text=current_setting('duo.tasks.org',true) AND site_id::text=current_setting('duo.tasks.site',true));
REVOKE ALL ON ALL TABLES IN SCHEMA duo_tasks_candidate FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON duo_tasks_candidate.ledgers TO duo_tasks_runtime;
GRANT SELECT ON duo_tasks_candidate.references TO duo_tasks_runtime;
GRANT SELECT,INSERT,UPDATE ON duo_tasks_candidate.task_index TO duo_tasks_runtime;
GRANT SELECT,INSERT,UPDATE ON duo_tasks_candidate.references TO duo_tasks_source_writer;
COMMIT;
