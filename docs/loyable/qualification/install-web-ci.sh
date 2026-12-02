#!/usr/bin/env bash
set -euo pipefail
# Only modify the disposable runner checkout, never the repository root manifest.
cd apps/web/loyable
node --input-type=module - <<'JS'
import fs from "node:fs";
const p=JSON.parse(fs.readFileSync("package.json","utf8"));
// Pin published browser data after registry E404 on 1.5.497; local runner only.
p.overrides={...p.overrides,rollup:"4.64.7","electron-to-chromium":"1.5.496"};
p.devDependencies={...p.devDependencies,playwright:"1.51.1"};
fs.writeFileSync("package.json",JSON.stringify(p,null,2));
JS
npm install --workspaces=false --ignore-scripts --no-package-lock --fetch-retries=3
cd ../../..
mkdir -p node_modules
ln -sfn "$PWD/apps/web/loyable/node_modules/playwright" node_modules/playwright
