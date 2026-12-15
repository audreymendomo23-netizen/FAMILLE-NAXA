#!/usr/bin/env bash
export PGPASSWORD=test
set -euo pipefail
[[ ${ANDROID_SERIAL:-} =~ ^emulator-[0-9]+$ ]]
adb install -r /tmp/bootik-apks/debug/bootik-debug.apk
adb install -r -t /tmp/bootik-apks/androidTest/debug/bootik-debug-androidTest.apk
adb reverse tcp:18443 tcp:18443
export BOOTIK_B2B_CONNECTED=1 BOOTIK_B2B_CERT="$RUNNER_TEMP/bootik-b2b.crt" BOOTIK_B2B_KEY="$RUNNER_TEMP/bootik-b2b.key"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' -keyout "$BOOTIK_B2B_KEY" -out "$BOOTIK_B2B_CERT" 2>/dev/null
export NODE_EXTRA_CA_CERTS="$BOOTIK_B2B_CERT"
psql -h localhost -U postgres -v ON_ERROR_STOP=1 -f docs/bootik-n0/edge-throttle.sql
psql -h localhost -U postgres -v ON_ERROR_STOP=1 -f docs/bootik-n0/fixed-rpc-v7/v6-baseline.fixture.sql
psql -h localhost -U postgres -v ON_ERROR_STOP=1 -f docs/bootik-n0/b2b-delivery-documents.candidate.sql
psql -h localhost -U postgres -v ON_ERROR_STOP=1 -c "create role f01_authenticator login noinherit password 'test-only'; grant anon, authenticated, service_role to f01_authenticator;"
export F01_JWT_SECRET="$(openssl rand -hex 32)"
echo "::add-mask::$F01_JWT_SECRET"
docker run --rm -d --name bootik-f01-postgrest --network host -e PGRST_DB_URI=postgres://f01_authenticator:test-only@127.0.0.1:5432/postgres -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$F01_JWT_SECRET" postgrest/postgrest:v16.7
trap 'docker rm -f bootik-f01-postgrest >/dev/null 2>&1 || true; adb reverse --remove tcp:18443 >/dev/null 2>&1 || true; rm -f "$BOOTIK_B2B_KEY" "$BOOTIK_B2B_CERT"' EXIT
for i in $(seq 1 40); do if curl -fsS http://127.0.0.1:3000/ >/dev/null; then break; fi; sleep 1; done
cp docs/bootik-n0/fixed-rpc-v7/http.test.mjs "$RUNNER_TEMP/bootik-fixed-rpc/http.test.mjs"
cp docs/bootik-n0/fixed-rpc-v7/my-naxa-android-rehearsal.mjs "$RUNNER_TEMP/bootik-fixed-rpc/my-naxa-android-rehearsal.mjs"
cd "$RUNNER_TEMP/bootik-fixed-rpc"
node --test http.test.mjs
