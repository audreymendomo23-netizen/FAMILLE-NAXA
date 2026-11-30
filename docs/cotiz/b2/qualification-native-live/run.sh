#!/usr/bin/env bash
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true
set -a
source "$RUNNER_TEMP/cotiz-local.env"
set +a
case "$DB_URL" in postgresql://*127.0.0.1:*|postgresql://*localhost:*) ;; *) exit 1;; esac
case "$API_URL" in http://127.0.0.1:*|http://localhost:*) ;; *) exit 1;; esac
LAB="$RUNNER_TEMP/cotiz-lab"
# Require a stable boot and package manager, not merely the emulator-runner's boot flag.
# Reconnect only before instrumentation; never replay a partly executed financial test.
adb_ready() {
  local i stable=0
  for i in $(seq 1 30); do
    if [ "$(timeout 5s adb get-state 2>/dev/null || true)" = device ] &&
       [ "$(timeout 5s adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)" = 1 ] &&
       timeout 5s adb shell pm path android 2>/dev/null | grep -q '^package:'; then
      stable=$((stable+1))
      if [ "$stable" -ge 3 ]; then echo COTIZ_NATIVE_ADB_READY; return 0; fi
    else
      stable=0
      timeout 5s adb reconnect offline >/dev/null 2>&1 || true
    fi
    sleep 2
  done
  echo '::error::COTIZ_NATIVE_ADB_NOT_READY'
  adb devices -l || true
  free -m || true
  return 1
}
adb_ready
export COTIZ_TLS_KEY="$RUNNER_TEMP/cotiz-ci.key" COTIZ_TLS_CERT="$RUNNER_TEMP/cotiz-ci.crt"
node "$GITHUB_WORKSPACE/docs/cotiz/b1/qualification-native-live/proxy.cjs" > "$RUNNER_TEMP/cotiz-native-proxy.log" 2>&1 &
proxy=$!
trap 'kill "$proxy" 2>/dev/null || true; adb reverse --remove tcp:4443 >/dev/null 2>&1 || true' EXIT
for i in $(seq 1 25); do if grep -q COTIZ_NATIVE_LOCAL_PROXY_READY "$RUNNER_TEMP/cotiz-native-proxy.log"; then break; fi; sleep 1; done
grep -q COTIZ_NATIVE_LOCAL_PROXY_READY "$RUNNER_TEMP/cotiz-native-proxy.log"
adb reverse tcp:4443 tcp:4443
# Only synthetic identities in the disposable local stack.
for number in 211 212 213; do
 node -e 'const c=require("node:crypto");const n=process.argv[1];process.stdout.write(JSON.stringify({action:"register",request_id:c.randomUUID(),payload:{phone:"+237000000"+n,password:"Cotiz-fixture-only-123!",name:"Fixture finance "+n,device_id:c.randomUUID(),device_label:"Fixture bootstrap",accept_terms:true,terms_version:"fixture-b1"}}))' "$number" | curl --silent --show-error --fail --cacert "$COTIZ_TLS_CERT" -H 'Content-Type: application/json' --data-binary @- https://127.0.0.1:4443/gateway > "$RUNNER_TEMP/cotiz-finance-bootstrap.json"
 node -e 'const r=require(process.argv[1]);if(!r.access_token)process.exit(1)' "$RUNNER_TEMP/cotiz-finance-bootstrap.json"
 rm -f "$RUNNER_TEMP/cotiz-finance-bootstrap.json"
