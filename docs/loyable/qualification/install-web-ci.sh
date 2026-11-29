#!/usr/bin/env bash
set -euo pipefail
# Only modify the disposable runner checkout, never the repository root manifest.
cd apps/web/loyable
node --input-type=module - <<'JS'
import fs from "node:fs";
const p=JSON.parse(fs.readFileSync("package.json","utf8"));
p.overrides={...p.overrides,rollup:"4.64.7"};
p.devDependencies={...p.devDependencies,playwright:"1.51.1"};
fs.writeFileSync("package.json",JSON.stringify(p,null,2));
JS
npm install --workspaces=false --ignore-scripts --no-package-lock --fetch-retries=3
cd ../../..
mkdir -p node_modules
ln -sfn "$PWD/apps/web/loyable/node_modules/playwright" node_modules/playwright
