#!/usr/bin/env bash
set -euo pipefail
adb reverse tcp:4443 tcp:4443
set -a
source "$RUNNER_TEMP/zipple-business.env"
set +a
export ZIPPLE_TLS_KEY="$RUNNER_TEMP/zipple-ci.key" ZIPPLE_TLS_CERT="$RUNNER_TEMP/zipple-ci.crt"
bash docs/apps/zipple/n2-n5/local-edge-ready.sh
log="$RUNNER_TEMP/zipple-native-proof.log"
node --test docs/apps/zipple/n2-n5/local-business-device.test.mjs | tee "$log"
case "${ZIPPLE_NATIVE_CASE:-all}" in
  all) python3 docs/apps/zipple/n2-n5/recovery-evidence.py capture-browser android-native "$log" ;;
  cash|erp|profile|support|hr|rooms|bills|loyalty|delivery)
    grep -Fxq "# ZIPPLE_NATIVE_SEGMENT_GATE_PASS $ZIPPLE_NATIVE_CASE" "$log"
    mkdir -p "$RUNNER_TEMP/zipple-workspace-evidence"
    printf '{"commit":"%s","suite":"android-native","segment":"%s","result":"PASS"}\n' "$GITHUB_SHA" "$ZIPPLE_NATIVE_CASE" > "$RUNNER_TEMP/zipple-workspace-evidence/native-segment-$ZIPPLE_NATIVE_CASE.json"
    ;;
  *) exit 1 ;;
esac
