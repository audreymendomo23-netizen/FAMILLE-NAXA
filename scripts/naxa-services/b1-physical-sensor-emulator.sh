#!/usr/bin/env bash
set -euo pipefail
gradle --no-daemon :naxa-services:assembleDebug :naxa-services:assembleDebugAndroidTest
app="$(find apps/android/naxa-services/build/outputs/apk/debug -name '*.apk' -print -quit)"
testapk="$(find apps/android/naxa-services/build/outputs/apk/androidTest/debug -name '*.apk' -print -quit)"
test -s "$app"; test -s "$testapk"
adb install -r "$app"
adb install -r "$testapk"
pkg=cm.naxa.naxaservices
adb shell svc wifi disable
adb shell svc data disable
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION CAMERA RECORD_AUDIO; do adb shell pm revoke "$pkg" "android.permission.$p"; done
phase() {
 local phase="$1" log="$RUNNER_TEMP/ns-b1-sensor-$1.log"
 adb shell am instrument -w -r -e class cm.naxa.naxaservices.B1PhysicalSensorSimulationTest -e nsSensorPhase "$phase" "$pkg.test/androidx.test.runner.AndroidJUnitRunner" > "$log" 2>&1
 grep -F 'OK (1 test)' "$log"
 ! grep -E 'FAILURES!!!|INSTRUMENTATION_FAILED|shortMsg=' "$log"
 grep -E 'B1_ANDROID_' "$log" || true
}
phase denied
adb shell pm grant "$pkg" android.permission.ACCESS_COARSE_LOCATION
adb shell pm grant "$pkg" android.permission.ACCESS_FINE_LOCATION
adb shell pm grant "$pkg" android.permission.CAMERA
adb shell appops set "$pkg" android:mock_location allow
trap 'adb shell appops set "$pkg" android:mock_location default >/dev/null 2>&1 || true' EXIT
phase granted
echo 'B1_ANDROID_SENSOR_EMULATOR_PASS_NOT_PHYSICAL_DEVICE_OR_NATIVE_ATTENDANCE_UI'
