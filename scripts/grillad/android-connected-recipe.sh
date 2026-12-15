#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${GITHUB_REPOSITORY:-}" == audreymendomo23-netizen/FAMILLE-NAXA && "${GITHUB_REF:-}" == refs/heads/work/grillad-foundation-20261127 && "${GRILLAD_CI_LOCAL:-}" == 1 ]] || exit 1
[[ "${GRILLAD_LOCAL_API_PORT:-}" =~ ^[0-9]{1,5}$ ]] || exit 1
[[ "${GRILLAD_LOCAL_API:-}" == "http://127.0.0.1:$GRILLAD_LOCAL_API_PORT" || "${GRILLAD_LOCAL_API:-}" == "http://localhost:$GRILLAD_LOCAL_API_PORT" ]] || exit 1
gateway=http://127.0.0.1:4182/functions/v1/grillad
pid_file="$RUNNER_TEMP/grillad-android-restored.pid"
rm -f "$pid_file"
node scripts/grillad/local-real-auth.mjs serve >"$RUNNER_TEMP/grillad-android-gateway.log" 2>&1 &
pid=$!
watcher=
fixture_lock=0
cleanup() {
 if [ "$fixture_lock" = 1 ]; then adb shell locksettings clear --old 482619 >/dev/null 2>&1 || true; fi
 if [ -n "$watcher" ]; then kill "$watcher" 2>/dev/null || true; fi
 kill "$pid" 2>/dev/null || true
 if [ -f "$pid_file" ]; then
  read -r restored_pid < "$pid_file"
  if [[ "$restored_pid" =~ ^[0-9]+$ ]]; then kill "$restored_pid" 2>/dev/null || true; fi
  rm -f "$pid_file"
 fi
 adb shell wm size reset >/dev/null 2>&1 || true
 adb shell wm density reset >/dev/null 2>&1 || true
 adb shell settings put system font_scale 1.0 >/dev/null 2>&1 || true
 adb reverse --remove tcp:4182 >/dev/null 2>&1 || true
 adb uninstall cm.naxa.grillad.test >/dev/null 2>&1 || true
 adb uninstall cm.naxa.grillad >/dev/null 2>&1 || true
}
trap cleanup EXIT
wait_gateway() {
 for attempt in $(seq 1 20); do
  if [ "$(curl -s --max-time 1 -o /dev/null -w '%{http_code}' "$gateway")" = 405 ]; then return 0; fi
  sleep 1
 done
 return 1
}
wait_gateway || { echo "BLOCKED: local gateway not ready"; exit 1; }
adb reverse tcp:4182 tcp:4182
adb install -r apps/android/grillad/build/outputs/apk/debug/grillad-debug.apk
adb install -r apps/android/grillad/build/outputs/apk/androidTest/debug/grillad-debug-androidTest.apk
adb shell run-as cm.naxa.grillad mkdir -p files
adb shell -T "run-as cm.naxa.grillad sh -c 'cat > files/grillad-recipe-accounts.json'" < "$RUNNER_TEMP/grillad-real-accounts.json"
adb shell wm size 720x1280
adb shell wm density 320
adb shell settings put system font_scale 1.0
# Diagnostic only: cold process launches on the same isolated emulator. Not Macrobenchmark,
# physical-device certification or a Baseline Profile. Keep only numeric launch evidence.
mkdir -p "$RUNNER_TEMP/grillad-visual-reception"
metrics="$RUNNER_TEMP/grillad-visual-reception/grillad-emulator-startup.txt"
printf 'metric=am_start_TotalTime_ms\nenvironment=isolated_emulator_debug\n' > "$metrics"
for sample in 1 2 3; do
 adb shell am force-stop cm.naxa.grillad
 launch="$(adb shell am start -W -n cm.naxa.grillad/.MainActivity | tr -d '\r')" || launch=""
 ms="$(printf '%s\n' "$launch" | awk '/^TotalTime: [0-9]+$/{print $2; exit}')"
 if [[ "$ms" =~ ^[0-9]+$ ]]; then printf 'sample_%s=%s\n' "$sample" "$ms" >> "$metrics"; else printf 'sample_%s=unavailable\n' "$sample" >> "$metrics"; fi
