-- DISPOSABLE CI ONLY. Minimal identity contract fixture, not a Supabase migration.
-- Must run on a newly created tasks_lab database; no production data or secrets.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'tasks_lab' THEN RAISE EXCEPTION 'ISOLATED_DATABASE_REQUIRED'; END IF;
END $$;
CREATE SCHEMA auth;
CREATE SCHEMA famille_core;
CREATE SCHEMA famille_private;
CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL,tag text NOT NULL,not_after timestamptz);
CREATE TABLE famille_core.applications(id uuid PRIMARY KEY,code text UNIQUE NOT NULL,status text NOT NULL);
CREATE TABLE famille_core.memberships(id uuid PRIMARY KEY,user_id uuid NOT NULL,app_id uuid NOT NULL,organization_id uuid NOT NULL,status text NOT NULL);
CREATE TABLE famille_core.organization_apps(organization_id uuid NOT NULL,app_id uuid NOT NULL,status text NOT NULL,PRIMARY KEY(organization_id,app_id));
CREATE TABLE famille_core.locations(id uuid PRIMARY KEY,organization_id uuid NOT NULL,status text NOT NULL,deleted_at timestamptz);
CREATE TABLE famille_core.role_catalog(app_id uuid NOT NULL,role_code text NOT NULL,scope_type text NOT NULL,PRIMARY KEY(app_id,role_code));
CREATE TABLE famille_core.role_assignments(id uuid PRIMARY KEY,membership_id uuid NOT NULL,app_id uuid NOT NULL,organization_id uuid NOT NULL,role_code text NOT NULL,location_id uuid,status text NOT NULL,starts_at timestamptz NOT NULL,expires_at timestamptz);
CREATE TABLE famille_private.account_devices(id uuid PRIMARY KEY,auth_session_id uuid NOT NULL,user_id uuid NOT NULL,app_code text NOT NULL,status text NOT NULL,organization_id uuid NOT NULL,location_id uuid);
-- PostgreSQL FOR SHARE requires UPDATE privilege; grant only one column per table
-- and deny updates by RLS. Role is scoped to this disposable DB.
CREATE ROLE duo_identity_fixture NOLOGIN NOBYPASSRLS NOINHERIT;
GRANT duo_tasks_runtime TO duo_identity_fixture;
DO $$
DECLARE t regclass; col text;
BEGIN
 FOREACH t IN ARRAY ARRAY['auth.sessions'::regclass,'famille_core.applications'::regclass,'famille_core.memberships'::regclass,'famille_core.organization_apps'::regclass,'famille_core.locations'::regclass,'famille_core.role_catalog'::regclass,'famille_core.role_assignments'::regclass,'famille_private.account_devices'::regclass] LOOP
  SELECT attname INTO col FROM pg_attribute WHERE attrelid=t AND attnum=1;
  EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY fixture_read ON %s FOR SELECT TO duo_identity_fixture USING (true)',t);
  -- row-lock privilege requires a column UPDATE grant; the policy denies actual mutation.
  EXECUTE format('CREATE POLICY fixture_lock ON %s FOR UPDATE TO duo_identity_fixture USING (true) WITH CHECK (false)',t);
  EXECUTE format('GRANT SELECT, UPDATE (%I) ON %s TO duo_identity_fixture',col,t);
 END LOOP;
END $$;
GRANT USAGE ON SCHEMA auth,famille_core,famille_private TO duo_identity_fixture;
COMMIT;
