#!/usr/bin/env bash
set -euo pipefail
hosted_refresh=$(node docs/apps/zipple/n1/hosted/android-qualification-token.mjs)
printf '::add-mask::%s\n' "$hosted_refresh"
bash docs/apps/zipple/n1/gradle-ci-retry.sh --no-daemon \
  --init-script docs/apps/zipple/n1/zipple-zxing-mirror.init.gradle \
  :zipple:connectedDebugAndroidTest \
  -PZIPPLE_API_URL=https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/zipple-n1 \
  -PZIPPLE_BUSINESS_API_URL=https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/zipple-business \
  -Pandroid.testInstrumentationRunnerArguments.class=cm.naxa.zipple.ZippleHostedBusinessTest \
  -Pandroid.testInstrumentationRunnerArguments.zippleHostedEvent=9bc54010-2430-4f1d-8ebe-2c7834f04bc1 \
  "-Pandroid.testInstrumentationRunnerArguments.zippleHostedRefresh=$hosted_refresh"
unset hosted_refresh
python3 - <<'PY'
from pathlib import Path
from xml.etree import ElementTree
root=Path('apps/android/zipple/build/outputs/androidTest-results/connected/debug')
cases=[c for x in root.rglob('*.xml') for c in ElementTree.parse(x).iter('testcase')
       if c.get('classname')=='cm.naxa.zipple.ZippleHostedBusinessTest']
assert len(cases)==1 and cases[0].get('name')=='hostedBusinessAndSync'
assert not any(cases[0].find(tag) is not None for tag in ('failure','error','skipped'))
print('ZIPPLE_ANDROID_HOSTED_BUSINESS_AND_SYNC_PASS')
PY
