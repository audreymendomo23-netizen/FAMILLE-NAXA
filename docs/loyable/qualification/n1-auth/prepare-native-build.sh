#!/usr/bin/env bash
# Resolve dependencies before running any stateful instrumentation. Retry only confirmed Maven Central throttling.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
log=$(mktemp)
trap 'rm -f "$log"' EXIT
tasks=(:loyable:assembleDebug :loyable:assembleDebugAndroidTest)
project_args=()
if [[ "${LOYABLE_NAV3_PROJECT:-}" == "1" ]]; then project_args=(-p "$root/apps/android/loyable-navigation3"); fi
# A marker records the selected repository for the subsequent single test invocation.
marker="$RUNNER_TEMP/loyable-central-alternate"
offline_marker="$RUNNER_TEMP/loyable-central-offline"
rm -f "$marker" "$offline_marker"
# Navigation 3 already restores its Gradle cache. Prefer it when the full dependency set is present.
if [[ "${LOYABLE_NAV3_PROJECT:-}" == "1" ]]; then
  if gradle "${project_args[@]}" --no-daemon --offline "${tasks[@]}" 2>&1 | tee "$log"; then
    touch "$offline_marker"
    exit 0
  fi
  if ! grep -Eqi 'no cached .*available for offline mode|not available for offline mode' "$log"; then exit 1; fi
  echo "LOYABLE_GRADLE_CACHE_MISS: restore missing dependencies from the official repositories"
fi
if gradle "${project_args[@]}" --no-daemon "${tasks[@]}" 2>&1 | tee "$log"; then exit 0; fi
if ! grep -Eq 'repo\.maven\.apache\.org.*(status code 429|Too Many Requests)' "$log"; then exit 1; fi
echo "Maven Central 429 confirmed; retrying dependency resolution on official alternate host"
gradle "${project_args[@]}" --no-daemon -I "$root/docs/loyable/qualification/n1-auth/central-alternate.init.gradle" "${tasks[@]}"
touch "$marker"
