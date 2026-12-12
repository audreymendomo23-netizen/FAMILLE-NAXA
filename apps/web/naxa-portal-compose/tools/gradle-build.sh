#!/usr/bin/env bash
set -euo pipefail
task="${1:-}"
case "$task" in wasmJsBrowserDistribution|wasmJsBrowserTest) ;; *) exit 2 ;; esac
mkdir -p build/qualification
log="build/qualification/$task.log"
: > "$log"
run_gradle() {
    local phase="$1"; shift
    local status
    echo "=== $phase ===" | tee -a "$log"
    set +e
    gradle --no-daemon "$@" "$task" 2>&1 | tee "build/qualification/$task-$phase.log" | tee -a "$log"
    status=${PIPESTATUS[0]}
    set -e
    return "$status"
}
if run_gradle offline --offline; then exit 0; else status=$?; fi
phase_log="build/qualification/$task-offline.log"
if ! grep -Eiq 'no cached version|not available for offline mode|offline mode|not available in cache|no cached resource|not cached|could not resolve plugin artifact' "$phase_log"; then exit "$status"; fi
if run_gradle online; then exit 0; else status=$?; fi
phase_log="build/qualification/$task-online.log"
if ! grep -Eiq 'Received status code (429|502|503|504)|Too Many Requests' "$phase_log"; then exit "$status"; fi
echo 'Transient repository refusal; one delayed retry.' | tee -a "$log"
sleep 120
run_gradle retry
