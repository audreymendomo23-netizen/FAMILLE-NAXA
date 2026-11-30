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
insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222'),('77777777-7777-4777-8777-777777777777');
SQL
 for m in schema.sql schema-extension.sql private-storage.sql invitation-links.sql; do psql -X -v ON_ERROR_STOP=1 -d "$d" -f "$base/$m"; done
 psql -X -v ON_ERROR_STOP=1 -d "$d" -f docs/cotiz/b2/candidat-2026-11-29/finance.sql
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

-- Direct synthetic SQL fixture solely for restore coverage; not a business-path qualification.
insert into public.cz_b1_profiles(id,phone,name,consent_version,verified,organizer,phone_verified) values ('77777777-7777-4777-8777-777777777777','fixture-3','Fixture controller','fixture',true,false,true);
insert into public.cz_b1_groups(id,creator,dossier,state) values ('88888888-8888-4888-8888-000000000001','11111111-1111-4111-8111-111111111111','{"name":"B2 restore fixture","capacity_max":3,"visibility":"private"}','active');
insert into public.cz_b1_memberships values ('88888888-8888-4888-8888-000000000001','11111111-1111-4111-8111-111111111111',true),('88888888-8888-4888-8888-000000000001','22222222-2222-4222-8222-222222222222',true),('88888888-8888-4888-8888-000000000001','77777777-7777-4777-8777-777777777777',true);
insert into public.cz_b2_cycles(id,group_id,label,mode,state,rules_version,unit_xaf,due,plan_approved_by,plan_approved_at,closure_requested_by,closure_requested_at,closed_at) values ('88888888-8888-4888-8888-000000000002','88888888-8888-4888-8888-000000000001','Synthetic archived cycle','negotiated','closed',1,500,'2026-01-01','77777777-7777-4777-8777-777777777777',now(),'11111111-1111-4111-8111-111111111111',now(),now());
insert into public.cz_b2_parts values ('88888888-8888-4888-8888-000000000002','11111111-1111-4111-8111-111111111111',1),('88888888-8888-4888-8888-000000000002','22222222-2222-4222-8222-222222222222',1);
insert into public.cz_b2_obligations(id,cycle_id,member_id,part_no,amount_xaf,due) values ('88888888-8888-4888-8888-000000000003','88888888-8888-4888-8888-000000000002','11111111-1111-4111-8111-111111111111',1,500,'2026-01-01'),('88888888-8888-4888-8888-000000000004','88888888-8888-4888-8888-000000000002','22222222-2222-4222-8222-222222222222',1,500,'2026-01-01');
insert into public.cz_b2_declarations(id,obligation_id,actor,amount_xaf,method,reference_hash,reference_mask,state,proof_note,verifier,verified_at) values ('88888888-8888-4888-8888-000000000005','88888888-8888-4888-8888-000000000003','11111111-1111-4111-8111-111111111111',500,'cash',repeat('d',64),'0001','confirmed','fixture','77777777-7777-4777-8777-777777777777',now()),('88888888-8888-4888-8888-000000000006','88888888-8888-4888-8888-000000000004','22222222-2222-4222-8222-222222222222',500,'cash',repeat('e',64),'0002','confirmed','fixture','11111111-1111-4111-8111-111111111111',now());
insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values ('88888888-8888-4888-8888-000000000002','88888888-8888-4888-8888-000000000005','confirmation','documented_receipts','contributions',500,'77777777-7777-4777-8777-777777777777','fixture'),('88888888-8888-4888-8888-000000000002','88888888-8888-4888-8888-000000000006','confirmation','documented_receipts','contributions',500,'11111111-1111-4111-8111-111111111111','fixture');
insert into public.cz_b2_reconciliation(id,declaration_id,observed_xaf,state,actor,proof_note) values ('88888888-8888-4888-8888-000000000007','88888888-8888-4888-8888-000000000005',500,'matched','11111111-1111-4111-8111-111111111111','fixture'),('88888888-8888-4888-8888-000000000008','88888888-8888-4888-8888-000000000006',450,'difference','77777777-7777-4777-8777-777777777777','fixture');
insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,due,severity,assignee) values ('88888888-8888-4888-8888-000000000008','11111111-1111-4111-8111-111111111111','plan','fixture','2026-01-01','high','11111111-1111-4111-8111-111111111111');
insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,observed_xaf) values ('88888888-8888-4888-8888-000000000008','77777777-7777-4777-8777-777777777777','resolved','fixture',500);
insert into public.cz_b2_turns(id,cycle_id,position,member_id,part_no,state,remittance_note,remittance_by,remitted_at) values ('88888888-8888-4888-8888-000000000009','88888888-8888-4888-8888-000000000002',2,'11111111-1111-4111-8111-111111111111',1,'remitted','fixture','77777777-7777-4777-8777-777777777777',now()),('88888888-8888-4888-8888-000000000010','88888888-8888-4888-8888-000000000002',1,'22222222-2222-4222-8222-222222222222',1,'remitted','fixture','77777777-7777-4777-8777-777777777777',now());
update public.cz_b2_declarations set contest_note='synthetic contest',contest_at=now()-interval '1 day',contest_resolved_at=now(),contest_resolved_by='77777777-7777-4777-8777-777777777777',contest_resolution_note='synthetic reopened' where id='88888888-8888-4888-8888-000000000005';
update public.cz_b2_turns set deferral_date='2026-01-01',deferral_state='approved',deferral_requested_by=member_id,deferral_requested_at=now()-interval '1 day',deferral_reviewed_by='77777777-7777-4777-8777-777777777777',deferral_reviewed_at=now() where id='88888888-8888-4888-8888-000000000009';
insert into public.cz_b2_turn_swaps(cycle_id,first_turn,second_turn,first_member,second_member,first_position,second_position,proposer,first_consent,second_consent,state,approved_by,reason,decided_at) values ('88888888-8888-4888-8888-000000000002','88888888-8888-4888-8888-000000000009','88888888-8888-4888-8888-000000000010','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222',1,2,'11111111-1111-4111-8111-111111111111',true,true,'approved','77777777-7777-4777-8777-777777777777','fixture',now());
insert into public.cz_b2_cases(id,cycle_id,owner,reviewer,kind,label,amount_xaf,due,state) values ('88888888-8888-4888-8888-000000000011','88888888-8888-4888-8888-000000000002','22222222-2222-4222-8222-222222222222','77777777-7777-4777-8777-777777777777','loan','Fixture loan',250,'2026-01-01','closed');
update public.cz_b2_cases set duration_months=6,contract_version='fixture-v1',loan_conditions='synthetic terms',loan_cost_xaf=15,loan_commission_xaf=5,recovery_terms='synthetic recovery' where id='88888888-8888-4888-8888-000000000011';
insert into public.cz_b2_case_schedule(id,case_id,due,amount_xaf) values ('88888888-8888-4888-8888-000000000012','88888888-8888-4888-8888-000000000011','2026-01-01',250);
insert into public.cz_b2_case_events(schedule_id,actor,amount_xaf,state,verifier,verified_at) values ('88888888-8888-4888-8888-000000000012','22222222-2222-4222-8222-222222222222',250,'confirmed','77777777-7777-4777-8777-777777777777',now());
insert into public.cz_b2_cases(id,cycle_id,owner,reviewer,kind,label,amount_xaf,due,state,category,goal_partner,goal_partner_role,goal_partner_state,goal_access_rule,goal_withdrawal_rule) values('88888888-8888-4888-8888-000000000097','88888888-8888-4888-8888-000000000002','22222222-2222-4222-8222-222222222222','77777777-7777-4777-8777-777777777777','goal','Synthetic collective goal',100,'2026-01-01','closed','collective','11111111-1111-4111-8111-111111111111','both','accepted','synthetic access','synthetic no withdrawal');
insert into public.cz_b2_case_schedule(case_id,due,amount_xaf,contributor) values('88888888-8888-4888-8888-000000000097','2026-01-01',100,'11111111-1111-4111-8111-111111111111');
insert into public.cz_b2_cases(id,cycle_id,owner,reviewer,second_reviewer,kind,label,amount_xaf,due,state,solidarity_category,first_decision,second_decision,first_amount_xaf,second_amount_xaf,appeal_at,appeal_first_amount,appeal_second_amount,appeal_resolved_at,aid_amount_xaf) values('88888888-8888-4888-8888-000000000098','88888888-8888-4888-8888-000000000002','22222222-2222-4222-8222-222222222222','77777777-7777-4777-8777-777777777777','11111111-1111-4111-8111-111111111111','solidarity','Demande confidentielle',100,'2026-01-01','closed','other','recorded','refused',100,0,now(),0,0,now(),0);
insert into public.cz_b2_guarantors(case_id,member_id,state,decided_at) values ('88888888-8888-4888-8888-000000000011','11111111-1111-4111-8111-111111111111','consented',now());
-- Synthetic evidence metadata only: no actual file or Storage restoration asserted.
insert into public.cz_b2_evidence(declaration_id,owner,object_key,mime,bytes,sha256,request_id) values ('88888888-8888-4888-8888-000000000006','22222222-2222-4222-8222-222222222222','88888888-8888-4888-8888-000000000001/88888888-8888-4888-8888-000000000006/88888888-8888-4888-8888-000000000013','application/pdf',5,repeat('f',64),'88888888-8888-4888-8888-000000000014');
insert into public.cz_b2_closure_reports(cycle_id,requested_by,approved_by,rules_version,report) values ('88888888-8888-4888-8888-000000000002','11111111-1111-4111-8111-111111111111','77777777-7777-4777-8777-777777777777',1,'{"expected_xaf":1000,"declared_xaf":1000,"confirmed_xaf":1000,"reconciled_xaf":1000,"turns_remitted":2,"custody":false}');

