#!/usr/bin/env bash
set -euo pipefail
gradle --no-daemon :naxa-services:assembleDebug :naxa-services:assembleDebugAndroidTest
app="$(find apps/android/naxa-services/build/outputs/apk/debug -name '*.apk' -print -quit)"
testapk="$(find apps/android/naxa-services/build/outputs/apk/androidTest/debug -name '*.apk' -print -quit)"
test -s "$app"; test -s "$testapk"
adb install -r "$app"
adb install -r "$testapk"
pkg=cm.naxa.naxaservices
runner="$pkg.test/androidx.test.runner.AndroidJUnitRunner"
adb shell svc wifi enable
adb shell svc data enable
failed=0
for account in 1 2; do
  adb shell am force-stop "$pkg"
  adb shell pm clear "$pkg" >/dev/null
  adb shell run-as "$pkg" mkdir -p files
  node -e 'const e=process.env;const a=process.argv[1]==="1"?[e.NS_E2E_PROMOTER_LOGIN,e.NS_E2E_PROMOTER_PASSWORD]:[e.NS_E2E_OTHER_TENANT_LOGIN,e.NS_E2E_OTHER_TENANT_PASSWORD];if(!a.every(Boolean))process.exit(1);process.stdout.write(JSON.stringify({login:a[0],password:a[1]}))' "$account" | adb shell -T 'run-as cm.naxa.naxaservices sh -c "umask 077; cat > files/ns-hosted-ui-input.json"'
  log="$RUNNER_TEMP/ns-native-ui-$account.log"
  if adb shell am instrument -w -r -e class cm.naxa.naxaservices.HostedBusinessNavigationUiTest -e nsHostedBusinessUi true "$runner" > "$log" 2>&1 && grep -q 'OK (1 test)' "$log" && ! grep -qE 'FAILURES!!!|INSTRUMENTATION_FAILED|shortMsg=' "$log"; then
    echo "NS_NATIVE_HOSTED_UI_ACCOUNT_PASS $account"
  else
    echo "NS_NATIVE_HOSTED_UI_ACCOUNT_FAIL $account"
    grep -oE 'NS_NATIVE_HOSTED_UI_FAILED_STAGE_[a-z0-9_]+' "$log" | sort -u || true
    failed=1
  fi
  adb shell run-as "$pkg" rm -f files/ns-hosted-ui-input.json || true
  rm -f "$log"
  adb shell pm clear "$pkg" >/dev/null
done
# Explicit pass/fail for the password UI regression; no hosted credentials.
log="$RUNNER_TEMP/ns-native-password-policy.log"
if adb shell am instrument -w -r -e class cm.naxa.naxaservices.PasswordRotationUiInstrumentedTest "$runner" > "$log" 2>&1 && grep -q 'OK (1 test)' "$log" && ! grep -qE 'FAILURES!!!|INSTRUMENTATION_FAILED|shortMsg=' "$log"; then
  echo 'M01_NATIVE_PASSWORD_UI_EXACT_PASS'
else
  echo 'M01_NATIVE_PASSWORD_UI_EXACT_FAIL'; failed=1
fi
rm -f "$log"
exit "$failed"
