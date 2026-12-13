#!/usr/bin/env bash
# GRILLAD only: use proven Firebase cache-first strategy for both build variants.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${GITHUB_REPOSITORY:-}" == audreymendomo23-netizen/FAMILLE-NAXA && "${GITHUB_REF:-}" == refs/heads/work/grillad-foundation-20261127 ]] || exit 2
variant=legacy
if [[ "${1:-}" == --navigation3 ]]; then variant=nav3; shift; fi
for task in "$@"; do [[ "$task" == :grillad:* ]] || exit 2; done
[[ $# -gt 0 ]] || exit 2
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
build=(gradle --no-daemon --no-parallel --max-workers=2 --stacktrace)
if [[ "$variant" == nav3 ]]; then
 build+=(-p apps/android/grillad-navigation3)
else
 cat > "$tmp/grillad-plugin.init.gradle" <<'GRADLE'
beforeSettings { s ->
 s.pluginManagement.resolutionStrategy.eachPlugin {
  if (requested.id.id == 'com.google.devtools.ksp' && requested.version == '2.0.20-1.0.25') {
   useModule("com.google.devtools.ksp:symbol-processing-gradle-plugin:2.0.20-1.0.25")
  }
 }
}
GRADLE
 build+=(-I "$tmp/grillad-plugin.init.gradle")
fi
build+=("$@")
if "${build[@]}" --offline 2>&1 | tee "$tmp/offline.log"; then exit 0; else rc=$?; fi
if ! grep -Eiq 'no cached (version|resource|listing)|not available for offline mode|offline mode.*(available|cached)|plugin .* was not found|could not resolve plugin artifact' "$tmp/offline.log"; then exit "$rc"; fi
echo 'GRILLAD_OFFLINE_CACHE_INCOMPLETE: resolving pinned dependencies'
for attempt in 1 2 3; do
 if "${build[@]}" 2>&1 | tee "$tmp/attempt.log"; then exit 0; else rc=$?; fi
 if (( attempt == 3 )) || ! grep -Eiq "status code 429|HTTP[^[:digit:]]*429|429[[:space:]]+Too Many Requests|could not resolve plugin artifact 'com.google.devtools.ksp:(symbol-processing-gradle-plugin|com.google.devtools.ksp.gradle.plugin):2.0.20-1.0.25'" "$tmp/attempt.log"; then exit "$rc"; fi
 delay=120
 if (( attempt == 2 )); then delay=300; fi
 echo "GRILLAD_DEPENDENCY_RETRY $((attempt+1))/3 delay=${delay}s"
 sleep "$delay"
done