-- Separate synthetic grouped-payment fixture, not a live operation.
insert into public.cz_b2_cycles(id,group_id,label,mode,state,rules_version,unit_xaf,due) values ('88888888-8888-4888-8888-000000000015','88888888-8888-4888-8888-000000000001','Grouped fixture','fixed','open',1,200,'2027-01-01');
update public.cz_b2_cycles set recurrence='monthly',calendar_anchor='2026-01-01',nominal_due='2026-01-01',due='2026-01-02',calendar_exception_reason='synthetic calendar adjustment',calendar_exception_by='11111111-1111-4111-8111-111111111111',calendar_exception_at=now() where id='88888888-8888-4888-8888-000000000002';
insert into public.cz_b2_cycles(id,group_id,label,mode,state,rules_version,unit_xaf,due,recurrence,calendar_anchor,previous_cycle_id) values('88888888-8888-4888-8888-000000000099','88888888-8888-4888-8888-000000000001','Synthetic next draft','negotiated','draft',1,500,'2026-02-01','monthly','2026-01-01','88888888-8888-4888-8888-000000000002');
insert into public.cz_b2_parts(cycle_id,member_id,parts,unit_override_xaf,due_override) values ('88888888-8888-4888-8888-000000000015','11111111-1111-4111-8111-111111111111',2,250,'2027-02-01');
insert into public.cz_b2_obligations(id,cycle_id,member_id,part_no,amount_xaf,due,kind) values ('88888888-8888-4888-8888-000000000016','88888888-8888-4888-8888-000000000015','11111111-1111-4111-8111-111111111111',1,250,'2027-02-01','variable'),('88888888-8888-4888-8888-000000000017','88888888-8888-4888-8888-000000000015','11111111-1111-4111-8111-111111111111',2,250,'2027-02-01','variable');
insert into public.cz_b2_payment_batches(id,cycle_id,actor,amount_xaf,method,reference_hash,reference_mask) values ('88888888-8888-4888-8888-000000000018','88888888-8888-4888-8888-000000000015','11111111-1111-4111-8111-111111111111',300,'cash',repeat('c',64),'0003');
insert into public.cz_b2_declarations(obligation_id,actor,amount_xaf,method,reference_hash,reference_mask,batch_id) values ('88888888-8888-4888-8888-000000000016','11111111-1111-4111-8111-111111111111',150,'cash',repeat('c',64),'0003','88888888-8888-4888-8888-000000000018'),('88888888-8888-4888-8888-000000000017','11111111-1111-4111-8111-111111111111',150,'cash',repeat('c',64),'0003','88888888-8888-4888-8888-000000000018');
update public.cz_b2_cycles set declaration_expiry_days=3 where id='88888888-8888-4888-8888-000000000015';
update public.cz_b2_declarations set state='expired',expired_by='77777777-7777-4777-8777-777777777777',expired_at=now(),expiry_note='synthetic expiry' where obligation_id='88888888-8888-4888-8888-000000000016' and batch_id='88888888-8888-4888-8888-000000000018';
insert into public.cz_b2_cashboxes(id,cycle_id,label,kind,responsible) values ('88888888-8888-4888-8888-000000000019','88888888-8888-4888-8888-000000000015','Synthetic cash','ordinary','11111111-1111-4111-8111-111111111111');
insert into public.cz_b2_cash_movements(id,cashbox_id,kind,direction,amount_xaf,actor,approved_by,state,note,entry_date,decided_at) values ('88888888-8888-4888-8888-000000000020','88888888-8888-4888-8888-000000000019','advance','in',500,'11111111-1111-4111-8111-111111111111','77777777-7777-4777-8777-777777777777','confirmed','fixture','2026-01-01',now());
insert into public.cz_b2_cash_counts(cashbox_id,actor,verified_by,expected_xaf,observed_xaf,state,note,count_date,verified_at) values ('88888888-8888-4888-8888-000000000019','11111111-1111-4111-8111-111111111111','77777777-7777-4777-8777-777777777777',500,500,'matched','fixture','2026-01-01',now());
insert into public.cz_b2_cash_periods(cashbox_id,kind,from_date,through_date,requested_by,approved_by,state,report,closed_at) values ('88888888-8888-4888-8888-000000000019','day','2026-01-01','2026-01-01','11111111-1111-4111-8111-111111111111','77777777-7777-4777-8777-777777777777','closed','{"documented_balance_xaf":500,"custody":false}',now());
insert into public.cz_b2_obligations(id,cycle_id,member_id,part_no,amount_xaf,due,kind,label) values ('88888888-8888-4888-8888-000000000021','88888888-8888-4888-8888-000000000015','11111111-1111-4111-8111-111111111111',101,50,'2026-01-01','special','Synthetic special contribution');
insert into public.cz_b2_reminder_reads(obligation_id,member_id,stage) values ('88888888-8888-4888-8888-000000000021','11111111-1111-4111-8111-111111111111','overdue');
insert into public.cz_b2_holiday_calendars(year,revision,official_source,confirmed_dates) values(2030,1,'SYNTHETIC RESTORE FIXTURE ONLY',array[date '2030-03-01',date '2030-06-01']);
create table public.other_app_sentinel(secret text);
insert into public.other_app_sentinel values ('synthetic-not-for-cotiz');
SQL
# Snapshot only explicitly scoped COTIZ relations. No cross-application data.
pg_dump -d cotiz_backup_source --format=custom --data-only --table='public.cz_b1_*' --table='public.cz_b2_*' --no-owner --no-acl -f "$tmp/raw.dump"
pg_restore --list "$tmp/raw.dump" > "$tmp/toc"
if grep -Eq 'other_app_sentinel|TABLE DATA auth |TABLE DATA storage ' "$tmp/toc"; then exit 1; fi
test "$(grep -c 'TABLE DATA public cz_b1_' "$tmp/toc")" = 21
test "$(grep -c 'TABLE DATA public cz_b2_' "$tmp/toc")" = 29
node "$0".cjs "$tmp"
# Restore data before installing capacity trigger; FKs remain enabled. Historic suspended memberships must survive.
pg_restore -d cotiz_backup_target --data-only --exit-on-error --no-owner --no-acl "$tmp/restored.dump"
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_target -f "$base/capacity-and-suspended-history.sql"
psql -X -v ON_ERROR_STOP=1 -d cotiz_backup_target -f "$base/mandate-integrity.sql"
# Compare full deterministic row digests BEFORE security invalidation.
for d in cotiz_backup_source cotiz_backup_target; do
 psql -XAt -v ON_ERROR_STOP=1 -d "$d" <<'SQL' > "$tmp/$d.digest"
