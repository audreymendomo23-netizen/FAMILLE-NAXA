#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
test "$(node -p 'process.versions.node.split(".")[0]')" = 22
npm install --workspace @famille/naxa-security-web --include-workspace-root=false --ignore-scripts
npm run build --workspace @famille/naxa-security-web
dist=apps/web/naxa-security/dist
for f in index.html sw.js manifest.webmanifest icon.svg; do test -s "$dist/$f"; done
sha="$(git rev-parse HEAD)"
if [ -n "${CF_PAGES_COMMIT_SHA:-}" ]; then test "$CF_PAGES_COMMIT_SHA" = "$sha"; fi
printf '{"application":"naxa-security","commit":"%s","profile":"preproduction"}\n' "$sha" > "$dist/release.json"
