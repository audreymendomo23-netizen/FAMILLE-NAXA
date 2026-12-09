#!/usr/bin/env bash
set -euo pipefail
# Only the ephemeral GitHub service and its synthetic test database; no production URL.
: "${SECURITY_PG_CONTAINER:?missing ephemeral PostgreSQL container}"
[[ "${GITHUB_ACTIONS:-}" == true && "${PGDATABASE:-}" == security_test ]] || exit 2
tmp="$(mktemp -d)"
restore=security_restore_test
dbexec(){ docker exec -i "$SECURITY_PG_CONTAINER" "$@"; }
cleanup(){ dbexec dropdb -U postgres --if-exists "$restore" >/dev/null 2>&1 || true; rm -rf "$tmp"; }
trap cleanup EXIT
dbexec pg_dump -U postgres -Fc security_test > "$tmp/security.dump"
test -s "$tmp/security.dump"
dbexec createdb -U postgres "$restore"
dbexec pg_restore -U postgres --exit-on-error -d "$restore" < "$tmp/security.dump"
fingerprint(){
 dbexec psql -U postgres -d "$1" -X -qAt -v ON_ERROR_STOP=1 <<'SQL'
set search_path=pg_catalog;
select format('select %L, count(*), md5(coalesce(string_agg(to_jsonb(t)::text, chr(10) order by to_jsonb(t)::text), %L)) from %I.%I t;',schemaname||'.'||tablename,'',schemaname,tablename)
from pg_tables where schemaname in ('public','sec_private','auth') order by schemaname,tablename
\gexec
select n.nspname||'.'||c.relname,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','sec_private','auth') and c.relkind in ('r','p','v') order by 1;
select n.nspname,c.relname,k.conname,k.convalidated,pg_get_constraintdef(k.oid,true) from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','sec_private','auth') order by 1,2,3;
select schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check from pg_policies where schemaname in ('public','sec_private','auth') order by 1,2,3;
select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),md5(pg_get_functiondef(p.oid)),(select coalesce(jsonb_agg(to_jsonb(a) order by a.grantor,a.grantee,a.privilege_type,a.is_grantable),'[]'::jsonb) from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','sec_private','auth') and p.prokind='f' order by 1,2,3;
SQL
}
fingerprint security_test > "$tmp/source.txt"
fingerprint "$restore" > "$tmp/restore.txt"
test -s "$tmp/source.txt"
if ! cmp "$tmp/source.txt" "$tmp/restore.txt"; then diff -u "$tmp/source.txt" "$tmp/restore.txt" | head -80 || true; exit 1; fi
dbexec psql -U postgres -d "$restore" -X -qAt -v ON_ERROR_STOP=1 <<'SQL'
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000143',true);
do $q$begin
 if exists(select 1 from public.sec_business_catalog where reference='QA-PART') then raise exception 'restored RLS leak';end if;
 if has_table_privilege(current_user,'public.sec_business_catalog','INSERT') then raise exception 'restored write privilege leak';end if;
end $q$;
rollback;
SQL
echo "PASS isolated PostgreSQL logical restore: row fingerprints, RLS, policies, routines and negative access; synthetic data only"
if dbexec psql -U postgres -d "$restore" -X -v ON_ERROR_STOP=1 < docs/naxa-security/release-preflight/wave4-upgrade-candidate.sql > "$tmp/reject.log" 2>&1; then echo "unexpected baseline acceptance"; exit 1; fi
grep -q "SECURITY upgrade baseline mismatch" "$tmp/reject.log"
fingerprint "$restore" > "$tmp/rejected.txt"
cmp "$tmp/source.txt" "$tmp/rejected.txt"
dbexec psql -U postgres -d "$restore" -X -v ON_ERROR_STOP=1 < docs/naxa-security/release-preflight/wave4-baseline-fixture.sql
dbexec psql -U postgres -d "$restore" -X -v ON_ERROR_STOP=1 < docs/naxa-security/release-preflight/wave4-upgrade-candidate.sql
dbexec psql -U postgres -d "$restore" -X -v ON_ERROR_STOP=1 -c "INSERT INTO public.sec_access_audit SELECT * FROM public.qa_pointer_audit_restore; DROP TABLE public.qa_pointer_audit_restore;"
fingerprint "$restore" > "$tmp/upgraded.txt"
if ! cmp "$tmp/source.txt" "$tmp/upgraded.txt"; then diff -u "$tmp/source.txt" "$tmp/upgraded.txt" | head -80 || true; exit 1; fi
echo "PASS guarded cumulative wave4/BULK1 upgrade: eight historical function bodies and new scoped presence period, overtime, assignment, attendance pointer and guided record RPCs, atomic mismatch refusal and data/RLS/routine parity"