select format('select %L || '':'' || md5(coalesce(string_agg(to_jsonb(t)::text,'','' order by to_jsonb(t)::text),'''')) from public.%I t;',tablename,tablename) from pg_tables where schemaname='public' and (tablename like 'cz_b1_%' or tablename like 'cz_b2_%') order by tablename
\gexec
SQL
done
cmp "$tmp/cotiz_backup_source.digest" "$tmp/cotiz_backup_target.digest"
test "$(wc -l < "$tmp/cotiz_backup_target.digest")" = 50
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
 if (select count(*) from public.cz_b1_memberships where active)<>5 or (select count(*) from public.cz_b1_audit)<>1 then raise exception 'history lost'; end if;
 if (select count(*) from storage.buckets where id in ('cotiz-kyc-private','cotiz-avatar-private') and not public)<>2 then raise exception 'storage configuration'; end if;
 if not exists(select 1 from pg_trigger where tgname='cz_b1_capacity_guard' and tgenabled='O') then raise exception 'capacity guard missing'; end if;
 if has_table_privilege('service_role','public.cz_b1_audit','UPDATE,DELETE,TRUNCATE') then raise exception 'mutable audit'; end if;
 if (select count(*) from pg_tables where schemaname='public' and tablename like 'cz_b2_%' and rowsecurity)<>29 then raise exception 'B2 RLS';end if;
 if (select count(*) from public.cz_b2_holiday_calendars where year=2030 and revision=1 and official_source='SYNTHETIC RESTORE FIXTURE ONLY')<>1 or has_table_privilege('service_role','public.cz_b2_holiday_calendars','INSERT,UPDATE,DELETE,TRUNCATE') then raise exception 'calendar revision integrity';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'cz_b2_%' and c.relkind='r' and (has_table_privilege('anon',c.oid,'SELECT') or has_table_privilege('authenticated',c.oid,'SELECT'))) then raise exception 'B2 client privilege';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('cz_b2_ledger','cz_b2_discrepancy_events','cz_b2_evidence','cz_b2_closure_reports','cz_b2_payment_batches','cz_b2_reminder_reads') and (has_table_privilege('service_role',c.oid,'UPDATE') or has_table_privilege('service_role',c.oid,'DELETE') or has_table_privilege('service_role',c.oid,'TRUNCATE'))) then raise exception 'B2 mutable register';end if;
 if (select sum(amount_xaf) from public.cz_b2_ledger)<>1000 or (select count(*) from public.cz_b2_closure_reports where report->>'custody'='false' and report->>'declared_xaf'='1000')<>1 then raise exception 'B2 archive lost';end if;
 if not exists(select 1 from storage.buckets where id='cotiz-b2-proof-private' and not public) then raise exception 'B2 Storage ACL';end if;
 if (select count(*) from public.cz_b2_declarations where contest_note='synthetic contest' and contest_resolution_note='synthetic reopened' and contest_at is not null and contest_resolved_at is not null)<>1 or (select count(*) from public.cz_b2_turns where deferral_state='approved' and deferral_date='2026-01-01' and deferral_requested_by<>deferral_reviewed_by)<>1 then raise exception 'B2 dispute or deferral history lost';end if;
 if (select count(*) from public.cz_b2_discrepancy_events where kind='plan' and severity='high' and assignee=actor and due='2026-01-01')<>1 then raise exception 'B2 discrepancy assignment lost';end if;
 if (select count(*) from public.cz_b2_cycles where id='88888888-8888-4888-8888-000000000002' and nominal_due='2026-01-01' and due='2026-01-02' and calendar_exception_reason='synthetic calendar adjustment' and calendar_exception_by is not null and calendar_exception_at is not null)<>1 then raise exception 'B2 calendar exception lost';end if;
 if (select count(*) from public.cz_b2_cycles where id='88888888-8888-4888-8888-000000000099' and state='draft' and recurrence='monthly' and calendar_anchor='2026-01-01' and previous_cycle_id='88888888-8888-4888-8888-000000000002' and due='2026-02-01')<>1 then raise exception 'B2 recurring calendar lost';end if;
 if (select count(*) from public.cz_b2_cases k join public.cz_b2_case_schedule q on q.case_id=k.id where k.kind='goal' and k.goal_partner_state='accepted' and k.goal_partner=q.contributor and k.goal_partner_role='both' and k.goal_withdrawal_rule='synthetic no withdrawal')<>1 then raise exception 'B2 goal participation lost';end if;
 if (select count(*) from public.cz_b2_cases where kind='solidarity' and solidarity_category='other' and first_decision='recorded' and second_decision='refused' and appeal_first_amount=0 and appeal_second_amount=0 and appeal_resolved_at is not null)<>1 then raise exception 'B2 solidarity appeal history lost';end if;
 if (select count(*) from public.cz_b2_declarations where state='expired' and expired_by='77777777-7777-4777-8777-777777777777' and expired_at is not null and expiry_note='synthetic expiry')<>1 or (select declaration_expiry_days from public.cz_b2_cycles where id='88888888-8888-4888-8888-000000000015')<>3 then raise exception 'B2 expiry policy or history lost';end if;
 if (select count(*) from public.cz_b2_evidence)<>1 then raise exception 'B2 metadata lost';end if;
 if (select count(*) from public.cz_b2_cases where kind='loan' and duration_months=6 and contract_version='fixture-v1' and loan_conditions='synthetic terms' and loan_cost_xaf=15 and loan_commission_xaf=5 and recovery_terms='synthetic recovery')<>1 then raise exception 'B2 loan metadata lost';end if;
 if (select count(*) from public.cz_b2_payment_batches)<>1 or (select sum(amount_xaf) from public.cz_b2_declarations where batch_id='88888888-8888-4888-8888-000000000018')<>300 then raise exception 'B2 grouped allocation lost';end if;
 if (select count(*) from public.cz_b2_obligations where kind='variable' and amount_xaf=250)<>2 then raise exception 'B2 variable obligation lost';end if;
 if (select count(*) from public.cz_b2_cash_periods where state='closed' and report->>'documented_balance_xaf'='500')<>1 or (select sum(amount_xaf) from public.cz_b2_cash_movements where state='confirmed')<>500 or (select count(*) from public.cz_b2_cash_counts where state='matched' and expected_xaf=observed_xaf)<>1 then raise exception 'B2 cash archive lost';end if;
 if (select count(*) from public.cz_b2_reminder_reads where stage='overdue' and obligation_id='88888888-8888-4888-8888-000000000021')<>1 or (select count(*) from public.cz_b2_obligations where id='88888888-8888-4888-8888-000000000021' and kind='special')<>1 then raise exception 'B2 reminder history lost';end if;
end $$;
commit;
SQL
echo COTIZ_B1_B2_SQL_RESTORE_PASS_50_TABLES
