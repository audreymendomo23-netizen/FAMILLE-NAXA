#!/usr/bin/env bash
# BOOTIK-only CI: reuse the existing Maven Central endpoints and Gradle cache.
set -euo pipefail
[[ "$GITHUB_ACTIONS" == true && "$GITHUB_REPOSITORY" == audreymendomo23-netizen/FAMILLE-NAXA && "$GITHUB_REF" == refs/heads/work/bootik-n0-20261126 ]] || exit 2
logs="$RUNNER_TEMP/bootik-gradle-diagnostics"
mkdir -p "$logs"
tasks=(:bootik:testDebugUnitTest :bootik:assembleDebug :bootik:assembleDebugAndroidTest)
delays=(30 90 120)
for attempt in 1 2 3 4; do
  alternate=false
  if (( attempt % 2 == 0 )); then alternate=true; fi
  log="$logs/attempt-$attempt.log"
  echo "BOOTIK Gradle attempt $attempt/4 (alternate=$alternate)"
  if BOOTIK_CI_CENTRAL_ALTERNATE="$alternate" gradle --no-daemon --max-workers=2 "${tasks[@]}" 2>&1 | tee "$log"; then
    echo BOOTIK_GRADLE_QUALIFICATION_PASS
    exit 0
  else
    rc=$?
  fi
  # Only a real Maven dependency download 429 justifies retrying.
  if ! grep -Eiq 'https://(repo\.maven\.apache\.org|repo1\.maven\.org)/maven2/.*(status code 429|Too Many Requests)' "$log"; then
    echo "::error::Gradle failed without a Maven Central HTTP 429; no retry"
    exit "$rc"
  fi
  if (( attempt == 4 )); then
    echo "::error::Maven Central still rate limited after four attempts"
    exit "$rc"
  fi
  delay="${delays[attempt-1]}"
  echo "Maven Central HTTP 429; retry after ${delay}s with the existing dependency cache."
  sleep "$delay"
done
exit 1
