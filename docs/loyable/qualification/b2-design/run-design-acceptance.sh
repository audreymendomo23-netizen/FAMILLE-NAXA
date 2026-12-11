#!/usr/bin/env bash
set -euo pipefail
args=(-p apps/android/loyable-navigation3 --no-daemon -Pandroid.enableAdditionalTestOutput=true)
if test -f "$RUNNER_TEMP/loyable-central-alternate"; then args+=(-I "$PWD/docs/loyable/qualification/n1-auth/central-alternate.init.gradle"); fi
mkdir -p living-b2-evidence
result=0
gradle "${args[@]}" :loyable:connectedDebugAndroidTest '-Pandroid.testInstrumentationRunnerArguments.class=cm.naxa.loyable.LivingDesignAcceptanceTest' || result=$?
python3 - <<'PY'
import glob, json, xml.etree.ElementTree as ET
files=glob.glob('apps/android/loyable/build/outputs/androidTest-results/connected/**/*.xml',recursive=True)
cases=[c for f in files for c in ET.parse(f).getroot().iter('testcase') if c.get('classname','').endswith('.LivingDesignAcceptanceTest')]
expected={'designStatesAndAccessibility','businessReadoutsLargeFontRtl','detailRevealSingleActionAndReturn'}
passed=[c.get('name') for c in cases if not any(c.find(k) is not None for k in ('failure','error','skipped'))]
report={'expected':sorted(expected),'passed':sorted(passed),'total':len(cases)}
with open('living-b2-evidence/acceptance.json','w') as out:json.dump(report,out,indent=2)
assert len(cases)==len(expected) and set(passed)==expected,report
print('LOYABLE_B2_COMPONENT_ACCEPTANCE_PASS: 3/3 synthetic component journeys; not physical camera or full application acceptance')
PY
for name in b2-p1-states.png b2-p2-rtl-large-font.png b2-p3-detail.png; do
 file=$(find apps/android/loyable/build/outputs/connected_android_test_additional_output -type f -name "$name" -print -quit 2>/dev/null || true)
 if test -z "$file" || ! test -s "$file"; then echo "Missing synthetic evidence: $name"; result=1; else cp "$file" "living-b2-evidence/$name"; fi
done
exit "$result"
