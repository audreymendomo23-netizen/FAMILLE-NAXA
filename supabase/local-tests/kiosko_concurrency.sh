#!/usr/bin/env bash
set -euo pipefail
[[ "${PGHOST:-}" == "127.0.0.1" && "${PGDATABASE:-}" == "kiosko_ci" ]] || { echo 'local CI only'; exit 3; }
psql -X -v ON_ERROR_STOP=1 -f supabase/local-tests/kiosko_concurrency_seed.sql
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
scope="set role authenticated; select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',false); select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000001','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,false);"
args="'92000000-0000-0000-0000-000000000001',(select id from famille_core.applications where code='kiosko'),'93000000-0000-0000-0000-000000000001'"
psql -X -v ON_ERROR_STOP=1 -c "$scope select kiosko_private.post_manual($args,'99000000-0000-0000-0000-000000000001','open',null,0,0);"
# Each process uses its own connection; either winner is valid.
race(){ psql -X -v ON_ERROR_STOP=1 -c "$scope select kiosko_private.post_manual($args,'$1','deposit','OM',5000,1);" >"$2" 2>&1; }
race 99000000-0000-0000-0000-000000000011 "$tmp/a" & a=$!
race 99000000-0000-0000-0000-000000000012 "$tmp/b" & b=$!
set +e
wait "$a"; ra=$?
wait "$b"; rb=$?
set -e
if [[ $ra -eq 0 && $rb -ne 0 ]]; then grep -q version_conflict "$tmp/b"
elif [[ $rb -eq 0 && $ra -ne 0 ]]; then grep -q version_conflict "$tmp/a"
else cat "$tmp/a" "$tmp/b"; exit 1; fi
psql -X -v ON_ERROR_STOP=1 <<'SQL'
do $$ begin
 if (select count(*) from kiosko_private.journal)<>2 then raise exception 'double posting';end if;
 if not exists(select 1 from kiosko_private.treasury where cash=55000 and om=45000 and mtn=50000 and version=2) then raise exception 'balance invariant';end if;
end $$;
SQL
echo 'PASS concurrent writers: one committed, one version conflict'
