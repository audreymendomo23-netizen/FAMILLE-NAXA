#!/usr/bin/env bash
set -euo pipefail
# Disposable workflow DB ONLY. Two independent connections race the same aggregate version.
test "$PGDATABASE" = duo_ci
test "$PGHOST" = 127.0.0.1
psql -X -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO duo_command_candidate.aggregate_versions(app_id,organization_id,site_id,aggregate_id,body,version)
VALUES('campus237','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000013','{}',1);
SQL
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
race() {
 psql -X -v ON_ERROR_STOP=1 -At <<'SQL'
BEGIN;
WITH updated AS (
 UPDATE duo_command_candidate.aggregate_versions SET version=2 WHERE app_id='campus237' AND organization_id='00000000-0000-4000-8000-000000000011' AND site_id='00000000-0000-4000-8000-000000000012' AND aggregate_id='00000000-0000-4000-8000-000000000013' AND version=1 RETURNING version
) SELECT 'CAS='||count(*) FROM updated;
SELECT pg_sleep(0.5);
COMMIT;
SQL
}
race > "$tmp/a" & a=$!
race > "$tmp/b" & b=$!
wait "$a"; wait "$b"
test "$(grep -h '^CAS=1$' "$tmp/a" "$tmp/b" | wc -l)" -eq 1
test "$(grep -h '^CAS=0$' "$tmp/a" "$tmp/b" | wc -l)" -eq 1
echo 'DUO concurrent CAS: exactly one winner and one stale rejection'
