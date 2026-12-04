// Hosted, read-only counterpart of the existing Web browser review.
// No credentials, no test account, no simulated API, no business mutations.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
const origin=process.env.LOYABLE_HOSTED_PREVIEW_ORIGIN??"https://loyable.naxa.cm";
const isPreview=Boolean(process.env.LOYABLE_HOSTED_PREVIEW_ORIGIN);
if(isPreview&&!/^https:\/\/[a-f0-9]{8,32}\.loyable(?:-[a-z0-9]+)?\.pages\.dev$/.test(origin))throw Error("Invalid immutable LOYABLE preview origin");
const out=isPreview?"loyable-preview-hosted-evidence":"loyable-hosted-evidence";
await fs.mkdir(out,{recursive:true});
const digest=b=>createHash("sha256").update(b).digest("hex");
const report={origin,environment:isPreview?"preview":"canonical-production",expectedCommit:process.env.GITHUB_SHA??null,checks:[],assets:[],authenticated:"not_executed_no_authorized_fixture",revision:"not_verified"};
let browser;
const check=(name,ok,detail)=>{report.checks.push({name,ok,...(detail===undefined?{}:{detail})});console.log((ok?"PASS ":"FAIL ")+name)};
try{
 const local=await fs.readFile("apps/web/loyable/dist/index.html","utf8");
 const localAssets=[...local.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map(m=>m[1]);
 const response=await fetch(origin+"/",{redirect:"follow",signal:AbortSignal.timeout(20000)});
 const html=await response.text();
 check("public HTTPS",response.ok&&new URL(response.url).origin===origin,response.status);
 const remoteAssets=[...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map(m=>m[1]);
 check("public application shell",html.includes('id="root"')&&remoteAssets.length>0);
 // Compare real deployed entry assets, not a guessed revision or only a string marker.
 for(const asset of localAssets){
  const exists=remoteAssets.includes(asset);let same=false;
  if(exists){const res=await fetch(origin+asset,{signal:AbortSignal.timeout(20000)});if(res.ok){const expected=await fs.readFile(path.join("apps/web/loyable/dist",asset.slice(1)));same=digest(Buffer.from(await res.arrayBuffer()))===digest(expected)}}
  report.assets.push({asset,referenced:exists,identical:same});
 }
 const identical=localAssets.length>0&&report.assets.every(a=>a.identical)&&remoteAssets.length===localAssets.length;
 report.revision=identical?"entry_assets_identical_to_candidate_build":"candidate_entry_assets_not_matched";
 check("candidate entry assets identical",identical);
 const manifest=await fetch(origin+"/manifest.webmanifest",{signal:AbortSignal.timeout(15000)});
 check("hosted manifest",manifest.ok&&((await manifest.json()).display==="standalone"));
 const sw=await fetch(origin+"/sw.js",{signal:AbortSignal.timeout(15000)});
 check("hosted service worker",sw.ok&&/javascript/i.test(sw.headers.get("content-type")??""));
 browser=await chromium.launch({headless:true});
 for(const width of [360,1280]){
  const context=await browser.newContext({viewport:{width,height:800},reducedMotion:"reduce",serviceWorkers:"block"});
  // No mocking. Block only non-read operations other than anonymous session restore and public listing query.
  await context.route("**/*",route=>{const req=route.request();if(["GET","HEAD","OPTIONS"].includes(req.method()))return route.continue();const u=new URL(req.url());return u.origin===origin&&["/session/refresh","/session/n5_marketplace_public"].includes(u.pathname)?route.continue():route.abort()});
  const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.name));
  for(const route of ["/","/marketplace","/marketplace/faq","/marketplace/contact"]){
   const res=await page.goto(origin+route,{waitUntil:"domcontentloaded",timeout:25000});
   const root=route==="/"?page.locator(".loyable-shell"):page.locator(".market-root");
   let rendered=false;try{await root.waitFor({timeout:12000});rendered=true}catch{}
   check(width+" "+route+" renders",Boolean(res?.ok()&&rendered));
   if(rendered){check(width+" "+route+" fits viewport",await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:out+"/"+width+"-"+(route==="/"?"home":route.slice(1).replaceAll("/","-"))+".png",animations:"disabled"})}
  }
  check(width+" runtime errors absent",errors.length===0,errors.length);await context.close();
 }
}catch(e){report.error=e.name;check("hosted execution completed",false,e.name)}
finally{await browser?.close();await fs.writeFile(out+"/report.json",JSON.stringify(report,null,2));console.log("HOSTED_WEB_REVIEW "+JSON.stringify({revision:report.revision,passed:report.checks.filter(x=>x.ok).length,failed:report.checks.filter(x=>!x.ok).length,authenticated:report.authenticated}));}
assert.ok(report.checks.length>0&&report.checks.every(x=>x.ok),"Hosted public review failed or candidate revision not matched. Authenticated journey remains unqualified.");
