#!/usr/bin/env bash
set -euo pipefail
mkdir -p security-hardware-results
# Never run synthetic injection against a physical phone.
test "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = "1"
{
  printf 'qualification=VIRTUAL\nphysical_certified=false\ncommit=%s\n' "$(git rev-parse HEAD)"
  adb shell getprop ro.build.version.sdk
  adb shell getprop ro.product.model
  adb shell pm list features
} > security-hardware-results/device-capabilities.txt
collect_diagnostics(){
  timeout 30 adb logcat -d -b crash -b main -b system -t 4000 > security-hardware-results/android-lab.log 2>&1 || true
  timeout 20 adb shell dumpsys meminfo > security-hardware-results/meminfo.log 2>&1 || true
  adb devices -l > security-hardware-results/adb-devices.log 2>&1 || true
}
trap collect_diagnostics EXIT
# A boot property alone is insufficient on slow TCG runners: wait for a
# responsive package manager and activity manager before installing the APKs.
ready=false
for attempt in $(seq 1 12); do
  if timeout 30 adb shell pm path android > security-hardware-results/package-readiness.log 2>&1 &&
     grep -q '^package:' security-hardware-results/package-readiness.log &&
     timeout 30 adb shell cmd activity get-config > security-hardware-results/activity-readiness.log 2>&1 &&
     grep -q '^config:' security-hardware-results/activity-readiness.log; then ready=true; break; fi
  sleep 10
done
test "$ready" = true
# Bypass the repeatedly failing UTP split installer/transport, not the tests.
# The APKs were assembled by Gradle before the emulator was started.
mapfile -t app_apks < <(find apps/android/naxa-security/build/outputs/apk/debug -type f -name '*.apk')
mapfile -t test_apks < <(find apps/android/naxa-security/build/outputs/apk/androidTest/debug -type f -name '*.apk')
test "${#app_apks[@]}" = 1 && test "${#test_apks[@]}" = 1
sha256sum "${app_apks[0]}" "${test_apks[0]}" > security-hardware-results/apk-sha256.txt
timeout 900 adb install --no-streaming -r "${app_apks[0]}" 2>&1 | tee security-hardware-results/install-app.log
grep -qx 'Success' <(tr -d '\r' < security-hardware-results/install-app.log)
timeout 900 adb install --no-streaming -r -t "${test_apks[0]}" 2>&1 | tee security-hardware-results/install-test.log
grep -qx 'Success' <(tr -d '\r' < security-hardware-results/install-test.log)
runner=cm.naxa.naxasecurity.test/androidx.test.runner.AndroidJUnitRunner
timeout 60 adb shell pm list instrumentation | tr -d '\r' | tee security-hardware-results/instrumentation-list.log
grep -Fxq "instrumentation:$runner (target=cm.naxa.naxasecurity)" security-hardware-results/instrumentation-list.log
timeout 900 adb shell am instrument -w -r -e class cm.naxa.naxasecurity.SecurityVirtualHardwareTest "$runner" 2>&1 | tee security-hardware-results/instrumentation.log
python3 docs/naxa-security/contracts/hardware-lab/verify-instrumentation.py security-hardware-results/instrumentation.log security-hardware-results/android-junit.xml
