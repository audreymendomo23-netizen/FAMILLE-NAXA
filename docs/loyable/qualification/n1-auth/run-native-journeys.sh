#!/usr/bin/env bash
set -euo pipefail
# These values are synthetic disposable fixture credentials. Never print them.
fixture=$(base64 -w0 "$RUNNER_TEMP/loyable-native-fixture.json")
cert=$(base64 -w0 "$RUNNER_TEMP/loyable-native.crt")
bash docs/loyable/qualification/n1-auth/prepare-native-build.sh
gradle_args=(--no-daemon -Pandroid.enableAdditionalTestOutput=true)
if [[ "${LOYABLE_NAV3_PROJECT:-}" == "1" ]]; then gradle_args+=(-p "$PWD/apps/android/loyable-navigation3"); fi
if test -f "$RUNNER_TEMP/loyable-central-offline"; then gradle_args+=(--offline); fi
if test -f "$RUNNER_TEMP/loyable-central-alternate"; then gradle_args+=(-I "$PWD/docs/loyable/qualification/n1-auth/central-alternate.init.gradle"); fi
result=0
gradle "${gradle_args[@]}" :loyable:connectedDebugAndroidTest "-Pandroid.testInstrumentationRunnerArguments.class=cm.naxa.loyable.RealNativeJourneysTest,cm.naxa.loyable.OfflineResponsiveTest" "-Pandroid.testInstrumentationRunnerArguments.loyableFixture=$fixture" "-Pandroid.testInstrumentationRunnerArguments.loyableCert=$cert" || result=$?
adb logcat -d -s LoyableQualification:E "*:S" || true
python3 - <<'PY'
import glob,xml.etree.ElementTree as ET
files=glob.glob('apps/android/loyable/build/outputs/androidTest-results/connected/**/*.xml',recursive=True)
cases=[c for f in files for c in ET.parse(f).getroot().iter('testcase') if any(n in c.get('classname','') for n in ['RealNativeJourneysTest','OfflineResponsiveTest'])]
for c in cases:
 for kind in ('failure','error'):
  e=c.find(kind)
  if e is not None:
   print('FAILED TEST:',c.get('name'))
   print('ASSERTION:',e.get('message','').splitlines()[0][:350] if e.get('message') else '')
   print('\n'.join((e.text or '').splitlines()[:30]))
names={c.get('name') for c in cases if not any(c.find(x) is not None for x in ['failure','error','skipped'])}
assert {'centralOperatorRealTotpProvisionAndRecovery','tenantUniversalAccountAndMembership','billingRealOwnerInteractions','propertyRealOwnerJourney','propertyMutationRecovery','maintenanceNativeLifecycle','supportNativeLifecycle','architectureManagerAssociateRealJourneys','b5OwnerPagesRealJourneys','livingOwnerDashboardCapture','livingTenantDashboardCapture','encryptedCopyReadOnlyAndResponsive','photoDetailNativeWindow'} <= names,names
print('LOYABLE_NATIVE_REAL_JOURNEYS_PASS: thirteen native scenarios passed, including independent mutation recovery, none skipped')
PY

exit "$result"
