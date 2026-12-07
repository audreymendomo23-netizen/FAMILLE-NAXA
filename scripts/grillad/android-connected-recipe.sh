#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${GITHUB_REPOSITORY:-}" == audreymendomo23-netizen/FAMILLE-NAXA && "${GITHUB_REF:-}" == refs/heads/work/grillad-foundation-20261127 && "${GRILLAD_CI_LOCAL:-}" == 1 ]] || exit 1
[[ "${GRILLAD_LOCAL_API_PORT:-}" =~ ^[0-9]{1,5}$ ]] || exit 1
[[ "${GRILLAD_LOCAL_API:-}" == "http://127.0.0.1:$GRILLAD_LOCAL_API_PORT" || "${GRILLAD_LOCAL_API:-}" == "http://localhost:$GRILLAD_LOCAL_API_PORT" ]] || exit 1
node scripts/grillad/local-real-auth.mjs serve >"$RUNNER_TEMP/grillad-android-gateway.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; adb reverse --remove tcp:4182 2>/dev/null || true; adb uninstall cm.naxa.grillad.test >/dev/null 2>&1 || true; adb uninstall cm.naxa.grillad >/dev/null 2>&1 || true' EXIT
ready=0
for i in $(seq 1 20); do if [ "$(curl -s --max-time 1 -o /dev/null -w '%{http_code}' http://127.0.0.1:4182/functions/v1/grillad)" = 405 ]; then ready=1; break; fi; sleep 1; done
[ "$ready" = 1 ] || { echo "BLOCKED: local gateway not ready"; exit 1; }
adb reverse tcp:4182 tcp:4182
adb install -r apps/android/grillad/build/outputs/apk/debug/grillad-debug.apk
adb install -r apps/android/grillad/build/outputs/apk/androidTest/debug/grillad-debug-androidTest.apk
adb shell run-as cm.naxa.grillad mkdir -p files
adb shell -T "run-as cm.naxa.grillad sh -c 'cat > files/grillad-recipe-accounts.json'" < "$RUNNER_TEMP/grillad-real-accounts.json"
# Qualify at compact-phone dimensions; reset settings in cleanup.
adb shell wm size 720x1280
adb shell wm density 320
adb logcat -c
(
 for i in $(seq 1 480); do
  if adb logcat -d -s GRILLAD_RECIPE_STAGE:I | grep -q 'OFFLINE_BEGIN -w -e class cm.naxa.grillad.NativeConnectedRecipeTest cm.naxa.grillad.test/androidx.test.runner.AndroidJUnitRunner | tee "$RUNNER_TEMP/grillad-native-instrumentation.log"
result=$?
set -e
adb logcat -d -s GRILLAD_RECIPE_STAGE:I | grep -E "GRILLAD_RECIPE_STAGE.*(PIN_ENROLL|LOCK|PIN_UNLOCK|PIN_GATE_EXITED|UNLOCK_WORKSPACE_READY|OFFLINE_BEGIN|OFFLINE_RESTORE|OFFLINE_UI_SYNC_PASS)$" || true
grep -E "^GRILLAD_LOCAL_HTTP [a-z_]+ [1-5][0-9]{2}$" "$RUNNER_TEMP/grillad-android-gateway.log" | tail -n 80 || true
kill "$watcher" 2>/dev/null || true
[ "$result" = 0 ] && adb logcat -d -s GRILLAD_RECIPE_STAGE:I | grep -q "OFFLINE_UI_SYNC_PASS$" && grep -Eq 'OK \(1 test\)' "$RUNNER_TEMP/grillad-native-instrumentation.log"
; then
   adb reverse --remove tcp:4182
   echo 'GRILLAD_TEST_TRANSPORT_OFFLINE'
   break
  fi
  sleep 1
 done
 for i in $(seq 1 240); do
  if adb logcat -d -s GRILLAD_RECIPE_STAGE:I | grep -q 'OFFLINE_RESTORE -w -e class cm.naxa.grillad.NativeConnectedRecipeTest cm.naxa.grillad.test/androidx.test.runner.AndroidJUnitRunner | tee "$RUNNER_TEMP/grillad-native-instrumentation.log"
result=$?
set -e
adb logcat -d -s GRILLAD_RECIPE_STAGE:I | grep -E "GRILLAD_RECIPE_STAGE.*(PIN_ENROLL|LOCK|PIN_UNLOCK|PIN_GATE_EXITED|UNLOCK_WORKSPACE_READY)$" || true
grep -E "^GRILLAD_LOCAL_HTTP [a-z_]+ [1-5][0-9]{2}$" "$RUNNER_TEMP/grillad-android-gateway.log" | tail -n 80 || true
[ "$result" = 0 ] && grep -Eq 'OK \(1 test\)' "$RUNNER_TEMP/grillad-native-instrumentation.log"
; then
   adb reverse tcp:4182 tcp:4182
   echo 'GRILLAD_TEST_TRANSPORT_RESTORED'
   exit 0
  fi
  sleep 1
 done
 exit 1
) &
watcher=$!
trap 'kill "$watcher" "$pid" 2>/dev/null || true; adb shell wm size reset; adb shell wm density reset; adb reverse --remove tcp:4182 2>/dev/null || true; adb uninstall cm.naxa.grillad.test >/dev/null 2>&1 || true; adb uninstall cm.naxa.grillad >/dev/null 2>&1 || true' EXIT
set +e
adb shell am instrument -w -e class cm.naxa.grillad.NativeConnectedRecipeTest cm.naxa.grillad.test/androidx.test.runner.AndroidJUnitRunner | tee "$RUNNER_TEMP/grillad-native-instrumentation.log"
result=$?
set -e
adb logcat -d -s GRILLAD_RECIPE_STAGE:I | grep -E "GRILLAD_RECIPE_STAGE.*(PIN_ENROLL|LOCK|PIN_UNLOCK|PIN_GATE_EXITED|UNLOCK_WORKSPACE_READY)$" || true
grep -E "^GRILLAD_LOCAL_HTTP [a-z_]+ [1-5][0-9]{2}$" "$RUNNER_TEMP/grillad-android-gateway.log" | tail -n 80 || true
[ "$result" = 0 ] && grep -Eq 'OK \(1 test\)' "$RUNNER_TEMP/grillad-native-instrumentation.log"
