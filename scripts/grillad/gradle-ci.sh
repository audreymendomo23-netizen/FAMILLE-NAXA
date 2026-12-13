#!/usr/bin/env bash
# Dedicated GRILLAD runner; retry only explicit Maven throttling or the existing plugin marker failure.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${GITHUB_REPOSITORY:-}" == audreymendomo23-netizen/FAMILLE-NAXA && "${GITHUB_REF:-}" == refs/heads/work/grillad-foundation-20261127 ]] || exit 2
for task in "$@"; do [[ "$task" == :grillad:* ]] || exit 2; done
[[ $# -gt 0 ]] || exit 2
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
# Same artifact/version as declared plugin, direct Maven resolution when marker unavailable.
# No shared Gradle settings, repository trust changes, or version substitution.
cat > "$tmp/grillad-plugin.init.gradle" <<'GRADLE'
beforeSettings { s ->
 // KSP is published on Maven Central; avoid a failed Google/Portal marker lookup.
 s.pluginManagement.repositories.exclusiveContent {
  forRepository { maven { name = 'GrilladKspCentral'; url = uri('https://repo.maven.apache.org/maven2') } }
  filter { includeGroup('com.google.devtools.ksp') }
 }
 s.pluginManagement.resolutionStrategy.eachPlugin {
  if (requested.id.id == 'com.google.devtools.ksp' && requested.version == '2.0.20-1.0.25') {
   useModule("com.google.devtools.ksp:symbol-processing-gradle-plugin:2.0.20-1.0.25")
  }
 }
}
GRADLE
fallback=1
ksp_retries=0
throttle_retries=0
attempt=0
while :; do
 attempt=$((attempt+1))
 args=(--no-daemon --stacktrace)
 if [[ "$fallback" == 1 ]]; then args+=(-I "$tmp/grillad-plugin.init.gradle"); fi
 log="$tmp/attempt-$attempt.log"
 if gradle "${args[@]}" "$@" 2>&1 | tee "$log"; then exit 0; fi
 # Never force a refresh after 429: reuse successfully cached dependencies.
 if grep -Eq 'Received status code 429 from server|HTTP (status )?429([[:space:]]|:|$)' "$log"; then
  if [[ "$throttle_retries" -ge 2 ]]; then echo 'GRILLAD_MAVEN_THROTTLE_EXHAUSTED'; exit 1; fi
  throttle_retries=$((throttle_retries+1))
  delay=$((15*3**(throttle_retries-1)))
  echo "GRILLAD_MAVEN_THROTTLE_RETRY $throttle_retries/2 delay=${delay}s"
  sleep "$delay"
  continue
 fi
 # Retry the exact pinned KSP artifact only; do not hide compiler/test failures.
 if grep -Eq "could not resolve plugin artifact 'com.google.devtools.ksp:(symbol-processing-gradle-plugin|com.google.devtools.ksp.gradle.plugin):2.0.20-1.0.25'" "$log"; then
  if [[ "$ksp_retries" -ge 2 ]]; then echo 'GRILLAD_KSP_RESOLUTION_EXHAUSTED'; exit 1; fi
  ksp_retries=$((ksp_retries+1))
  delay=$((20*3**(ksp_retries-1)))
  echo "GRILLAD_KSP_RESOLUTION_RETRY $ksp_retries/2 delay=${delay}s"
  sleep "$delay"
  continue
 fi
 # Compilation, test, authentication and unrelated infrastructure errors remain failures.
 exit 1
done
