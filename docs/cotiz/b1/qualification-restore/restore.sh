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
create database cotiz_backup_target;
SQL
for d in cotiz_backup_source cotiz_backup_target; do
 psql -X -v ON_ERROR_STOP=1 -d "$d" <<'SQL'
create schema auth;
create table auth.users(id uuid primary key);
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users);
create schema storage;
create table storage.buckets(id text primary key,name text not null,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key,bucket_id text references storage.buckets(id));
alter table storage.objects enable row level security;
insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
SQL
 for m in schema.sql schema-extension.sql private-storage.sql invitation-links.sql; do psql -X -v ON_ERROR_STOP=1 -d "$d" -f "$base/$m"; done
done
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_source -f "$base/capacity-and-suspended-history.sql"
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_source -f "$base/mandate-integrity.sql"
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_source <<'SQL'
insert into public.cz_b1_profiles(id,phone,name,consent_version,verified,organizer,phone_verified) values
 ('11111111-1111-4111-8111-111111111111','fixture-1','Fixture owner','fixture',true,true,true),
 ('22222222-2222-4222-8222-222222222222','fixture-2','Fixture member','fixture',true,false,true);
insert into public.cz_b1_groups(id,creator,dossier,state) values ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','{"name":"Fixture","capacity_max":2,"visibility":"private"}','active');
insert into public.cz_b1_memberships values ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111',true),('33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222',true);
insert into public.cz_b1_mandates(group_id,member_id,role,state) values ('33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222','secretary','pending');
update public.cz_b1_mandates set state='revoked';
update public.cz_b1_groups set state='suspended';
insert into auth.sessions values ('44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111');
insert into public.cz_b1_devices(session_id,member_id,device_id,label) values ('44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111','55555555-5555-4555-8555-555555555555','fixture');
insert into public.cz_b1_shares(owner_id,token_hash,attributes,expires_at) values ('11111111-1111-4111-8111-111111111111',repeat('a',64),array['verified'],now()+interval '1 hour');
insert into public.cz_b1_audit(actor,action,target,correlation) values ('11111111-1111-4111-8111-111111111111','fixture','33333333-3333-4333-8333-333333333333','66666666-6666-4666-8666-666666666666');
insert into public.cz_b1_invitation_links(group_id,issuer,token_hash,version,expires_at) values ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111',repeat('b',64),1,now()+interval '1 hour');
insert into public.cz_b1_kyc(id,member_id) values('77777777-7777-4777-8777-777777777777','22222222-2222-4222-8222-222222222222');
insert into public.cz_b1_kyc_documents(id,dossier_id,kind,object_key,mime,bytes,sha256,retired_at) values('88888888-8888-4888-8888-888888888888','77777777-7777-4777-8777-777777777777','front','fixture/old','image/png',10,repeat('a',64),now());
insert into public.cz_b1_kyc_documents(dossier_id,kind,object_key,mime,bytes,sha256,replaces_id) values('77777777-7777-4777-8777-777777777777','front','fixture/new','image/png',11,repeat('b',64),'88888888-8888-4888-8888-888888888888');
create table public.other_app_sentinel(secret text);
insert into public.other_app_sentinel values ('synthetic-not-for-cotiz');
SQL
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_source -f "$(dirname "$0")/qr-contract.sql"
# Snapshot only explicitly scoped COTIZ relations. No cross-application data.
pg_dump -d cotiz_backup_source --format=custom --data-only --table='public.cz_b1_*' --no-owner --no-acl -f "$tmp/raw.dump"
pg_restore --list "$tmp/raw.dump" > "$tmp/toc"
if grep -Eq 'other_app_sentinel|TABLE DATA auth |TABLE DATA storage ' "$tmp/toc"; then exit 1; fi
test "$(grep -c 'TABLE DATA public cz_b1_' "$tmp/toc")" = 21
node "$0".cjs "$tmp"
# Restore data before installing capacity trigger; FKs remain enabled. Historic suspended memberships must survive.
pg_restore -d cotiz_backup_target --data-only --exit-on-error --no-owner --no-acl "$tmp/restored.dump"
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_target -f "$base/capacity-and-suspended-history.sql"
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_target -f "$base/mandate-integrity.sql"
# Compare full deterministic row digests BEFORE security invalidation.
for d in cotiz_backup_source cotiz_backup_target; do
 psql -XAt -v ON_ERROR_STOP=1 -d "$d" <<'SQL' > "$tmp/$d.digest"
select format('select %L || '':'' || md5(coalesce(string_agg(to_jsonb(t)::text,'','' order by to_jsonb(t)::text),'''')) from public.%I t;',tablename,tablename) from pg_tables where schemaname='public' and tablename like 'cz_b1_%' order by tablename
\gexec
SQL
done
cmp "$tmp/cotiz_backup_source.digest" "$tmp/cotiz_backup_target.digest"
test "$(wc -l < "$tmp/cotiz_backup_target.digest")" = 21
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_target <<'SQL'
begin;
update public.cz_b1_devices set revoked_at=coalesce(revoked_at,now());
update public.cz_b1_shares set revoked_at=coalesce(revoked_at,now());
update public.cz_b1_invitation_links set revoked_at=coalesce(revoked_at,now()) where accepted_at is null;
do $$
begin
 if to_regclass('public.other_app_sentinel') is not null then raise exception 'foreign application restored'; end if;
 if (select count(*) from pg_tables where schemaname='public' and tablename like 'cz_b1_%' and rowsecurity)<>21 then raise exception 'RLS'; end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'cz_b1_%' and c.relkind='r' and (has_table_privilege('anon',c.oid,'SELECT') or has_table_privilege('authenticated',c.oid,'SELECT'))) then raise exception 'client privilege'; end if;
 if public.cz_b1_session_valid('11111111-1111-4111-8111-111111111111','44444444-4444-4444-8444-444444444444') then raise exception 'old session valid'; end if;
 if exists(select 1 from public.cz_b1_shares where revoked_at is null) then raise exception 'old share valid'; end if;
 if (select count(*) from public.cz_b1_invitation_links where revoked_at is not null)<>1 then raise exception 'old invitation valid or missing'; end if;
 if (select count(*) from public.cz_b1_mandates where state='revoked')<>1 then raise exception 'mandate history lost'; end if;
 if (select count(*) from public.cz_b1_memberships where active)<>2 or (select count(*) from public.cz_b1_audit)<>1 then raise exception 'history lost'; end if;
 if (select count(*) from public.cz_b1_kyc_documents where retired_at is not null and sha256=repeat('a',64))<>1 or (select count(*) from public.cz_b1_kyc_documents where retired_at is null and replaces_id='88888888-8888-4888-8888-888888888888' and sha256=repeat('b',64))<>1 then raise exception 'KYC history lost'; end if;
 if has_function_privilege('authenticated','public.cz_b1_document_read(uuid,uuid,text,uuid,text,uuid)','EXECUTE') then raise exception 'direct private read allowed'; end if;
 if (select count(*) from storage.buckets where id in ('cotiz-kyc-private','cotiz-avatar-private') and not public)<>2 then raise exception 'storage configuration'; end if;
 if not exists(select 1 from pg_trigger where tgname='cz_b1_capacity_guard' and tgenabled='O') then raise exception 'capacity guard missing'; end if;
 if has_table_privilege('service_role','public.cz_b1_audit','UPDATE,DELETE,TRUNCATE') then raise exception 'mutable audit'; end if;
end $$;
commit;
SQL
echo COTIZ_SQL_RESTORE_PASS_21_TABLES
