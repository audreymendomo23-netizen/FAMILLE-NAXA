#!/usr/bin/env bash
# Laboratory only: no remote credentials accepted; no backup artifact uploaded.
set -euo pipefail
umask 077
test "${GITHUB_ACTIONS:-}" = true
export PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres PGPASSWORD=local_fixture_only
unset DATABASE_URL PGSERVICE PGSERVICEFILE PGOPTIONS
# The local service is published on loopback; inet_server_addr() inside Docker is a container address.
test "$PGHOST:$PGPORT:$PGUSER" = '127.0.0.1:5432:postgres'
test "$(psql -XAt -d postgres -c "select current_database()='postgres' and current_user='postgres' and current_setting('server_version_num')::int between 170000 and 179999")" = t
base=docs/cotiz/b1/candidat-2026-11-29/docs/cotiz/b1
tmp=$(mktemp -d "${RUNNER_TEMP:?}/cotiz-restore.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
psql -X -v ON_ERROR_STOP=1 -d postgres <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create database cotiz_backup_source;

SQL
for d in cotiz_backup_source; do
 psql -X -v ON_ERROR_STOP=1 -d "$d" <<'SQL'
create schema auth;
create table auth.users(id uuid primary key);
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users);
create schema storage;
create table storage.buckets(id text primary key,name text not null,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key,bucket_id text references storage.buckets(id));
alter table storage.objects enable row level security;
insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222'),('77777777-7777-4777-8777-777777777777');
SQL
 for m in schema.sql schema-extension.sql private-storage.sql invitation-links.sql; do psql -X -v ON_ERROR_STOP=1 -d "$d" -f "$base/$m"; done
 psql -X -v ON_ERROR_STOP=1 -d "$d" -f docs/cotiz/b2/candidat-2026-11-29/finance.sql
done
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_source -f "$base/capacity-and-suspended-history.sql"
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_source -f "$base/mandate-integrity.sql"
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_source -f docs/cotiz/b2/qualification-draw-meeting/meeting.sql

psql -X -v ON_ERROR_STOP=1 -d postgres -c 'create database cotiz_draw_restored'
pg_dump -Fc --no-owner -d cotiz_backup_source -f "$tmp/draw.dump"
pg_restore --exit-on-error --no-owner -d cotiz_draw_restored "$tmp/draw.dump"
for d in cotiz_backup_source cotiz_draw_restored; do
 psql -XAt -v ON_ERROR_STOP=1 -d "$d" <<'SQL' > "$tmp/$d.draw"
select id::text||':'||md5(draw_record::text||draw_history::text) from public.cz_b2_cycles where mode='random' order by id;
select cycle_id::text||':'||md5(string_agg(to_jsonb(t)::text,',' order by position)) from public.cz_b2_turns t group by cycle_id order by cycle_id;
SQL
done
cmp "$tmp/cotiz_backup_source.draw" "$tmp/cotiz_draw_restored.draw"
test "$(wc -l < "$tmp/cotiz_draw_restored.draw")" = 5
echo COTIZ_DRAW_INTERNAL_RESTORE_HISTORY_AND_TURNS_PASS
