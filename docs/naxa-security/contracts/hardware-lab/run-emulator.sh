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
gradle --no-daemon --max-workers=1 :naxa-security:connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.class=cm.naxa.naxasecurity.SecurityVirtualHardwareTest 2>&1 | tee security-hardware-results/gradle.log
# A successful task with no test result is not acceptable.
python3 - <<'PY'
import pathlib, xml.etree.ElementTree as ET
files=list(pathlib.Path("apps/android/naxa-security/build/outputs/androidTest-results/connected").rglob("TEST-*.xml"))
assert files, "Missing instrumented JUnit XML"
cases=[case for p in files for case in ET.parse(p).getroot().iter("testcase")]
expected={"qr01_nativeBitmapRoundTrip","qr02_malformedAndUnreadable","gps01_freshnessAccuracyAndBounds","gps02_androidMockProviderIsRejected","storage01_contentResolverAndSha256","storage02_bounds","device01_reportCapabilitiesWithoutCertification"}
passed={c.attrib.get("name") for c in cases if all(c.find(tag) is None for tag in ("failure","error","skipped"))}
names=[c.attrib.get("name") for c in cases]
assert len(cases)==len(expected) and set(names)==expected, f"Unexpected, duplicate or missing instrumented cases: {names}"
assert expected == passed, f"Missing or failed instrumented cases: {expected-passed}"
print(f"VIRTUAL qualification: {len(expected)} required cases passed; no physical certification.")
PY