done
psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
update public.cz_b1_profiles set verified=true,phone_verified=true,organizer=(phone='+237000000212') where phone in ('+237000000211','+237000000212','+237000000213');
update public.cz_b1_devices set revoked_at=now() where member_id in (select id from public.cz_b1_profiles where phone in ('+237000000211','+237000000212','+237000000213'));
-- Preloaded approved cycle fixture; the test qualifies interactions after this point, not group approval.
do $fixture$ declare m uuid; o uuid; r uuid; begin
 select id into strict m from public.cz_b1_profiles where phone='+237000000211';
 select id into strict o from public.cz_b1_profiles where phone='+237000000212';
 select id into strict r from public.cz_b1_profiles where phone='+237000000213';
 insert into public.cz_b1_groups(id,creator,dossier,state) values('90000000-0000-4000-8000-000000000001',o,'{"name":"Native Finance Fixture","capacity_max":3,"visibility":"private","rules":"COTIZ:B2:sms_mtn=237000000901"}','active');
 insert into public.cz_b1_memberships values('90000000-0000-4000-8000-000000000001',m,true),('90000000-0000-4000-8000-000000000001',o,true),('90000000-0000-4000-8000-000000000001',r,true);
 insert into public.cz_b1_mandates(group_id,member_id,role,state) values('90000000-0000-4000-8000-000000000001',r,'controller','pending');
 update public.cz_b1_mandates set state='accepted' where group_id='90000000-0000-4000-8000-000000000001' and member_id=r;
 insert into public.cz_b2_cycles(id,group_id,label,mode,state,rules_version,unit_xaf,due,plan_approved_by,plan_approved_at) values('90000000-0000-4000-8000-000000000002','90000000-0000-4000-8000-000000000001','Native Finance Cycle','fixed','open',1,500,'2027-01-01',r,now());
 insert into public.cz_b2_parts values('90000000-0000-4000-8000-000000000002',m,1);
 insert into public.cz_b2_obligations(id,cycle_id,member_id,part_no,amount_xaf,due) values('90000000-0000-4000-8000-000000000003','90000000-0000-4000-8000-000000000002',m,1,500,(now() at time zone 'Africa/Douala')::date-3);
 insert into public.cz_b2_obligations(id,cycle_id,member_id,part_no,amount_xaf,due,kind,label) values
 ('90000000-0000-4000-8000-000000000005','90000000-0000-4000-8000-000000000002',m,101,100,(now() at time zone 'Africa/Douala')::date,'special','Fixture échéance'),
 ('90000000-0000-4000-8000-000000000006','90000000-0000-4000-8000-000000000002',m,102,100,(now() at time zone 'Africa/Douala')::date+1,'special','Fixture prochaine'),
 ('90000000-0000-4000-8000-000000000007','90000000-0000-4000-8000-000000000002',r,103,100,(now() at time zone 'Africa/Douala')::date-2,'special','Fixture étrangère');
 update public.cz_b2_cycles set reminder_days=3 where id='90000000-0000-4000-8000-000000000002';
 insert into public.cz_b2_turns(id,cycle_id,position,member_id,part_no) values('90000000-0000-4000-8000-000000000004','90000000-0000-4000-8000-000000000002',1,m,1);
 if current_setting('server_version_num')::int<170000 then raise exception 'unexpected database';end if;
 insert into public.cz_b1_groups(id,creator,dossier,state) values('90000000-0000-4000-8000-000000000011',o,'{"name":"Native DRAW Fixture","capacity_max":3,"visibility":"private","beneficiary_method":"random"}','active');
 insert into public.cz_b1_memberships values('90000000-0000-4000-8000-000000000011',m,true),('90000000-0000-4000-8000-000000000011',o,true),('90000000-0000-4000-8000-000000000011',r,true);
 insert into public.cz_b1_mandates(group_id,member_id,role,state) values('90000000-0000-4000-8000-000000000011',r,'controller','pending');
 update public.cz_b1_mandates set state='accepted' where group_id='90000000-0000-4000-8000-000000000011' and member_id=r;
 insert into public.cz_b2_cycles(id,group_id,label,mode,state,rules_version,unit_xaf,due) values('90000000-0000-4000-8000-000000000012','90000000-0000-4000-8000-000000000011','Native DRAW Cycle','random','draft',1,100,'2027-01-01');
 insert into public.cz_b2_parts(cycle_id,member_id,parts) values('90000000-0000-4000-8000-000000000012',m,2),('90000000-0000-4000-8000-000000000012',r,1);
