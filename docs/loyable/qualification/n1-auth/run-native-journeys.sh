#!/usr/bin/env bash
set -euo pipefail
# These values are synthetic disposable fixture credentials. Never print them.
fixture=$(base64 -w0 "$RUNNER_TEMP/loyable-native-fixture.json")
cert=$(base64 -w0 "$RUNNER_TEMP/loyable-native.crt")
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
assert {'centralOperatorRealTotpProvisionAndRecovery','tenantUniversalAccountAndMembership','billingRealOwnerInteractions','propertyRealOwnerJourney'} <= names,names
print('LOYABLE_NATIVE_REAL_JOURNEYS_PASS: four connected native journeys passed, none skipped')
PY

exit "$result"
