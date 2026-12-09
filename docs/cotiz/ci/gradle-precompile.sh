#!/usr/bin/env bash
# Retry only dependency-resolution throttling during build preparation, never a live recipe.
set -euo pipefail
log=$(mktemp)
trap 'rm -f "$log"' EXIT
for attempt in 1 2 3; do
  set +e
  gradle "$@" 2>&1 | tee "$log"
  statuses=("${PIPESTATUS[@]}")
  set -e
  rc=${statuses[0]}
  if (( statuses[1] != 0 )); then exit "${statuses[1]}"; fi
  if (( rc == 0 )); then exit 0; fi
  if (( attempt == 3 )) || ! grep -Fq 'repo.maven.apache.org/maven2/' "$log" || ! grep -Fq 'Received status code 429' "$log" || ! grep -Eq 'Could not resolve|Could not GET' "$log"; then
    exit "$rc"
  fi
  delay=$((20 * attempt + RANDOM % 11))
  printf 'COTIZ_GRADLE_DEPENDENCY_THROTTLED: attempt %s/3; retry in %ss\n' "$attempt" "$delay"
  sleep "$delay"
done
