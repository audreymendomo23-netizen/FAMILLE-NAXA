#!/usr/bin/env bash
set -euo pipefail
# Run ONLY against the disposable PostgreSQL service used by the dedicated CI.
test "${PGDATABASE:-}" = hotel_test
test "${PGHOST:-}" = localhost
export PGAPPNAME=hotel_concurrency_setup
psql -X -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO hotel_booking_candidate.rooms VALUES ('00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000111','00000000-0000-4000-8000-000000000121');
SQL
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
PGAPPNAME=hotel_concurrency_winner psql -X -v ON_ERROR_STOP=1 >"$tmp/winner" 2>&1 <<'SQL' &
BEGIN;
INSERT INTO hotel_booking_candidate.reservations VALUES ('00000000-0000-4000-8000-000000000131','00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000111','00000000-0000-4000-8000-000000000121','2027-02-01','2027-02-04','confirmed');
SELECT pg_sleep(6);
COMMIT;
SQL
winner=$!
ready=0
for i in $(seq 1 40); do
 if [ "$(psql -XAt -c "select count(*) from pg_stat_activity where application_name='hotel_concurrency_winner' and wait_event='PgSleep'")" = 1 ]; then ready=1; break; fi
 sleep 0.1
done
test "$ready" = 1
set +e
PGAPPNAME=hotel_concurrency_loser psql -X -v ON_ERROR_STOP=1 -v VERBOSITY=verbose >"$tmp/loser" 2>&1 <<'SQL'
INSERT INTO hotel_booking_candidate.reservations VALUES ('00000000-0000-4000-8000-000000000132','00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000111','00000000-0000-4000-8000-000000000121','2027-02-02','2027-02-05','confirmed');
SQL
loser_status=$?
set -e
wait "$winner"
test "$loser_status" -ne 0
grep -q '23P01' "$tmp/loser"
test "$(psql -XAt -c "select count(*) from hotel_booking_candidate.reservations where organization_id='00000000-0000-4000-8000-000000000101'")" = 1
echo 'Concurrent overlap: exactly one confirmation; loser rejected with 23P01.'
