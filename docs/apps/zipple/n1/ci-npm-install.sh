#!/usr/bin/env bash
# ZIPPLE CI only. No global installs or production changes.
set -euo pipefail
[[ "$GITHUB_ACTIONS" == true && -n "$GITHUB_WORKSPACE" && "$(pwd -P)" == "$(cd "$GITHUB_WORKSPACE" && pwd -P)" && -n "$RUNNER_TEMP" ]] || { echo ZIPPLE_CI_ONLY >&2; exit 2; }
mode="$1"
shift
common=(--ignore-scripts --no-audit --no-fund --prefer-offline --fetch-retries=1 --fetch-retry-mintimeout=1000 --fetch-retry-maxtimeout=5000 --fetch-timeout=30000)
log="$(mktemp "$RUNNER_TEMP/zipple-npm.XXXXXX")"
trap 'rm -f "$log"' EXIT
retry_install() {
  local attempt status
  for attempt in 1 2 3; do
    if timeout --signal=TERM --kill-after=10s 240s npm "$@" "${common[@]}" 2>&1 | tee "$log"; then
      echo "ZIPPLE_NPM_INSTALL_PASS attempt=$attempt mode=$mode"
      return 0
    else
      status=$?
    fi
    if grep -Eqi '^npm (error|ERR!) code (E404|ETARGET|ERESOLVE|EINTEGRITY|E401|E403|ENOSPC|EBADENGINE)([[:space:]]|$)' "$log" ||
       ! grep -Eqi '^npm (error|ERR!) code (ECONNRESET|ETIMEDOUT|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|E502|E503|E504|E429)([[:space:]]|$)' "$log"; then
      return "$status"
    fi
    if [ "$attempt" = 3 ]; then return "$status"; fi
    echo "ZIPPLE_NPM_TRANSPORT_RETRY mode=$mode attempt=$attempt"
    sleep "$((attempt * 2))"
  done
}
case "$mode" in
  workspace)
    [[ $# -ge 1 && $# -le 2 ]] || exit 2
    args=()
    for app in "$@"; do
      case "$app" in @famille/zipple-web|@famille/admin-console) args+=(--workspace "$app");; *) exit 2;; esac
    done
    retry_install install "${args[@]}" --include-workspace-root=false
    ;;
  tools)
    [[ $# -ge 1 && $# -le 3 ]] || exit 2
    prefix="$RUNNER_TEMP/zipple-ci-tools"
    mkdir -p "$prefix" node_modules
    node --input-type=module - "$prefix" "$@" <<'JS'
import {writeFileSync,existsSync,readFileSync} from "node:fs";
import {join} from "node:path";
const [prefix,...specs]=process.argv.slice(2);
const approved={"pg@8.13.3":["pg","8.13.3"],"playwright@1.51.1":["playwright","1.51.1"],"fake-indexeddb@6.0.0":["fake-indexeddb","6.0.0"]};
const dependencies={};
for(const spec of specs){const entry=approved[spec];if(!entry||dependencies[entry[0]])throw Error("ZIPPLE_CI_TOOL_NOT_ALLOWED");dependencies[entry[0]]=entry[1]}
const manifest=JSON.stringify({name:"zipple-ci-tools",version:"1.0.0",private:true,dependencies},null,2)+"\n";
const file=join(prefix,"package.json");
if(existsSync(file)&&readFileSync(file,"utf8")!==manifest)throw Error("ZIPPLE_CI_TOOL_PLAN_CHANGED");
writeFileSync(file,manifest);
JS
    retry_install --prefix "$prefix" --workspaces=false install
    node --input-type=module - "$prefix" <<'JS'
import {readFileSync,lstatSync,symlinkSync,realpathSync} from "node:fs";
import {join,resolve} from "node:path";
const prefix=process.argv[2],manifest=JSON.parse(readFileSync(join(prefix,"package.json"),"utf8"));
for(const [name,version] of Object.entries(manifest.dependencies)){
 const source=join(prefix,"node_modules",name),target=resolve("node_modules",name);
 if(JSON.parse(readFileSync(join(source,"package.json"),"utf8")).version!==version)throw Error("ZIPPLE_CI_TOOL_VERSION "+name);
 let exists=true;try{lstatSync(target)}catch(e){if(e.code!=="ENOENT")throw e;exists=false}
 if(exists){if(realpathSync(target)!==realpathSync(source))throw Error("ZIPPLE_CI_TOOL_COLLISION "+name)}
 else symlinkSync(source,target,"dir");
 console.log("ZIPPLE_CI_TOOL_READY",name,version);
}
JS
    ;;
  *) exit 2;;
esac
