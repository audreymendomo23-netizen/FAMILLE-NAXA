#!/usr/bin/env bash
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true
set -a
source "$RUNNER_TEMP/cotiz-local.env"
set +a
case "$DB_URL" in postgresql://*127.0.0.1:*|postgresql://*localhost:*) ;; *) exit 1;; esac
case "$API_URL" in http://127.0.0.1:*|http://localhost:*) ;; *) exit 1;; esac
LAB="$RUNNER_TEMP/cotiz-lab"
export COTIZ_TLS_KEY="$RUNNER_TEMP/cotiz-ci.key" COTIZ_TLS_CERT="$RUNNER_TEMP/cotiz-ci.crt"
node "$GITHUB_WORKSPACE/docs/cotiz/b1/qualification-native-live/proxy.cjs" > "$RUNNER_TEMP/cotiz-native-proxy.log" 2>&1 &
proxy=$!
trap 'kill "$proxy" 2>/dev/null || true; adb reverse --remove tcp:4443 >/dev/null 2>&1 || true' EXIT
for i in $(seq 1 25); do if grep -q COTIZ_NATIVE_LOCAL_PROXY_READY "$RUNNER_TEMP/cotiz-native-proxy.log"; then break; fi; sleep 1; done
grep -q COTIZ_NATIVE_LOCAL_PROXY_READY "$RUNNER_TEMP/cotiz-native-proxy.log"
adb reverse tcp:4443 tcp:4443
# Synthetic verification only, never a real identity/phone proof. Do not print Auth tokens.
node -e 'const c=require("node:crypto");process.stdout.write(JSON.stringify({action:"register",request_id:c.randomUUID(),payload:{phone:"+237000000202",password:"Cotiz-fixture-only-123!",name:"Fixture Room",device_id:c.randomUUID(),device_label:"Fixture bootstrap",accept_terms:true,terms_version:"fixture-b1"}}))' | curl --silent --show-error --fail --cacert "$COTIZ_TLS_CERT" -H 'Content-Type: application/json' --data-binary @- https://127.0.0.1:4443/gateway > "$RUNNER_TEMP/cotiz-room-bootstrap.json"
node -e 'const fs=require("node:fs"),assert=require("node:assert/strict");const r=JSON.parse(fs.readFileSync(process.argv[1]));assert(r.access_token&&r.refresh_token)' "$RUNNER_TEMP/cotiz-room-bootstrap.json"
rm -f "$RUNNER_TEMP/cotiz-room-bootstrap.json"
psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
update public.cz_b1_profiles set verified=true,phone_verified=true where phone='+237000000202';
update public.cz_b1_devices set revoked_at=now() where member_id=(select id from public.cz_b1_profiles where phone='+237000000202');
SQL
# A separate synthetic member keeps the UI form proof independent from the Room assertions.
node -e 'const c=require("node:crypto");process.stdout.write(JSON.stringify({action:"register",request_id:c.randomUUID(),payload:{phone:"+237000000203",password:"Cotiz-fixture-only-123!",name:"Fixture Native Form",device_id:c.randomUUID(),device_label:"Fixture bootstrap",accept_terms:true,terms_version:"fixture-b1"}}))' | curl --silent --show-error --fail --cacert "$COTIZ_TLS_CERT" -H 'Content-Type: application/json' --data-binary @- https://127.0.0.1:4443/gateway > "$RUNNER_TEMP/cotiz-form-bootstrap.json"
rm -f "$RUNNER_TEMP/cotiz-form-bootstrap.json"
psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
update public.cz_b1_profiles set verified=true,phone_verified=true where phone='+237000000203';
update public.cz_b1_devices set revoked_at=now() where member_id=(select id from public.cz_b1_profiles where phone='+237000000203');
SQL
# Independent synthetic QR owner; no real KYC is asserted.
node -e 'const c=require("node:crypto");process.stdout.write(JSON.stringify({action:"register",request_id:c.randomUUID(),payload:{phone:"+237000000204",password:"Cotiz-fixture-only-123!",name:"Fixture QR owner",device_id:c.randomUUID(),accept_terms:true,terms_version:"fixture-b1"}}))' | curl --silent --show-error --fail --cacert "$COTIZ_TLS_CERT" -H 'Content-Type: application/json' --data-binary @- https://127.0.0.1:4443/gateway > "$RUNNER_TEMP/cotiz-qr-bootstrap.json"
rm -f "$RUNNER_TEMP/cotiz-qr-bootstrap.json"
psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
update public.cz_b1_profiles set verified=true,phone_verified=true where phone='+237000000204';
update public.cz_b1_devices set revoked_at=now() where member_id=(select id from public.cz_b1_profiles where phone='+237000000204');
SQL
gradle -p "$LAB" --no-daemon -PcotizB1Endpoint=https://127.0.0.1:4443/gateway -PcotizTermsVersion=fixture-b1 -Pandroid.testInstrumentationRunnerArguments.class=cm.naxa.cotiz.B1NativeLiveTest,cm.naxa.cotiz.B1NativeRoomLiveTest,cm.naxa.cotiz.B1NativeDraftUiTest,cm.naxa.cotiz.B1NativeQrLiveTest :cotiz:connectedDebugAndroidTest
# The UI clears the session immediately; allow the asynchronous revocation request to finish.
for i in $(seq 1 15); do
  if [ "$(psql "$DB_URL" -XAt -c "select count(*) from public.cz_b1_devices d join public.cz_b1_profiles p on p.id=d.member_id where p.phone='+237000000201' and d.revoked_at is null")" = 0 ]; then break; fi
  sleep 1