done
adb shell am force-stop cm.naxa.grillad
adb logcat -c
has_stage() {
 adb logcat -d -s GRILLAD_RECIPE_STAGE:I | awk -v marker="$1" '$NF == marker {seen=1} END {exit !seen}'
}
wait_stage() {
 local marker="$1" limit="$2"
 for attempt in $(seq 1 "$limit"); do
  if has_stage "$marker"; then return 0; fi
  sleep 1
 done
 echo "BLOCKED: missing stage $marker"; return 1
}
watch_transport() {
 wait_stage OFFLINE_BEGIN 480 || return 1
 kill "$pid" || return 1
 adb reverse --remove tcp:4182 || return 1
 local stopped=0
 for attempt in $(seq 1 10); do
  if ! curl --silent --max-time 1 -o /dev/null "$gateway"; then stopped=1; break; fi
  sleep 1
 done
 [ "$stopped" = 1 ] || { echo "BLOCKED: gateway still reachable"; return 1; }
 echo GRILLAD_TEST_TRANSPORT_OFFLINE
 wait_stage OFFLINE_RESTORE 240 || return 1
 node scripts/grillad/local-real-auth.mjs serve >>"$RUNNER_TEMP/grillad-android-gateway.log" 2>&1 &
 printf '%s\n' "$!" >"$pid_file"
 wait_gateway || { echo "BLOCKED: gateway failed to restart"; return 1; }
 adb reverse tcp:4182 tcp:4182 || return 1
 echo GRILLAD_TEST_TRANSPORT_RESTORED
}
# Dedicated video gate: animations enabled, pre-auth only, no credentials.
# Keep the actual business recipe separate and restore animation settings.
motion_video="$RUNNER_TEMP/grillad-visual-reception/grillad-auth-liquid.mp4"
device_video="/sdcard/grillad-auth-liquid.mp4"
adb shell rm -f "$device_video"
for setting in window_animation_scale transition_animation_scale animator_duration_scale; do
 adb shell settings put global "$setting" 1
done
adb logcat -c
adb shell screenrecord --time-limit 35 "$device_video" >"$RUNNER_TEMP/grillad-liquid-record.log" 2>&1 &
record_pid=$!
set +e
adb shell am instrument -w -e class 'cm.naxa.grillad.NativeConnectedRecipeTest#liquidAccessVisualEvidence' cm.naxa.grillad.test/androidx.test.runner.AndroidJUnitRunner | tee "$RUNNER_TEMP/grillad-liquid-instrumentation.log"
motion_result=$?
wait "$record_pid"
record_result=$?
set -e
for setting in window_animation_scale transition_animation_scale animator_duration_scale; do
 adb shell settings put global "$setting" 0
done
# A recording failure is still a failed gate, but must not hide independent
# performance and authenticated business recipes. No retry of a financial action.
motion_gate=0
printf 'GRILLAD_VIDEO_STATUS instrument=%s recorder=%s\n' "$motion_result" "$record_result"
# A transient ADB disconnect must not discard the original recording.
video_pulled=0
for attempt in 1 2 3; do
 rm -f "$motion_video"
 if timeout 20 adb wait-for-device && timeout 30 adb pull "$device_video" "$motion_video" && test -s "$motion_video"; then
  video_pulled=1; break
 fi
 sleep 1
done
if [ "$video_pulled" != 1 ]; then
 echo 'BLOCKED: AUTH_VIDEO_PULL_FAILED'
 motion_gate=1
fi
adb shell rm -f "$device_video" || true
if [ "$motion_result" != 0 ] || [ "$record_result" != 0 ] || ! grep -Eq 'OK \(1 test\)' "$RUNNER_TEMP/grillad-liquid-instrumentation.log" || ! has_stage AUTH_LIQUID_VIDEO_PASS || ! test -s "$motion_video"; then
 echo 'BLOCKED: AUTH_VIDEO_GATE_FAILED'
 motion_gate=1
fi
# Only numeric statuses are reported; the recorder log is pre-auth and contains no inputs.
if [ "$motion_gate" != 0 ]; then
 echo 'Continuing independent recipes; final CI remains failed if the video gate failed.'
fi
# Separate warm interaction trace from screen recording; same animation scales.
adb shell am force-stop cm.naxa.grillad
for setting in window_animation_scale transition_animation_scale animator_duration_scale; do
 adb shell settings put global "$setting" 1
done
adb shell am instrument -w -e class 'cm.naxa.grillad.NativeConnectedRecipeTest#liquidAccessPerformanceEvidence' cm.naxa.grillad.test/androidx.test.runner.AndroidJUnitRunner | tee "$RUNNER_TEMP/grillad-liquid-performance.log"
grep -Eq 'OK \(1 test\)' "$RUNNER_TEMP/grillad-liquid-performance.log"
has_stage AUTH_LIQUID_PERFORMANCE_PASS
for setting in window_animation_scale transition_animation_scale animator_duration_scale; do
 adb shell settings put global "$setting" 0
