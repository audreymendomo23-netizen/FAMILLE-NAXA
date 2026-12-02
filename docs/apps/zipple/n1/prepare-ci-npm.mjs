// Only a disposable GitHub Actions checkout; never alter the tracked shared manifest.
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {resolve} from "node:path";
if(process.env.GITHUB_ACTIONS!=="true"||!process.env.GITHUB_WORKSPACE||resolve(process.cwd())!==resolve(process.env.GITHUB_WORKSPACE))throw Error("ZIPPLE_CI_ONLY");
const path="package.json",manifest=JSON.parse(readFileSync(path,"utf8"));
if(manifest.name!=="famille-naxa"||!Array.isArray(manifest.workspaces)||!manifest.workspaces.includes("apps/web/*")||existsSync("package-lock.json"))throw Error("ZIPPLE_CI_UNEXPECTED_ROOT");
const profile=process.argv[2]??"both";
if(!["web","admin","both"].includes(profile))throw Error("ZIPPLE_CI_PROFILE");
const allowed=["packages/contracts","packages/design-system",...(profile!=="web"?["packages/offline-web","apps/web/admin-console"]:[]),...(profile!=="admin"?["apps/web/zipple"]:[])];
for(const p of allowed)if(!existsSync(p+"/package.json"))throw Error("ZIPPLE_CI_MISSING "+p);
manifest.workspaces=allowed;
const prior=manifest.overrides?.["electron-to-chromium"];
if(prior&&prior!=="1.5.492")throw Error("ZIPPLE_CI_OVERRIDE_CONFLICT");
manifest.overrides={...manifest.overrides,"electron-to-chromium":"1.5.492"};
writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
console.log("ZIPPLE_CI_SCOPED_NPM profile="+profile+" electron-to-chromium=1.5.492");
