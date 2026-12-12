#!/usr/bin/env bash
set -euo pipefail
out_dir="${1:?capture destination required}"
inputs="${LOYABLE_PREBUILT_APKS:?prebuilt APK directory required}"
fixture=$(base64 -w0 "$RUNNER_TEMP/loyable-native-fixture.json")
cert=$(base64 -w0 "$RUNNER_TEMP/loyable-native.crt")
adb install -t "$inputs/app.apk"
adb install -t "$inputs/instrumentation.apk"
log=$(mktemp "$RUNNER_TEMP/loyable-instrumentation.XXXXXX")
trap 'rm -f "$log"' EXIT
status=0
adb shell am instrument -w -r \
  -e class cm.naxa.loyable.RealNativeJourneysTest,cm.naxa.loyable.OfflineResponsiveTest \
  -e loyableFixture "$fixture" -e loyableCert "$cert" \
  cm.naxa.loyable.test/androidx.test.runner.AndroidJUnitRunner > "$log" 2>&1 || status=$?
adb logcat -d -s LoyableQualification:E "*:S" || true
mkdir -p "$out_dir"
adb pull /sdcard/Android/data/cm.naxa.loyable/files/living-evidence/. "$out_dir/" || status=1
python3 - "$log" <<'PY'
import collections
import re
import sys

expected = {
    "centralOperatorRealTotpProvisionAndRecovery", "tenantUniversalAccountAndMembership",
    "billingRealOwnerInteractions", "propertyRealOwnerJourney", "propertyMutationRecovery", "maintenanceNativeLifecycle", "supportNativeLifecycle",
    "architectureManagerAssociateRealJourneys", "b5OwnerPagesRealJourneys",
    "livingOwnerDashboardCapture", "livingTenantDashboardCapture",
    "encryptedCopyReadOnlyAndResponsive", "photoDetailNativeWindow",
}
statuses = collections.defaultdict(list)
name = None
source_frames = set()
final = None
for line in open(sys.argv[1], encoding="utf-8"):
    m = re.fullmatch(r"INSTRUMENTATION_STATUS: test=([A-Za-z0-9_]+)", line.strip())
    if m:
        name = m[1]
    m = re.fullmatch(r"INSTRUMENTATION_STATUS_CODE: (-?\d+)", line.strip())
    if m and name:
        statuses[name].append(int(m[1]))
        name = None
    frame = re.search(r"\bat cm\.naxa\.loyable\.[\w$]+\.[\w$<>-]+\((?:RealNativeJourneysTest|OfflineResponsiveTest)\.kt:\d+\)", line)
    if frame:
        source_frames.add(frame[0])
    m = re.fullmatch(r"INSTRUMENTATION_CODE: (-?\d+)", line.strip())
    if m:
        final = int(m[1])
seen = set(statuses)
bad = {name: numbers for name, numbers in statuses.items() if numbers != [1, 0]}
for scenario in sorted(expected):
    print("LOYABLE_NATIVE_CASE", scenario, statuses.get(scenario, []))
if expected != seen or bad or final != -1:
    print("Missing tests:", sorted(expected - seen))
    print("Unexpected tests:", sorted(seen - expected))
    print("Failed, interrupted or ignored tests (Android status):", bad)
    print("Instrumentation exit code:", final)
    print("Test source frames (without exception payloads):", sorted(source_frames))
    sys.exit(1)
print("LOYABLE_NATIVE_REAL_JOURNEYS_PASS: all thirteen scenarios ran, none skipped")
PY
exit "$status"
