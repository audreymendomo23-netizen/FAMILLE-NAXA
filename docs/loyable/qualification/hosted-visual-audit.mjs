// Real hosted E2E. No mocks, no privileged API key, no credentials in artifacts.
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
const base=process.env.LOYABLE_CANDIDATE_ORIGIN??"";
const candidateRevision=process.env.LOYABLE_CANDIDATE_REVISION??"";
assert.match(base,/^https:\/\/[a-f0-9]{8,32}\.loyable(-[a-z0-9]+)?\.pages\.dev$/);
assert.equal(candidateRevision,"23cdd53c3e6c6a7ce038ea65d20c065749eb6f18");
const member="e55cca70-3ff1-4cdd-bca3-dfa92edc4222",org="daf9c0db-9cfb-4061-bca2-68de96c97fec";
const fixture="LY-E55CCA703FF1",siteName="NAXA TEST E2E",unitName="TEST E2E 01";

const evidence=[],blocked=new Set();
const record=(name,detail={})=>evidence.push({name,...detail});
let stage="preflight",browser,context,verified=false,siteId,unitId;
const pass=(name,detail={})=>{evidence.push({name,status:"pass",...detail});console.log("PASS "+name)};
const check=(v)=>assert.ok(v);
const api=async(page,action,body={})=>page.evaluate(async({action,body})=>{const r=await fetch("/session/"+action,{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,action,app_code:"loyable"})});return {status:r.status,value:await r.json().catch(()=>null)}},{action,body});
const property=(page,operation,input={})=>api(page,"property_workspace",{operation,input});
const nav=async(page,name)=>{const n=page.locator(".ok-nav"),l=n.getByRole("link",{name,exact:true,includeHidden:true});if(!await l.isVisible())await n.getByRole("button",{name:"Plus",exact:true}).click();await l.click();await l.waitFor({state:"attached"});check(await l.getAttribute("aria-current")==="page")};
async function snapshot(page){const r=await property(page,"list");check(r.status===200&&r.value?.ok===true&&Array.isArray(r.value.data?.units)&&Array.isArray(r.value.data?.sites));return r.value.data}
function scoped(data){check(data.sites.length<=1&&data.units.length<=1&&data.sites.every(x=>x.name===siteName)&&data.units.every(x=>x.label===unitName));check(!data.units.length||data.sites.some(s=>s.id===data.units[0].site_id));check(Array.isArray(data.leases)&&data.leases.length===0);check(Array.isArray(data.dues)&&data.dues.length===0)}
try{
 stage="fixture secret";const password=process.env.LOYABLE_E2E_PASSWORD;check(password&&password.length>=10);
 stage="launch";const {chromium}=await import("playwright");browser=await chromium.launch({headless:true});context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:"block",locale:"fr-FR"});const page=await context.newPage();page.setDefaultTimeout(15000);
 const safeReads=new Set(["list","bulk_list","architecture_status","architecture_members","supervision_tasks","n5_listing_list","n5_maintenance_inbox","n6_owner_decision_history","n6_owner_insights","n5_provider_search","draft_allowance","n6_camera_inventory","n6_gateway_list","n6_camera_pending","n6_notification_list","n6_support_list"]);
 await context.route("**/*",async route=>{const req=route.request(),u=new URL(req.url());if(["GET","HEAD","OPTIONS"].includes(req.method()))return route.continue();if(req.method()!=="POST"||u.origin!==base||!u.pathname.startsWith("/session/"))return route.abort();let q;try{q=req.postDataJSON()}catch{return route.abort()}const action=u.pathname.split("/").pop();if(q?.app_code!=="loyable"||q.action!==action)return route.abort();if(action==="login"&&q.identifier===fixture&&!verified)return route.continue();if(action==="refresh"||action==="logout")return route.continue();if(!verified)return route.abort();if(["billing_status","landlord_qr_status","tenant_list"].includes(action))return route.continue();if(action==="property_workspace"&&safeReads.has(q.operation))return route.continue();const key=action==="property_workspace"?q.operation:action;if(typeof key==="string"&&/^[a-z_]{1,80}$/.test(key))blocked.add(key);return route.abort()});
  stage="real login";await page.goto(base+"/",{waitUntil:"domcontentloaded"});await page.getByLabel("Identifiant LOYABLE").fill(fixture);await page.getByLabel("Mot de passe",{exact:true}).fill(password);const response=page.waitForResponse(r=>r.url()===base+"/session/login"&&r.request().method()==="POST");await page.getByRole("button",{name:"Se connecter",exact:true}).click();const signed=await response;stage="login HTTP "+signed.status();check(signed.status()===200);const session=await signed.json();stage="login response owner role";check(session.account?.role_code==="owner");stage="login response fixture member";check(session.account.member_id===member);stage="login response fixture organization";check(session.account.organization_id===org);stage="login response password changed";check(session.require_password_change===false);stage="login response token boundary";check(!("access_token" in session)&&!("refresh_token" in session));verified=true;stage="owner shell after login";await page.getByRole("button",{name:"Se déconnecter",exact:true}).waitFor();stage="owner shell French selector";await page.getByRole("button",{name:"Français",exact:true}).click();pass("real owner login and exact fixture identity");

 stage="fixture scope";const data=await snapshot(page);scoped(data);pass("test portfolio identity and scope verified");
 const routes=["loyable-overview","loyable-housing","loyable-tenants","loyable-finance","loyable-maintenance","loyable-listings","loyable-documents","loyable-collaborators","loyable-services","loyable-assistance","loyable-profile"];
 for(const [code,label] of [["fr","Français"],["en","English"],["ff-CM","Fulfulde"],["ar","العربية"]]){
 await page.getByRole("button",{name:label,exact:true}).click();
 for(const width of [360,820,1440,1920]){await page.setViewportSize({width,height:900});for(const route of routes){
 stage="route "+code+" "+width+" "+route;const l=page.locator('.ok-nav a[href="#'+route+'"]');if(!await l.isVisible())await page.locator(".vp-mobile-more").click();await l.click();await page.locator('.ok-content[data-owner-route="'+route+'"]').waitFor();check(await l.getAttribute("aria-current")==="page");check(await page.locator("#vp-owner-title").isVisible());
 const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,heading:document.getElementById("vp-owner-title").getBoundingClientRect().top,header:document.querySelector(".loyable-header").getBoundingClientRect().bottom}));check(geometry.overflow<=2);evidence.push({name:"navigation",route,code,width,status:"pass",geometry});
 }pass("eleven real hosted routes",{code,width})}}
 // All exposed internal navigation controls, not arbitrary submit actions.
 const measure=async()=>page.evaluate(()=>{const visible=e=>e.getClientRects().length>0&&!e.closest("[hidden]");const root=document.querySelector(".ok-content");return {overflow:document.documentElement.scrollWidth-innerWidth,controls:[...root.querySelectorAll("button,input,select,textarea,summary")].filter(visible).length,alerts:[...root.querySelectorAll('[role="alert"]')].filter(visible).length,dialogs:[...root.querySelectorAll("dialog[open]")].filter(visible).length}});
 const activateRoute=async r=>{const l=page.locator('.ok-nav a[href="#'+r+'"]');if(!await l.isVisible())await page.locator(".vp-mobile-more").click();await l.click();await page.locator('.ok-content[data-owner-route="'+r+'"]').waitFor();check(await l.getAttribute("aria-current")==="page")};
 for(const [code,label] of [["fr","Français"],["en","English"],["ff-CM","Fulfulde"],["ar","العربية"]]){
  await page.getByRole("button",{name:label,exact:true}).click();
  for(const width of [360,820,1440,1920]){
   await page.setViewportSize({width,height:900});
   for(const theme of ["light","dark"]){
    if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme)await page.getByRole("button",{name:"Light / dark"}).click();
    for(const r of routes){
     stage="deep "+code+" "+width+" "+theme+" "+r;await activateRoute(r);
     const baseline=await measure();record("deep route",{code,width,theme,route:r,status:baseline.overflow<=2?"pass":"fail",...baseline});
     // Only nav children whose handlers were audited as local tab selection; include plain TransverseHub nav.
     const groups=page.locator(".ok-content nav:visible");
     const groupCount=await groups.count();
     for(let i=0;i<groupCount;i++){
      const group=groups.nth(i),buttons=group.locator(":scope > button:visible"),count=await buttons.count();
      for(let k=0;k<count;k++){
       const btn=buttons.nth(k);if(!await btn.isEnabled()){record("subtab",{code,width,theme,route:r,group:i,index:k,status:"disabled"});continue}
       try{await btn.click({timeout:3000});const g=await measure();record("subtab",{code,width,theme,route:r,group:i,index:k,status:g.overflow<=2?"pass":"fail",...g})}catch{record("subtab",{code,width,theme,route:r,group:i,index:k,status:"blocked"})}
      }
     }
     const switches=page.locator(".ok-content .ok-switch:visible button");
     for(let k=0;k<await switches.count();k++){try{await switches.nth(k).click({timeout:3000});const g=await measure();record("register mode",{code,width,theme,route:r,index:k,status:g.overflow<=2?"pass":"fail",...g})}catch{record("register mode",{code,width,theme,route:r,index:k,status:"blocked"})}}
     // Detail panel and review modal: open, measure and close; no confirm or record action.
     const firstRecord=page.locator(".ok-content .ok-item:visible").first();if(await firstRecord.count()){try{await firstRecord.click({timeout:3000});const d=page.locator(".ok-detail:visible");await d.waitFor({timeout:3000});record("record detail",{code,width,theme,route:r,status:"pass",...await measure()});await page.keyboard.press("Escape");await d.waitFor({state:"hidden",timeout:3000})}catch{record("record detail",{code,width,theme,route:r,status:"blocked"})}}
     if(r==="loyable-overview"){const review=page.locator(".vp-decision-list button[aria-haspopup=dialog]:visible").first();if(await review.count()){try{await review.click({timeout:3000});const d=page.locator(".vp-decision-dialog[open]");await d.waitFor({timeout:3000});record("review dialog",{code,width,theme,route:r,status:"pass",...await measure()});await page.keyboard.press("Escape");await d.waitFor({state:"hidden",timeout:3000})}catch{record("review dialog",{code,width,theme,route:r,status:"blocked"})}}}
     if(r==="loyable-assistance"){const open=page.locator(".owner-assistant-entry:visible");if(await open.count()){try{await open.click({timeout:3000});await page.locator(".owner-assistant-dialog[open]").waitFor({timeout:3000});record("assistant dialog",{code,width,theme,route:r,status:"pass",...await measure()});await page.keyboard.press("Escape");await page.locator(".owner-assistant-dialog[open]").waitFor({state:"hidden",timeout:3000})}catch{record("assistant dialog",{code,width,theme,route:r,status:"blocked"})}}}
    }
   }
   pass("deep navigation group",{code,width});
  }
 }
 if(await page.evaluate(()=>document.documentElement.dataset.theme)!=="light")await page.getByRole("button",{name:"Light / dark"}).click();
 stage="decision shortcut";await page.getByRole("button",{name:"Français",exact:true}).click();await page.setViewportSize({width:390,height:844});await nav(page,"Tableau de bord");await page.getByRole("button",{name:"Accéder au centre de décisions"}).click();check(await page.evaluate(()=>document.activeElement?.id==="vp-pilot-decisions"));pass("mobile decision shortcut focus");
 stage="theme";await page.getByRole("button",{name:"Light / dark"}).click();check(await page.evaluate(()=>document.documentElement.dataset.theme==="dark"));await page.getByRole("button",{name:"Light / dark"}).click();check(await page.evaluate(()=>document.documentElement.dataset.theme==="light"));pass("theme toggle");
 stage="read-only journal";const journal=await property(page,"n6_owner_decision_history",{offset:0});check(journal.status===200&&Array.isArray(journal.value?.data?.rows));pass("authenticated journal read");
 stage="logout";await page.getByRole("button",{name:"Se déconnecter",exact:true}).click();await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();pass("logout");
 const deepFailures=evidence.filter(x=>["fail","blocked"].includes(x.status));console.log("LOYABLE_HOSTED_DEEP_AUDIT "+JSON.stringify({total:evidence.length,failures:deepFailures.length,disabled:evidence.filter(x=>x.status==="disabled").length,blockedOperations:[...blocked]}));if(deepFailures.length)process.exitCode=1;else console.log("LOYABLE_HOSTED_VISUAL_NAV_PASS");
}catch{evidence.push({name:stage,status:"fail"});console.error("LOYABLE_HOSTED_VISUAL_NAV_STOP "+stage);process.exitCode=1}
finally{if(context)await context.close().catch(()=>{});if(browser)await browser.close().catch(()=>{});await mkdir("loyable-hosted-visual-evidence",{recursive:true});await writeFile("loyable-hosted-visual-evidence/report.json",JSON.stringify({preview:base,application_revision:candidateRevision,run:process.env.GITHUB_RUN_ID??null,checks:evidence,blockedOperations:[...blocked],scope:"read-only business operations; login/logout allowed; no screenshots or credentials"},null,2))}