end $fixture$;
SQL
# Recheck after fixture creation and restore the reverse mapping in case ADB reconnected.
adb_ready
adb reverse tcp:4443 tcp:4443
adb reverse --list | grep -F 'tcp:4443 tcp:4443'
if [ "${COTIZ_DRAW_ONLY:-0}" = 1 ]; then
 if ! gradle -p "$LAB" --no-daemon --max-workers=2 -PcotizB1Endpoint=https://127.0.0.1:4443/gateway -PcotizTermsVersion=fixture-b1 -Pandroid.testInstrumentationRunnerArguments.class=cm.naxa.cotiz.DrawNativeLiveTest :cotiz:connectedDebugAndroidTest; then
  python3 - "$LAB/apps/android/cotiz/build/outputs/androidTest-results" <<'PY'
import pathlib,sys,xml.etree.ElementTree as ET
for p in pathlib.Path(sys.argv[1]).rglob('TEST-*.xml'):
    for f in ET.parse(p).getroot().iter('failure'):
        print('DRAW_NATIVE_FIXTURE_FAILURE',f.get('type',''),f.get('message',''))
        for line in (f.text or '').splitlines():
            if 'DrawNativeLiveTest.kt:' in line: print(line)
PY
  exit 1
 fi
 psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $$begin
 if (select draw_record->>'state' from public.cz_b2_cycles where id='90000000-0000-4000-8000-000000000012') is distinct from 'official' then raise exception 'native official missing';end if;
 if (select count(*) from public.cz_b2_turns where cycle_id='90000000-0000-4000-8000-000000000012')<>3 then raise exception 'native turns missing';end if;
 if (select jsonb_array_length(draw_record->'contests') from public.cz_b2_cycles where id='90000000-0000-4000-8000-000000000012')<>1 then raise exception 'native contest missing';end if;
end $$;
SQL
 echo COTIZ_DRAW_NATIVE_REAL_THREE_ACTORS_MINUTES_PASS
 exit 0
fi
if ! gradle -p "$LAB" --no-daemon --max-workers=2 -PcotizB1Endpoint=https://127.0.0.1:4443/gateway -PcotizTermsVersion=fixture-b1 -Pandroid.testInstrumentationRunnerArguments.class=cm.naxa.cotiz.B2NativeLiveTest :cotiz:connectedDebugAndroidTest; then
  echo '::error::COTIZ_NATIVE_CONNECTED_TEST_FAILED'
  adb devices -l || true
  free -m || true
  exit 1
fi
for i in $(seq 1 15); do
 if [ "$(psql "$DB_URL" -XAt -c "select count(*) from public.cz_b1_devices where revoked_at is null")" = 0 ]; then break; fi
 sleep 1
