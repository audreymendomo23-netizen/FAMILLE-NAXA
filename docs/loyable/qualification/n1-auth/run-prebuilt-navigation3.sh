#!/usr/bin/env bash
set -euo pipefail
out_dir="${1:?capture destination required}"
inputs="${LOYABLE_PREBUILT_APKS:?prebuilt APK directory required}"
fixture=$(base64 -w0 "$RUNNER_TEMP/loyable-native-fixture.json")
cert=$(base64 -w0 "$RUNNER_TEMP/loyable-native.crt")
adb install -t "$inputs/app.apk"
adb install -t "$inputs/instrumentation.apk"
logs=$(mktemp -d "$RUNNER_TEMP/loyable-instrumentation.XXXXXX")
trap 'rm -rf "$logs"' EXIT
status=0
tests=(architectureManagerAssociateRealJourneys b5OwnerPagesRealJourneys billingRealOwnerInteractions centralOperatorRealTotpProvisionAndRecovery propertyRealOwnerJourney publicMarketplaceSearchPhotoContactAndReturn tenantUniversalAccountAndMembership photoDetailNativeWindow livingOwnerDashboardCapture livingTenantDashboardCapture supportNativeTicketLifecycle encryptedCopyReadOnlyAndResponsive)
for test in "${tests[@]}"; do
  cls=RealNativeJourneysTest
  if [[ "$test" == encryptedCopyReadOnlyAndResponsive ]]; then cls=OfflineResponsiveTest; fi
  echo "Executing isolated scenario: $test"
  adb shell am instrument -w -r -e class "cm.naxa.loyable.$cls#$test" \
    -e loyableFixture "$fixture" -e loyableCert "$cert" \
    cm.naxa.loyable.test/androidx.test.runner.AndroidJUnitRunner > "$logs/$test.log" 2>&1 || status=1
done
adb logcat -d -s LoyableQualification:E "*:S" || true
mkdir -p "$out_dir"
adb pull /sdcard/Android/data/cm.naxa.loyable/files/living-evidence/. "$out_dir/" || status=1
python3 - "$logs" "${tests[@]}" <<'PY' || status=1
import pathlib,re,sys
root=pathlib.Path(sys.argv[1])
expected=sys.argv[2:]
assert len(expected)==12 and len(set(expected))==12
passed=[]
failed=[]
for test in expected:
    lines=(root/(test+".log")).read_text(encoding="utf-8",errors="replace").splitlines()
    statuses=[]
    seen=set()
    name=None
    final=None
    frames=set()
    for line in lines:
        m=re.fullmatch(r"INSTRUMENTATION_STATUS: test=([A-Za-z0-9_]+)",line.strip())
        if m:
            name=m[1]
            seen.add(name)
        m=re.fullmatch(r"INSTRUMENTATION_STATUS_CODE: (-?\d+)",line.strip())
        if m and name:
            statuses.append(int(m[1]))
            name=None
        m=re.fullmatch(r"INSTRUMENTATION_CODE: (-?\d+)",line.strip())
        if m: final=int(m[1])
        m=re.search(r"\bat cm\.naxa\.loyable\.[\w$]+\.[\w$<>-]+\((?:RealNativeJourneysTest|OfflineResponsiveTest)\.kt:\d+\)",line)
        if m: frames.add(m[0])
    if seen=={test} and statuses==[1,0] and final==-1:
        passed.append(test)
        print("PASS:",test)
    else:
        failed.append(test)
        print("FAIL:",test,"statuses:",statuses,"final:",final,"expected scenario seen:",seen=={test})
        print("Test source frames (without exception payloads):",sorted(frames))
print("Passed:",len(passed),"/",len(expected))
print("Failed or interrupted:",failed)
if failed: sys.exit(1)
print("LOYABLE_NATIVE_REAL_JOURNEYS_PASS: all twelve scenarios ran, none skipped")
PY
exit "$status"
