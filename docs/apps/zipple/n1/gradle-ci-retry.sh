#!/usr/bin/env bash
# Same ZIPPLE tasks; bounded retries only for dependency HTTP 429, never test failures.
set -euo pipefail
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
for attempt in 1 2 3; do
  set +e
  gradle "$@" 2>&1 | tee "$log"
  rc=${PIPESTATUS[0]}
  set -e
  if [ "$rc" -eq 0 ]; then exit 0; fi
  if [ "$attempt" -eq 3 ] || ! grep -Eq 'Could not resolve|Could not get resource' "$log" || ! grep -Eq 'status code 429|429.*Too Many Requests' "$log" || grep -Eq 'Tests [0-9]+/[0-9]+ completed|There were failing tests|:zipple:testDebugUnitTest FAILED|:zipple:connectedDebugAndroidTest FAILED|:zipple:compileDebugKotlin FAILED' "$log"; then exit "$rc"; fi
  echo "::warning::ZIPPLE Maven dependency HTTP 429 retry $attempt/2"
  sleep "$((attempt * 30))"
done
exit 1