done
psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $assert$ begin
 if (select count(*) from public.cz_b2_declarations where obligation_id='90000000-0000-4000-8000-000000000003' and amount_xaf=200 and state='confirmed' and actor<>verifier)<>1 then raise exception 'native declaration missing';end if;
 if (select count(*) from public.cz_b2_declarations where obligation_id='90000000-0000-4000-8000-000000000003' and contest_at is not null and contest_resolved_at is not null and contest_resolved_by<>actor and state='confirmed')<>1 then raise exception 'native dispute history missing';end if;
 if (select count(*) from public.cz_b2_turns where id='90000000-0000-4000-8000-000000000004' and deferral_state='approved' and deferral_requested_by<>deferral_reviewed_by and state='designated')<>1 then raise exception 'native deferral missing';end if;
 if (select count(*) from public.cz_b2_ledger where cycle_id='90000000-0000-4000-8000-000000000002' and amount_xaf=200 and kind='confirmation')<>1 then raise exception 'native ledger missing';end if;
 if (select count(*) from public.cz_b2_reconciliation where state='matched' and observed_xaf=200)<>1 then raise exception 'native reconciliation missing';end if;
 if (select count(*) from public.cz_b2_reminder_reads where obligation_id in ('90000000-0000-4000-8000-000000000003','90000000-0000-4000-8000-000000000005','90000000-0000-4000-8000-000000000006') and revision=0)<>3 then raise exception 'native reminder reads missing';end if;
 if exists(select 1 from public.cz_b2_reminder_reads where obligation_id='90000000-0000-4000-8000-000000000007') then raise exception 'foreign reminder read';end if;
 if (select count(*) from public.cz_b2_reminder_reads where obligation_id='90000000-0000-4000-8000-000000000003' and revision=1 and stage='overdue')<>1 then raise exception 'native reversal reminder revision missing';end if;
 if (select count(*) from public.cz_b2_declarations where obligation_id='90000000-0000-4000-8000-000000000003' and state='reversed' and amount_xaf=300)<>1 then raise exception 'native settlement reversal missing';end if;
 if (select count(*) from public.cz_b2_ledger where cycle_id='90000000-0000-4000-8000-000000000002' and amount_xaf=300 and kind in ('confirmation','reversal'))<>2 then raise exception 'native settlement ledger missing';end if;
 if (select count(*) from public.cz_b2_payment_batches where cycle_id='90000000-0000-4000-8000-000000000002' and amount_xaf=30)<>1 then raise exception 'native grouped batch missing';end if;
 if (select count(*) from public.cz_b2_declarations d join public.cz_b2_payment_batches b on b.id=d.batch_id where b.cycle_id='90000000-0000-4000-8000-000000000002' and b.amount_xaf=30 and d.state='declared')<>2 then raise exception 'native grouped allocations missing';end if;
 if (select count(*) from public.cz_b2_cases where cycle_id='90000000-0000-4000-8000-000000000002' and kind='solidarity' and label='Demande confidentielle' and state='disputed' and first_amount_xaf=300 and second_amount_xaf=200 and appeal_first_amount=100 and appeal_second_amount=150 and appeal_resolved_at is null and remittance_at is null)<>1 then raise exception 'native solidarity dispute missing';end if;
 if (select count(*) from public.cz_b2_payment_batches where cycle_id='90000000-0000-4000-8000-000000000002' and amount_xaf=23)<>1 then raise exception 'native offline batch missing or duplicated';end if;
 if (select count(*) from public.cz_b2_declarations where obligation_id='90000000-0000-4000-8000-000000000003' and amount_xaf=20 and method='mtn_momo' and state='confirmed' and sms_debit is not null and sms_credit is not null and sms_reconciled_at is not null and actor<>verifier and verifier<>sms_reconciled_by)<>1 then raise exception 'native SMS documentary reconciliation missing';end if;
 if exists(select 1 from public.cz_b1_devices where revoked_at is null) then raise exception 'sessions remain active';end if;
 if exists(select 1 from storage.objects where bucket_id in ('cotiz-kyc-private','cotiz-avatar-private','cotiz-b2-proof-private')) then raise exception 'unexpected document';end if;
end $assert$;
SQL
echo COTIZ_B2_NATIVE_REAL_UI_DECLARATION_AND_RECONCILIATION_PASS
echo COTIZ_B2_NATIVE_DISPUTE_AND_DEFERRAL_UI_PASS

echo COTIZ_B2_NATIVE_ARREARS_AND_THREE_PRIVATE_REMINDER_STAGES_PASS

echo COTIZ_B2_NATIVE_FULL_SETTLEMENT_REVERSAL_REMINDER_REVISION_PASS

echo COTIZ_B2_NATIVE_GROUPED_ALLOCATION_AND_SOLIDARITY_APPEAL_PASS

echo COTIZ_B2_NATIVE_ENCRYPTED_GROUPED_OFFLINE_PERSISTED_ONCE_PASS
echo COTIZ_B2_NATIVE_VOLUNTARY_SMS_AND_RECEIPT_PERIOD_PASS