done
adb exec-out run-as cm.naxa.grillad cat files/grillad-emulator-framestats.txt > "$RUNNER_TEMP/grillad-visual-reception/grillad-emulator-framestats.txt"
test -s "$RUNNER_TEMP/grillad-visual-reception/grillad-emulator-framestats.txt"
adb shell am force-stop cm.naxa.grillad
adb logcat -c
# Only this disposable CI emulator receives a native device credential for the real unlock recipe.
# Refuse a physical or non-emulator target; never change an existing user credential.
[ "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1 ] || [ "$(adb shell getprop ro.boot.qemu | tr -d '\r')" = 1 ] || { echo "BLOCKED: not a disposable emulator"; exit 1; }
adb shell locksettings set-pin 482619 >/dev/null
fixture_lock=1
# Re-establish the existing isolated emulator forwarding before starting login.
timeout 20 adb wait-for-device
wait_gateway || { echo "BLOCKED: local gateway not ready before instrumentation"; exit 1; }
adb reverse tcp:4182 tcp:4182
adb reverse --list | grep -Eq 'tcp:4182[[:space:]]+tcp:4182$'
watch_transport &
watcher=$!
set +e
adb shell am instrument -w -e class 'cm.naxa.grillad.NativeConnectedRecipeTest#realNativeLoginPinRolesAndDurableFifo' cm.naxa.grillad.test/androidx.test.runner.AndroidJUnitRunner | tee "$RUNNER_TEMP/grillad-native-instrumentation.log"
result=$?
set -e
adb logcat -d -s GRILLAD_RECIPE_STAGE:I || true
grep -E '^GRILLAD_LOCAL_HTTP [a-z_]+ [1-5][0-9]{2}$' "$RUNNER_TEMP/grillad-android-gateway.log" | tail -n 80 || true
# Preserve only the pre-auth, known-name visual evidence even if a later business gate fails.
if has_stage AUTH_ROTATION_PASS && has_stage AUTH_LARGE_FONT_PASS; then
 mkdir -p "$RUNNER_TEMP/grillad-visual-reception"
 for name in grillad-auth-landscape.png grillad-auth-portrait.png grillad-auth-large-font.png grillad-auth-liquid-recovery.png grillad-auth-liquid-invite.png; do
  destination="$RUNNER_TEMP/grillad-visual-reception/$name"
  if ! adb exec-out run-as cm.naxa.grillad cat "files/$name" > "$destination" || ! test -s "$destination"; then
   rm -f "$destination"
  fi
 done
fi
[ "$result" = 0 ] || exit 1
grep -Eq 'OK \(1 test\)' "$RUNNER_TEMP/grillad-native-instrumentation.log"
has_stage MENU_MEDIA_ENCODING_PASS
has_stage MENU_PDF_QR_PASS
has_stage AUTH_ROTATION_PASS
has_stage AUTH_LARGE_FONT_PASS
has_stage AUTH_LIQUID_STAGES_PASS
has_stage AUTH_DIRECT_WITHOUT_APP_PIN_PASS
has_stage NON_REMEMBERED_LOCK_REAUTH_PASS
has_stage NATIVE_DEVICE_CANCEL_BLOCKS_ACCESS
has_stage NATIVE_DEVICE_CONFIRMED
has_stage WORKSPACE_ADAPTIVE_PASS
has_stage WORKSPACE_SEMANTICS_PASS
has_stage NAVIGATION_PREPARATION_IME_CLOSED
has_stage NAVIGATION_SYSTEM_BACK_PASS
has_stage A1_ORGANIZATION_PERSISTENCE_PASS
# The connected recipe runs only against the isolated disposable stack.
for name in grillad-workspace-seller-portrait.png grillad-workspace-manager-landscape.png grillad-workspace-owner-large-font.png grillad-workspace-sales-search.png grillad-workspace-cash-landscape.png grillad-workspace-expenses-landscape.png grillad-workspace-purchases-landscape.png grillad-workspace-reports-landscape.png grillad-workspace-forecast-landscape.png grillad-workspace-daily-landscape.png grillad-workspace-settings-dark.png grillad-workspace-product-search-seeded.png grillad-workspace-product-detail.png grillad-workspace-product-photo.png grillad-workspace-basket-express.png; do
 destination="$RUNNER_TEMP/grillad-visual-reception/$name"
 adb exec-out run-as cm.naxa.grillad cat "files/$name" > "$destination"
 test -s "$destination"
done
# The fixture is now created by the existing real API mutation before the final visual gate.
has_stage COMMERCE_SEEDED_DETAIL_PASS
has_stage BASKET_EXPRESS_BOUNDS_AND_DRAFT_PASS
has_stage REGISTERED_DEVICE_REUSE_PASS
for name in grillad-auth-landscape.png grillad-auth-portrait.png grillad-auth-large-font.png; do
 test -s "$RUNNER_TEMP/grillad-visual-reception/$name"
done
has_stage OFFLINE_UI_SYNC_PASS
wait "$watcher"
# Do not turn a missing motion proof into a successful campaign.
if [ "$motion_gate" != 0 ]; then echo "BLOCKED: mandatory Liquid Login video evidence"; exit 1; fi
