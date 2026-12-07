#!/usr/bin/env bash
set -euo pipefail
cleanup(){ adb shell wm size reset; adb shell wm density reset; }
trap cleanup EXIT
adb shell wm density 160
for size in 360x640 640x360 820x1100; do
  adb shell wm size "$size"
  adb shell wm size | grep -F "$size"
  gradle --no-daemon :loyable:connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.class=cm.naxa.loyable.OfflineResponsiveTest
  python3 - <<'PY'
import glob,xml.etree.ElementTree as ET
files=glob.glob('apps/android/loyable/build/outputs/androidTest-results/connected/**/*.xml',recursive=True)
cases=[c for f in files for c in ET.parse(f).getroot().iter('testcase') if 'OfflineResponsiveTest' in c.get('classname','')]
assert any(c.get('name')=='encryptedCopyReadOnlyAndResponsive' and all(c.find(k) is None for k in ['failure','error','skipped']) for c in cases), 'offline native test not executed successfully'
assert all(all(c.find(k) is None for k in ['failure','error','skipped']) for c in cases), 'offline native test failure'
PY
  echo "LOYABLE_NATIVE_OFFLINE_RESPONSIVE_PASS $size"
done
