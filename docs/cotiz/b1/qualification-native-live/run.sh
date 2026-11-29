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
gradle -p "$LAB" --no-daemon -PcotizB1Endpoint=https://127.0.0.1:4443/gateway -PcotizTermsVersion=fixture-b1 -Pandroid.testInstrumentationRunnerArguments.class=cm.naxa.cotiz.B1NativeLiveTest :cotiz:connectedDebugAndroidTest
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
