#!/usr/bin/env bash
# Same fresh-window approach as the qualified configured Android startup smoke.
# This gate tests ONLY the unconfigured demo APK: no hosted credentials or network.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${GITHUB_REPOSITORY:-}" == audreymendomo23-netizen/FAMILLE-NAXA && "${GITHUB_REF:-}" == refs/heads/work/grillad-foundation-20261127 ]] || exit 1
apk=apps/android/grillad/build/outputs/apk/debug/grillad-debug.apk
test -s "$apk"
tmp="$(mktemp -d)"
remote=/sdcard/grillad-demo-window.xml
cleanup(){
  adb shell svc wifi enable >/dev/null 2>&1 || true
  adb shell svc data enable >/dev/null 2>&1 || true
  adb shell wm user-rotation lock 0 >/dev/null 2>&1 || true
  adb shell wm user-rotation free >/dev/null 2>&1 || true
  adb shell wm size reset >/dev/null 2>&1 || true
  adb shell wm density reset >/dev/null 2>&1 || true
  adb shell rm -f "$remote" >/dev/null 2>&1 || true
  adb uninstall cm.naxa.grillad >/dev/null 2>&1 || true
  rm -rf "$tmp"
}
trap cleanup EXIT
adb shell wm size 1080x1920
adb shell wm density 420
# Drive the display through WindowManager rather than asynchronous settings writes.
adb shell wm user-rotation lock 0
adb shell wm user-rotation
adb install -r "$apk"
adb shell pm clear cm.naxa.grillad | grep -Fx 'Success'
launch(){
  adb shell am start -W -n cm.naxa.grillad/.MainActivity > "$tmp/launch.txt"
  grep -Eq '^Status: ok' "$tmp/launch.txt"
  adb shell pidof cm.naxa.grillad >/dev/null
}
wait_demo(){
  local stage="$1" rotation="$2" rc
  for i in $(seq 1 24); do
    rm -f "$tmp/window.xml"
    adb shell rm -f "$remote" >/dev/null
    if timeout 12s adb shell uiautomator dump "$remote" >/dev/null 2>&1 && adb pull "$remote" "$tmp/window.xml" >/dev/null 2>&1; then
      rc=0
      python3 - "$tmp/window.xml" "$rotation" <<'PY' || rc=$?
import sys, xml.etree.ElementTree as ET
try:
    root=ET.parse(sys.argv[1]).getroot()
except (OSError, ET.ParseError):
    sys.exit(2)
nodes=list(root.iter('node'))
own=[n for n in nodes if n.get('package')=='cm.naxa.grillad']
brand=any(n.get('text')=='GrillaD' or n.get('content-desc')=='GrillaD' for n in own)
demo=any(n.get('text','').startswith('Démo locale — aucune donnée réelle.') for n in own)
home=any(n.get('text')=='Accueil' for n in own)
dialogs=[n for n in nodes if n.get('resource-id')=='android:id/alertTitle']
# Only the known emulator launcher ANR may be dismissed, never an app error.
launcher=any(n.get('package')=='android' and n.get('text','').startswith("Pixel Launcher isn") for n in dialogs)
if launcher and len(dialogs)==1:
    sys.exit(3)
if dialogs:
    print('BLOCKED: system error dialog present')
    sys.exit(4)
rotation=root.get('rotation')
print(f'WINDOW app={bool(own)} brand={brand} demo={demo} home={home} rotation={rotation}')
sys.exit(0 if brand and demo and home and rotation==sys.argv[2] else 2)
PY
      if [ "$rc" = 0 ]; then adb shell pidof cm.naxa.grillad >/dev/null; echo "PASS: $stage foreground demo rotation=$rotation"; return 0; fi
      if [ "$rc" = 4 ]; then return 1; fi
      if [ "$rc" = 3 ]; then
        python3 - "$tmp/window.xml" <<'PY'
import re, subprocess, sys, xml.etree.ElementTree as ET
nodes=list(ET.parse(sys.argv[1]).getroot().iter('node'))
assert any(n.get('package')=='android' and n.get('resource-id')=='android:id/alertTitle' and n.get('text','').startswith("Pixel Launcher isn") for n in nodes)
buttons=[n for n in nodes if n.get('package')=='android' and n.get('resource-id')=='android:id/aerr_close']
assert len(buttons)==1
x1,y1,x2,y2=map(int,re.findall(r'\d+',buttons[0].get('bounds','')))
subprocess.run(['adb','shell','input','tap',str((x1+x2)//2),str((y1+y2)//2)],check=True)
PY
        launch
      fi
    else
      echo "WINDOW $stage dump unavailable attempt=$i"
    fi
    sleep 2
  done
  adb shell wm user-rotation >&2 || true
  adb shell dumpsys window displays > "$tmp/displays.txt" || true
  grep -E 'mRotation=|mUserRotation=|mUserRotationMode=|mCurrentAppOrientation=|mLastOrientation=|mFixedToUserRotation=' "$tmp/displays.txt" >&2 || true
  echo "BLOCKED: $stage fresh foreground demo not verified" >&2
  return 1
}
launch
wait_demo STARTUP 0
adb shell wm user-rotation lock 1
adb shell wm user-rotation
wait_demo ROTATION 1
adb shell svc wifi disable
adb shell svc data disable
# Demonstrate actual lack of a default network before the cold restart.
offline=0
for i in $(seq 1 15); do
  adb shell dumpsys connectivity > "$tmp/connectivity.txt"
  if grep -Eq '^[[:space:]]*Active default network: none[[:space:]]*$' "$tmp/connectivity.txt"; then offline=1; break; fi
  sleep 1
done
[ "$offline" = 1 ] || { echo 'BLOCKED: offline state not confirmed'; exit 1; }
echo 'PASS: no active default network'
# Verify offline startup with an explicit display state, then rotate while offline.
adb shell wm user-rotation lock 0
adb shell am force-stop cm.naxa.grillad
launch
wait_demo OFFLINE_RESTART 0
adb shell wm user-rotation lock 1
wait_demo OFFLINE_ROTATION 1
# Cleanup is an assertion as well as a trap.
adb shell svc wifi enable
adb shell svc data enable
adb uninstall cm.naxa.grillad | grep -Fx 'Success'
echo 'PASS: virtual device APK installation, launch, rotation and offline restart (demo only)'
