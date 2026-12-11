#!/usr/bin/env bash
# Destructive operations are restricted to the disposable GitHub Actions PostgreSQL service.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${DATABASE_URL:-}" == postgresql://postgres:postgres@localhost:5432/books_lab ]] || exit 2
[[ "${POSTGRES_CONTAINER:-}" =~ ^[a-f0-9]{12,64}$ ]] || exit 2
tmp=$(mktemp -d)
chmod 700 "$tmp"
restore_container=''
cleanup() { if [[ -n "$restore_container" ]]; then docker rm -f -v "$restore_container" >/dev/null 2>&1 || true; fi; rm -rf "$tmp"; }
trap cleanup EXIT
db() { docker exec -i "$POSTGRES_CONTAINER" psql -X -v ON_ERROR_STOP=1 -U postgres -d "$1" "${@:2}"; }
manifest() {
  local database=$1
  for table in schools parent_grants years catalogue ledger delivery_attempts source_revisions photo_bytes; do
    db "$database" -Atc "SELECT '$table',count(*),encode(sha256(convert_to(coalesce(string_agg(row_text,E'\n' ORDER BY row_text COLLATE \"C\"),''),'UTF8')),'hex') FROM (SELECT row_to_json(t)::text AS row_text FROM campus_books_candidate.$table t) x"
  done
  db "$database" -Atc "SELECT 'notifications',count(*),encode(sha256(convert_to(coalesce(string_agg(row_to_json(t)::text,E'\n' ORDER BY id),''),'UTF8')),'hex') FROM famille_core.notifications t"
}
start=$(date +%s)
manifest books_lab > "$tmp/before"
docker exec "$POSTGRES_CONTAINER" pg_dump -U postgres -Fc books_lab > "$tmp/backup.dump"
test -s "$tmp/backup.dump"
sha256sum "$tmp/backup.dump" | cut -d' ' -f1
docker exec "$POSTGRES_CONTAINER" createdb -U postgres books_restore
docker exec -i "$POSTGRES_CONTAINER" pg_restore -U postgres --exit-on-error -d books_restore < "$tmp/backup.dump"
manifest books_restore > "$tmp/after"
diff -u "$tmp/before" "$tmp/after"
# Compare the restored security configuration; no browser access or unscoped reads.
check_restored() {
 db books_restore <<'SQL'
DO $$
BEGIN
 IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='campus_books_candidate' AND c.relkind='r' AND c.relrowsecurity AND c.relforcerowsecurity)<>8 THEN RAISE EXCEPTION 'RESTORE_RLS'; END IF;
 IF (SELECT count(*) FROM pg_roles WHERE rolname IN ('campus_books_runtime','campus_books_source') AND NOT rolcanlogin AND NOT rolbypassrls AND NOT rolsuper)<>2 THEN RAISE EXCEPTION 'RESTORE_ROLES'; END IF;
 IF (SELECT count(*) FROM campus_books_candidate.ledger WHERE kind='events' AND record_id LIKE 'scale-fixture-%')<>50001 THEN RAISE EXCEPTION 'RESTORE_HISTORY'; END IF;
 IF NOT EXISTS(SELECT 1 FROM campus_books_candidate.photo_bytes) THEN RAISE EXCEPTION 'RESTORE_PHOTOS'; END IF;
 IF EXISTS(SELECT 1 FROM campus_books_candidate.parent_grants WHERE school_id='00000000-0000-4000-8000-000000000003' AND active) THEN RAISE EXCEPTION 'RESTORE_REVOCATION'; END IF;
END $$;
DO $$
DECLARE api_role text;
BEGIN
 FOREACH api_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  IF has_schema_privilege(api_role,'campus_books_candidate','USAGE') OR EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='campus_books_candidate' AND c.relkind='r' AND has_table_privilege(api_role,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) OR has_function_privilege(api_role,'campus_books_candidate.in_scope(uuid)','EXECUTE') THEN
   RAISE EXCEPTION 'RESTORE_API_GRANT: %',api_role;
  END IF;
 END LOOP;
 IF has_table_privilege('campus_books_source','campus_books_candidate.ledger','SELECT') OR has_table_privilege('campus_books_source','campus_books_candidate.photo_bytes','SELECT') THEN RAISE EXCEPTION 'RESTORE_SOURCE_GRANT'; END IF;
END $$;
BEGIN;
SET LOCAL ROLE campus_books_runtime;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM campus_books_candidate.ledger) OR EXISTS(SELECT 1 FROM campus_books_candidate.photo_bytes) THEN RAISE EXCEPTION 'RESTORE_SCOPE_LEAK'; END IF;
END $$;
SELECT set_config('campus.books.schools','00000000-0000-4000-8000-000000000001',true);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM campus_books_candidate.ledger) OR EXISTS(SELECT 1 FROM campus_books_candidate.ledger WHERE school_id<>'00000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'RESTORE_SCOPE'; END IF;
END $$;
ROLLBACK;
SQL
}
check_restored
echo "BOOKS_RESTORE PASS eight private tables, family inbox, SHA-256 manifests, RLS, HD bytes, revoked grants, 50001 historical events; elapsed=$(( $(date +%s)-start ))s"

# Fresh cluster with no network and no shared data volume; recreate only the fixture roles.
# Reuse the exact image already present on the runner (no paid infrastructure or image pull).
image=$(docker inspect --format '{{.Image}}' "$POSTGRES_CONTAINER")
restore_container=$(docker run -d --pull=never --network none -e POSTGRES_PASSWORD=fixture-only "$image")
for i in $(seq 1 40); do
  if docker exec "$restore_container" pg_isready -U postgres >/dev/null 2>&1 && docker exec "$restore_container" psql -U postgres -Atc 'SELECT 1' >/dev/null 2>&1; then break; fi
  sleep 1
done
docker exec "$restore_container" psql -U postgres -v ON_ERROR_STOP=1 -c "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS; CREATE ROLE campus_books_runtime NOLOGIN NOBYPASSRLS; CREATE ROLE campus_books_source NOLOGIN NOBYPASSRLS;"
docker exec "$restore_container" createdb -U postgres books_restore
docker exec -i "$restore_container" pg_restore -U postgres --exit-on-error -d books_restore < "$tmp/backup.dump"
POSTGRES_CONTAINER="$restore_container"
manifest books_restore > "$tmp/independent"
diff -u "$tmp/before" "$tmp/independent"
check_restored
echo "BOOKS_INDEPENDENT_RESTORE PASS fresh network-isolated cluster, recreated restricted roles, exact row hashes, no API grants"