done
psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $$ declare u uuid; begin
 select id into u from public.cz_b1_profiles where phone='+237000000201' and name='Fixture Native Updated' and not verified;
 if u is null then raise exception 'native profile missing'; end if;
 if (select count(*) from public.cz_b1_kyc where member_id=u and state='draft')<>1 then raise exception 'native draft missing'; end if;
 if (select count(*) from public.cz_b1_devices where member_id=u)<2 then raise exception 'native session persistence missing'; end if;
 if exists(select 1 from public.cz_b1_devices where member_id=u and revoked_at is null) then raise exception 'logout not revoked'; end if;
 if exists(select 1 from storage.objects where bucket_id in ('cotiz-kyc-private','cotiz-avatar-private')) then raise exception 'unexpected storage'; end if;
end $$;
SQL
echo COTIZ_NATIVE_REAL_AUTH_PROFILE_DRAFT_RELOGIN_PASS
psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $room_assert$ declare u uuid; begin
 select id into u from public.cz_b1_profiles where phone='+237000000202';
 if (select count(*) from public.cz_b1_groups where creator=u and dossier->>'name'='Fixture server version' and version=2)<>1 then raise exception 'room server state incorrect';end if;
 if (select count(*) from public.cz_b1_receipts where actor=u and action='group_draft')<>1 then raise exception 'room draft receipt not unique';end if;
 if exists(select 1 from public.cz_b1_devices where member_id=u and revoked_at is null) then raise exception 'room logout missing';end if;
end $room_assert$;
SQL
echo COTIZ_NATIVE_ROOM_REAL_REPLAY_CONFLICT_PASS


psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $form_assert$ declare u uuid; begin
 select id into u from public.cz_b1_profiles where phone='+237000000203';
 if (select count(*) from public.cz_b1_groups where creator=u and dossier->>'name'='Fixture Native local form' and state='draft')<>1 then raise exception 'native form draft missing or duplicated';end if;
 if (select count(*) from public.cz_b1_receipts where actor=u and action='group_draft')<>1 then raise exception 'native form receipt not unique';end if;
end $form_assert$;
SQL
echo COTIZ_B1_NATIVE_REAL_FORM_LOCAL_DRAFT_SYNC_PASS

psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $qr_assert$ declare u uuid; begin
 select id into u from public.cz_b1_profiles where phone='+237000000204';
 if (select count(*) from public.cz_b1_shares where owner_id=u and revoked_at is not null and attributes=array['verified']::text[])<>1 then raise exception 'QR selective revocation not persisted';end if;
end $qr_assert$;
SQL
echo COTIZ_B1_NATIVE_QR_REAL_DECODE_REVOKE_PASS
