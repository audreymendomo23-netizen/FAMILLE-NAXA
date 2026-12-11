#!/usr/bin/env bash
# CI only: bounded retry of transient dependency downloads; never ignore build failures.
set -euo pipefail
delay="${GRADLE_CI_RETRY_DELAY_SECONDS:-30}"
[[ "$delay" =~ ^[0-9]{1,3}$ ]] && (( delay <= 120 )) || { echo "Invalid retry delay" >&2; exit 2; }
(( $# > 0 )) || { echo "Gradle command required" >&2; exit 2; }
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
for attempt in 1 2 3; do
  set +e
  "$@" 2>&1 | tee "$log"
  statuses=("${PIPESTATUS[@]}")
  set -e
  code="${statuses[0]}"
  (( statuses[1] == 0 )) || exit "${statuses[1]}"
  if (( code == 0 )); then
    echo "GRADLE_CI_SUCCESS attempt=$attempt"
    exit 0
  fi
  if (( attempt == 3 )) || ! grep -Eq 'Received status code (429|502|503|504) from server' "$log" || ! grep -Eq 'Could not (GET|download|resolve|get resource)' "$log"; then
    echo "GRADLE_CI_FAILURE attempt=$attempt exit=$code" >&2
    exit "$code"
  fi
  # A compiler or assertion failure is not a dependency outage.
  if grep -Eq '(^e: |Compilation error|There were failing tests|Failed to flatten XML|AssertionError)' "$log"; then
    echo "GRADLE_CI_NON_NETWORK_FAILURE exit=$code" >&2
    exit "$code"
  fi
  echo "GRADLE_CI_TRANSIENT_DOWNLOAD attempt=$attempt; bounded retry in $((delay*attempt))s" >&2
  sleep "$((delay*attempt))"
done
exit 1
