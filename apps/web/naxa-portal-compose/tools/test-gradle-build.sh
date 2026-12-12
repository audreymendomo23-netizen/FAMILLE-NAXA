#!/usr/bin/env bash
set -euo pipefail
script="$(cd "$(dirname "$0")" && pwd)/gradle-build.sh"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/bin"
cat > "$work/bin/gradle" <<'MOCK'
#!/usr/bin/env bash
n=$(cat "$STATE" 2>/dev/null || echo 0); n=$((n+1)); echo "$n" > "$STATE"
case "$SCENARIO:$n" in
  cached:1|missing:2|transient:3|cold:2) exit 0;;
  missing:1|transient:1|online_code:1|persistent:1) echo "Plugin Repositories (could not resolve plugin artifact 'org.jetbrains.kotlin.multiplatform:org.jetbrains.kotlin.multiplatform.gradle.plugin:2.4.20')"; exit 1;;
  cold:1) echo 'No cached version available for offline mode'; exit 1;;
  transient:2|persistent:2|persistent:3) echo 'Received status code 429 from server: Too Many Requests'; exit 1;;
  code:1|online_code:2) echo 'e: Portal.kt: unresolved reference'; exit 1;;
  *) echo "Unexpected invocation $SCENARIO:$n"; exit 99;;
esac
MOCK
printf '#!/bin/sh\nexit 0\n' > "$work/bin/sleep"
chmod +x "$work/bin/gradle" "$work/bin/sleep"
export PATH="$work/bin:$PATH" STATE="$work/state"
cd "$work"
for spec in cached:0:1 missing:0:2 cold:0:2 transient:0:3 code:1:1 online_code:1:2 persistent:1:3; do
    IFS=: read -r SCENARIO expected calls <<< "$spec"; export SCENARIO
    rm -f "$STATE"
    status=0; bash "$script" wasmJsBrowserDistribution > "$work/result" 2>&1 || status=$?
    if [[ "$status" != "$expected" || "$(cat "$STATE")" != "$calls" ]]; then cat "$work/result"; echo "FAIL $spec"; exit 1; fi
    echo "PASS $SCENARIO ($calls calls, exit $status)"
done
