#!/usr/bin/env bash
set -euo pipefail
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:?SDK absent}}"
adb="$sdk/platform-tools/adb"
emu="$sdk/emulator/emulator"
avd="$sdk/cmdline-tools/latest/bin/avdmanager"
export ANDROID_ADB_SERVER_PORT=5037
export ANDROID_SERIAL=emulator-5554
"$emu" -version
"$emu" -accel-check
"$adb" kill-server || true
"$adb" start-server
# One explicit port, matching adb binary, and early failure diagnostics.
# API 34 AOSP fallback is still within the minSdk/targetSdk supported range.
for variant in 35 34; do
  if [ "$variant" = 35 ]; then image="system-images;android-35;google_apis;x86_64"; else image="system-images;android-34;default;x86_64"; fi
  name="duo_ci_$variant"
  log="$RUNNER_TEMP/duo-emulator-$variant.log"
  printf 'no\n' | "$avd" create avd -n "$name" -k "$image" --force
  nohup "$emu" -avd "$name" -port 5554 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 2048 -cores 2 -no-metrics -verbose >"$log" 2>&1 </dev/null &
  pid=$!
  ready=0
  for i in $(seq 1 90); do
    if ! kill -0 "$pid" 2>/dev/null; then echo "Emulator $variant exited"; break; fi
    if [ "$(timeout 5 "$adb" -s emulator-5554 shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)" = 1 ] && timeout 5 "$adb" -s emulator-5554 shell pm path android >/dev/null 2>&1; then ready=1; break; fi
    if [ $((i%10)) = 0 ]; then "$adb" devices -l; tail -n 10 "$log"; fi
    sleep 4
  done
  "$adb" devices -l >"$RUNNER_TEMP/duo-adb-$variant.log" || true
  if [ "$ready" = 1 ]; then
    "$adb" -s emulator-5554 shell input keyevent 82
    "$adb" -s emulator-5554 shell getprop ro.build.version.sdk
    echo "Instrumented device ready on API $variant"
    exit 0
  fi
  tail -n 100 "$log" || true
  "$adb" -s emulator-5554 emu kill || true
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  "$adb" kill-server || true
  "$adb" start-server
done
echo "Neither instrumented device booted; no tests claimed" >&2
exit 1
