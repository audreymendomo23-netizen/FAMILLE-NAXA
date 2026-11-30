#!/usr/bin/env bash
set -euo pipefail
# These values are synthetic disposable fixture credentials. Never print them.
fixture=$(base64 -w0 "$RUNNER_TEMP/loyable-native-fixture.json")
cert=$(base64 -w0 "$RUNNER_TEMP/loyable-native.crt")
# Resolve build dependencies before stateful E2E. Retry only explicit upstream throttling.
build_log=$(mktemp)
trap 'rm -f "$build_log"' EXIT
for attempt in 1 2 3; do
  if gradle --no-daemon :loyable:assembleDebug :loyable:assembleDebugAndroidTest 2>&1 | tee "$build_log"; then break; fi
  if ! grep -Eq 'Received status code 429|HTTP.*429' "$build_log" || [ "$attempt" -eq 3 ]; then exit 1; fi
  sleep "$((30 * attempt))"
done
result=0
gradle --no-daemon :loyable:connectedDebugAndroidTest "-Pandroid.testInstrumentationRunnerArguments.class=cm.naxa.loyable.RealNativeJourneysTest" "-Pandroid.testInstrumentationRunnerArguments.loyableFixture=$fixture" "-Pandroid.testInstrumentationRunnerArguments.loyableCert=$cert" || result=$?
python3 - <<'PY'
import glob,xml.etree.ElementTree as ET
files=glob.glob('apps/android/loyable/build/outputs/androidTest-results/connected/**/*.xml',recursive=True)
cases=[c for f in files for c in ET.parse(f).getroot().iter('testcase') if 'RealNativeJourneysTest' in c.get('classname','')]
for c in cases:
 for kind in ('failure','error'):
  e=c.find(kind)
  if e is not None:
   print('FAILED TEST:',c.get('name'))
   print('\n'.join((e.text or '').splitlines()[:20]))
names={c.get('name') for c in cases if not any(c.find(x) is not None for x in ['failure','error','skipped'])}
assert {'centralOperatorRealTotpProvisionAndRecovery','tenantUniversalAccountAndMembership','billingRealOwnerInteractions','propertyRealOwnerJourney','architectureManagerAssociateRealJourneys','b5OwnerPagesRealJourneys'} <= names,names
print('LOYABLE_NATIVE_REAL_JOURNEYS_PASS: six connected native journeys passed, none skipped')
PY

exit "$result"
