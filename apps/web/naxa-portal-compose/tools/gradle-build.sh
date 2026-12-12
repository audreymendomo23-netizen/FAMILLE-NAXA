#!/usr/bin/env bash
# Only retry a demonstrated transient repository error; never retry compilation errors.
set -euo pipefail
task="$1"
case "$task" in wasmJsBrowserDistribution|wasmJsBrowserTest) ;; *) exit 2 ;; esac
mkdir -p build/qualification
log="build/qualification/$task.log"
set +e
gradle --no-daemon --offline "$task" 2>&1 | tee "$log"
status=${PIPESTATUS[0]}
set -e
if [[ $status -eq 0 ]]; then exit 0; fi
if ! grep -Eiq 'no cached version|not available for offline mode|offline mode|not available in cache|no cached resource|not cached' "$log"; then exit "$status"; fi
set +e
gradle --no-daemon "$task" 2>&1 | tee -a "$log"
status=${PIPESTATUS[0]}
set -e
if [[ $status -eq 0 ]]; then exit 0; fi
if ! grep -Eiq 'Received status code (429|502|503|504)|Too Many Requests' "$log"; then exit "$status"; fi
echo "Transient dependency server refusal; waiting before one bounded retry."
sleep 120
gradle --no-daemon "$task" 2>&1 | tee -a "$log"
