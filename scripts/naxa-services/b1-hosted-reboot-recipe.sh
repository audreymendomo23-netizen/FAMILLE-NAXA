#!/usr/bin/env bash
set -euo pipefail
gradle --no-daemon :naxa-services:assembleDebug :naxa-services:assembleDebugAndroidTest
app="$(find apps/android/naxa-services/build/outputs/apk/debug -name '*.apk' -print -quit)"
testapk="$(find apps/android/naxa-services/build/outputs/apk/androidTest/debug -name '*.apk' -print -quit)"
test -s "$app"; test -s "$testapk"
adb install -r "$app"
adb install -r "$testapk"
run_phase() (
  local phase="$1"
  adb shell run-as cm.naxa.naxaservices mkdir -p files
  # Fallback cleanup on every phase exit, including instrumentation or input failure.
  trap 'adb shell run-as cm.naxa.naxaservices rm -f files/ns-b1-input.json >/dev/null 2>&1 || true' EXIT
  node -e 'process.stdout.write(JSON.stringify({login:process.env.NS_E2E_PROMOTER_LOGIN,password:process.env.NS_E2E_PROMOTER_PASSWORD}))' | adb shell -T 'run-as cm.naxa.naxaservices sh -c "umask 077; cat > files/ns-b1-input.json"'
  local log="$RUNNER_TEMP/ns-b1-native-$phase.log"
  if ! adb shell am instrument -w -r -e class cm.naxa.naxaservices.B1HostedRebootSessionTest -e nsPhase "$phase" cm.naxa.naxaservices.test/androidx.test.runner.AndroidJUnitRunner > "$log" 2>&1; then echo "B1_NATIVE_INSTRUMENTATION_FAILED $phase"; return 1; fi
  adb shell run-as cm.naxa.naxaservices rm -f files/ns-b1-input.json
  grep -q 'OK (1 test)' "$log" || { echo "B1_NATIVE_TEST_FAILED $phase"; return 1; }
  ! grep -qE 'FAILURES!!!|INSTRUMENTATION_FAILED|shortMsg=' "$log"
  grep -E '^B1_HOSTED_[A-Z_]+adb shell svc wifi enable
adb shell svc data enable
run_phase prepare
before="$(adb shell settings get global boot_count | tr -d '\r')"
[[ "$before" =~ ^[0-9]+$ ]]
adb shell svc wifi disable
adb shell svc data disable
adb reboot
adb wait-for-device
for i in $(seq 1 90); do
  if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then break; fi
  sleep 2
done
test "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1
after="$(adb shell settings get global boot_count | tr -d '\r')"
[[ "$after" =~ ^[0-9]+$ ]]; (( after > before ))
adb shell input keyevent 82
adb shell svc wifi enable
adb shell svc data enable
sleep 10
run_phase verify
echo 'B1_NATIVE_REAL_REBOOT_FRESH_AUTH_LOCAL_CAPTURE_PASS_NO_ATTENDANCE_WRITE'
 "$log" || true
)
adb shell svc wifi enable
adb shell svc data enable
run_phase prepare
before="$(adb shell settings get global boot_count | tr -d '\r')"
[[ "$before" =~ ^[0-9]+$ ]]
adb shell svc wifi disable
adb shell svc data disable
adb reboot
adb wait-for-device
for i in $(seq 1 90); do
  if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then break; fi
  sleep 2
done
test "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1
after="$(adb shell settings get global boot_count | tr -d '\r')"
[[ "$after" =~ ^[0-9]+$ ]]; (( after > before ))
adb shell input keyevent 82
adb shell svc wifi enable
adb shell svc data enable
sleep 10
run_phase verify
echo 'B1_NATIVE_REAL_REBOOT_FRESH_AUTH_LOCAL_CAPTURE_PASS_NO_ATTENDANCE_WRITE'
