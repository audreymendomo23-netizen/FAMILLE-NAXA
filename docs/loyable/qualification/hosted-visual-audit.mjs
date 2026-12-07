// Real hosted E2E. No mocks, no privileged API key, no credentials in artifacts.
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
const base=process.env.LOYABLE_CANDIDATE_ORIGIN??"";
const candidateRevision=process.env.LOYABLE_CANDIDATE_REVISION??"";
assert.match(base,/^https:\/\/[a-f0-9]{8,32}\.loyable(-[a-z0-9]+)?\.pages\.dev$/);
assert.match(candidateRevision,/^[a-f0-9]{40}$/);assert.equal(candidateRevision,"c07eaeda78fb59a22ba3fff26c352f01e9f6af95","exact qualified application revision required");assert.equal(base,"https://dc20af69.loyable-r0g.pages.dev");assert.match(process.env.GITHUB_SHA??"",/^[a-f0-9]{40}$/);
const member="e55cca70-3ff1-4cdd-bca3-dfa92edc4222",org="daf9c0db-9cfb-4061-bca2-68de96c97fec";
const fixture="LY-E55CCA703FF1",siteName="NAXA TEST E2E",unitName="TEST E2E 01";

const evidence=[],blocked=new Set(),visualCaptures=[];
const record=(name,detail={})=>evidence.push({name,...detail});
let stage="preflight",browser,context,verified=false,siteId,unitId;
let portfolioFailureGate=null;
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
 const safeReads=new Set(["list","bulk_list","architecture_status","architecture_members","supervision_tasks","n5_listing_list","n5_maintenance_inbox","n6_owner_decision_history","n6_owner_insights","n5_provider_search","draft_allowance","n6_camera_inventory","n6_gateway_list","n6_camera_pending","n6_notification_list","n6_support_list","owner_profile_get","n5_marketplace_search","n5_mission_list","n5_conversation_list","n5_camera_list","n6_tenant_archive"]);
 await context.route("**/*",async route=>{const req=route.request(),u=new URL(req.url());if(["GET","HEAD","OPTIONS"].includes(req.method()))return route.continue();if(req.method()!=="POST"||u.origin!==base||!u.pathname.startsWith("/session/"))return route.abort();let q;try{q=req.postDataJSON()}catch{return route.abort()}const action=u.pathname.split("/").pop();if(q?.app_code!=="loyable"||q.action!==action)return route.abort();if(action==="login"&&q.identifier===fixture&&!verified)return route.continue();if(action==="refresh"||action==="logout")return route.continue();if(!verified)return route.abort();if(["billing_status","landlord_qr_status","tenant_list"].includes(action))return route.continue();if(action==="property_workspace"&&q.operation==="list"&&portfolioFailureGate){const gate=portfolioFailureGate;portfolioFailureGate=null;await gate;return route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({message:"Synthetic UI fault injection; no server request"})})}if(action==="property_workspace"&&(safeReads.has(q.operation)||(q.operation==="n6_notification_preferences"&&q.input&&Object.keys(q.input).length===0)))return route.continue();const key=action==="property_workspace"?q.operation:action;if(typeof key==="string"&&/^[a-z_]{1,80}$/.test(key))blocked.add(key);return route.abort()});
  stage="real login";await page.goto(base+"/",{waitUntil:"domcontentloaded"});await page.getByLabel("Identifiant LOYABLE").fill(fixture);await page.getByLabel("Mot de passe",{exact:true}).fill(password);const response=page.waitForResponse(r=>r.url()===base+"/session/login"&&r.request().method()==="POST");await page.getByRole("button",{name:"Se connecter",exact:true}).click();const signed=await response;stage="login HTTP "+signed.status();check(signed.status()===200);const session=await signed.json();stage="login response owner role";check(session.account?.role_code==="owner");stage="login response fixture member";check(session.account.member_id===member);stage="login response fixture organization";check(session.account.organization_id===org);stage="login response password changed";check(session.require_password_change===false);stage="login response token boundary";check(!("access_token" in session)&&!("refresh_token" in session));verified=true;stage="owner shell after login";await page.locator(".vp-profile-trigger").waitFor();stage="owner shell French selector";await page.getByRole("button",{name:"Français",exact:true}).click();pass("real owner login and exact fixture identity");

 stage="fixture scope";const data=await snapshot(page);scoped(data);pass("test portfolio identity and scope verified");
 const activateRoute=async r=>{let l;if(r==="loyable-profile"){await page.locator(".vp-profile-trigger").click();l=page.locator(".vp-profile-popover a")}else{l=page.locator('.ok-nav a[href="#'+r+'"]');if(!await l.isVisible())await page.locator(".vp-mobile-more").click()}await l.click();await page.locator('.ok-content[data-owner-route="'+r+'"]').waitFor();check(await l.getAttribute("aria-current")==="page")};
 const settleTheme=async expected=>{const toggle=page.getByRole("button",{name:"Light / dark",exact:true});await page.waitForFunction(()=>!document.documentElement.dataset.ownerThemeTransition&&!document.querySelector(".vp-light-veil"));if(await page.evaluate(()=>document.documentElement.dataset.theme)!==expected)await toggle.click();await page.waitForFunction(t=>document.documentElement.dataset.theme===t&&!document.documentElement.dataset.ownerThemeTransition&&!document.querySelector(".vp-light-veil"),expected,{timeout:5000});check(await toggle.getAttribute("aria-pressed")===(expected==="dark"?"true":"false"))};
 const routes=["loyable-overview","loyable-housing","loyable-tenants","loyable-finance","loyable-maintenance","loyable-listings","loyable-documents","loyable-collaborators","loyable-services","loyable-assistance","loyable-profile"];
 for(const [code,label] of [["fr","Français"],["en","English"],["ff-CM","Fulfulde"],["ar","العربية"]]){
 await page.getByRole("button",{name:label,exact:true}).click();
 for(const width of [360,820,1440,1920]){await page.setViewportSize({width,height:900});for(const route of routes){
 stage="route "+code+" "+width+" "+route;await activateRoute(route);check(await page.locator("#vp-owner-title").isVisible());
 const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,heading:document.getElementById("vp-owner-title").getBoundingClientRect().top,header:document.querySelector(".loyable-header").getBoundingClientRect().bottom}));check(geometry.overflow<=2);evidence.push({name:"navigation",route,code,width,status:"pass",geometry});
 }pass("eleven real hosted routes",{code,width})}}
 // All exposed internal navigation controls, not arbitrary submit actions.
 const hitState=async btn=>btn.evaluate(el=>{const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,h=document.elementFromPoint(x,y);return {x:Math.round(x),y:Math.round(y),height:Math.round(r.height),hit:!!h&&(h===el||el.contains(h)),obstruction:h?.closest(".loyable-header")?"header":h?.closest(".ok-nav")?"mobile-nav":h?"other":"outside",selected:el.getAttribute("aria-pressed")}}).catch(()=>({hit:false,obstruction:"detached"}));
 const propertyTab=async btn=>btn.evaluate(el=>!!el.closest("#ok-property-management>section>nav"));
 const centerPropertyTab=async btn=>{const before=await hitState(btn);await btn.evaluate(el=>el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"}));const handle=await btn.elementHandle();try{await page.waitForFunction(el=>{const r=el.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.height>=44&&!!h&&(h===el||el.contains(h))},handle,{timeout:3000})}finally{await handle?.dispose()}return before};
 const measure=async()=>page.evaluate(()=>{const visible=e=>e.getClientRects().length>0&&!e.closest("[hidden]");const root=document.querySelector(".ok-content");return {overflow:document.documentElement.scrollWidth-innerWidth,controls:[...root.querySelectorAll("button,input,select,textarea,summary")].filter(visible).length,alerts:[...root.querySelectorAll('[role="alert"]')].filter(visible).length,dialogs:[...root.querySelectorAll("dialog[open]")].filter(visible).length}});

 for(const [code,label] of [["fr","Français"],["en","English"],["ff-CM","Fulfulde"],["ar","العربية"]]){
  await page.getByRole("button",{name:label,exact:true}).click();
  for(const width of [360,820,1440,1920]){
   await page.setViewportSize({width,height:900});
   for(const theme of ["light","dark"]){
    await settleTheme(theme);
    for(const r of routes){
     stage="deep "+code+" "+width+" "+theme+" "+r;await activateRoute(r);
     const baseline=await measure();check(await page.evaluate(()=>document.documentElement.dataset.theme)===theme);const shortcutIndices=await page.locator(".vp-task-link:visible .vp-task-index").evaluateAll(nodes=>nodes.map(el=>{const range=document.createRange();range.selectNodeContents(el);const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);const style=getComputedStyle(el);return {text:el.textContent.trim(),lines:new Set(rects.map(r=>Math.round(r.top))).size,nowrap:style.whiteSpace==="nowrap",shrink:style.flexShrink}}));const shortcutValid=shortcutIndices.length>0&&shortcutIndices.every(x=>/^\d{2}$/.test(x.text)&&x.lines===1&&x.nowrap&&x.shrink==="0");record("shortcut index",{code,width,theme,route:r,status:shortcutValid?"pass":"fail",indices:shortcutIndices});record("deep route",{code,width,theme,route:r,status:baseline.overflow<=2?"pass":"fail",...baseline});
     // Only nav children whose handlers were audited as local tab selection; include plain TransverseHub nav.
     const groups=page.locator(".ok-content nav:visible");
     const groupCount=await groups.count();
     for(let i=0;i<groupCount;i++){
      const group=groups.nth(i),buttons=group.locator(":scope > button:visible, :scope > .vp-task-links > button:visible"),count=await buttons.count();
      for(let k=0;k<count;k++){
       const btn=buttons.nth(k);if(!await btn.isEnabled()){record("subtab",{code,width,theme,route:r,group:i,index:k,status:"disabled"});continue}
       const isProperty=await propertyTab(btn);let before=await hitState(btn);
       // A shortcut intentionally moves focus/scroll to its destination. Start each next shortcut
       // from its real entry point (as a user returning to the quick-access row), not the previous destination.
       const taskShortcut=await btn.evaluate(el=>el.matches(".vp-task-link"));
       try{if(isProperty&&width===360)before=await centerPropertyTab(btn);
        if(taskShortcut&&width===360){await btn.evaluate(el=>el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"}));}
        await btn.click({timeout:3000});const g=await measure();const selected=isProperty?await btn.getAttribute("aria-pressed")==="true":true;record("subtab",{code,width,theme,route:r,group:i,index:k,status:g.overflow<=2&&selected?"pass":"fail",...g,...(isProperty?{propertyTab:true,before,after:await hitState(btn)}:{})})}catch(e){const after=await hitState(btn);record("subtab",{code,width,theme,route:r,group:i,index:k,status:"blocked",propertyTab:isProperty,before,after,errorType:e?.name==="TimeoutError"?"timeout":"interaction_error"});console.error("LOYABLE_HOSTED_SUBTAB_BLOCKED "+JSON.stringify({code,width,theme,route:r,group:i,index:k,propertyTab:isProperty,before,after,errorType:e?.name==="TimeoutError"?"timeout":"interaction_error"}))}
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

 // Separate direct regression for the two exact timeouts. No explicit centering or forced click.
 // This preserves a real pointer test from the natural route entry, plus keyboard activation.
 stage="mobile quick-access direct regression";await page.setViewportSize({width:360,height:900});await page.getByRole("button",{name:"Français",exact:true}).click();await settleTheme("light");
 for(const probe of [{route:"loyable-assistance",name:"FAQ",target:'[data-owner-task-tab="faq"]'},{route:"loyable-profile",name:"Sécurité",target:"#vp-profile-security h3"}]){
  for(const mode of ["pointer","keyboard"]){
   stage="mobile quick access "+probe.route+" "+mode;await activateRoute("loyable-overview");await activateRoute(probe.route);
   const shortcut=page.locator(".vp-task-nav").getByRole("button",{name:probe.name,exact:true});
   await shortcut.waitFor({state:"visible"});check(await shortcut.isEnabled());
   stage="mobile quick access "+probe.route+" "+mode+" activation";
   if(mode==="pointer")await shortcut.click({timeout:3000});else{
    // Route navigation hands focus to the heading on requestAnimationFrame.
    // Reuse the verified N1 synchronization, without weakening the keyboard assertion.
    stage="mobile quick access "+probe.route+" keyboard route focus handoff";
    if(probe.route!=="loyable-profile")await page.waitForFunction(()=>document.activeElement?.id==="vp-owner-title",null,{timeout:5000});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    stage="mobile quick access "+probe.route+" keyboard initial focus";
    await shortcut.focus();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
    const focus=await shortcut.evaluate(el=>({matches:document.activeElement===el,active:document.activeElement?.id==="vp-owner-title"?"route-title":document.activeElement?.tagName,disabled:el.disabled}));
    record("mobile quick-access initial focus",{route:probe.route,status:focus.matches?"pass":"fail",...focus});
    check(focus.matches);
    stage="mobile quick access "+probe.route+" keyboard Enter";
    await page.keyboard.press("Enter");
   }
   stage="mobile quick access "+probe.route+" "+mode+" destination visible";
   const destination=page.locator(probe.target);await destination.waitFor({state:"visible"});
   stage="mobile quick access "+probe.route+" "+mode+" destination focus";
   await page.waitForFunction(sel=>document.activeElement===document.querySelector(sel),probe.target,{timeout:3000});
   if(probe.route==="loyable-assistance")check(await destination.getAttribute("aria-pressed")==="true");
   check((await measure()).overflow<=2);pass("mobile quick-access direct "+mode,{route:probe.route});
  }
 }
 console.log("LOYABLE_HOSTED_MOBILE_QUICK_ACCESS_PASS 4/4");

 // Strict direct mobile interaction on real hosted fixture. No explicit centering or forced click.
 let directClicks=0;
 for(const height of [640,780]){
  await page.setViewportSize({width:360,height});
  for(const theme of ["light","dark"]){
   await settleTheme(theme);
   for(const [code,label] of [["fr","Français"],["en","English"],["ff-CM","Fulfulde"],["ar","العربية"]]){
    await page.getByRole("button",{name:label,exact:true}).click();
    for(const r of ["loyable-housing","loyable-finance"]){
     stage="direct mobile "+height+" "+theme+" "+code+" "+r;await activateRoute(r);
     const panel=page.locator("#ok-property-management>section"),tabs=panel.locator(":scope>nav>button:visible");await tabs.first().waitFor();check(await tabs.count()===2);
     await page.locator(".vp-task-nav .vp-task-link").last().click();
     for(const i of [1,0]){
      const btn=tabs.nth(i);
      try{
       check(await btn.isEnabled());await btn.click({timeout:5000});check(await btn.getAttribute("aria-pressed")==="true");check(await tabs.nth(1-i).getAttribute("aria-pressed")==="false");check(await panel.isVisible());check((await measure()).overflow<=2);
       directClicks++;record("direct mobile tab",{status:"pass",width:360,height,theme,code,route:r,index:i,after:await hitState(btn)});
      }catch(e){record("direct mobile tab",{status:"fail",width:360,height,theme,code,route:r,index:i,after:await hitState(btn),errorType:e?.name});}
     }
    }
   }
  }
 }
 if(directClicks===64)console.log("LOYABLE_HOSTED_DIRECT_MOBILE_PASS 64/64");else record("direct mobile count",{status:"fail",actual:directClicks,expected:64});
 // Capture a compact review set from the exact authenticated synthetic fixture.
 // Static design evidence uses the native reduced-motion preference; normal motion remains covered separately.
 await page.emulateMedia({reducedMotion:"reduce"});
 // Screenshots contain only verified test organization views; mask account controls, forms, QR and identifiers.
 // The audited ambient canvas draws only decorative bubbles; keep every other canvas masked.
 const screenshotMask=page.locator('.vp-profile-trigger,.vp-profile-popover,input,textarea,code,[data-testid^=membership-],img[alt*=QR],canvas:not(.vp-ambient-bubbles[aria-hidden="true"]),.vp-membership-row,.vp-profile-avatar,#vp-profile-identity>p:first-of-type,.vp-profile-photo-preview img,.vp-selfie-video');
 for(const cfg of [{code:"fr",label:"Français",theme:"light",width:360,height:780},{code:"fr",label:"Français",theme:"light",width:820,height:900},{code:"fr",label:"Français",theme:"light",width:1440,height:900},{code:"ar",label:"العربية",theme:"dark",width:360,height:780}]){
  await page.setViewportSize({width:cfg.width,height:cfg.height});await page.getByRole("button",{name:cfg.label,exact:true}).click();await settleTheme(cfg.theme);
  for(const r of routes){
   stage="visual capture "+cfg.code+" "+cfg.width+" "+r;await activateRoute(r);
   const safe=await page.evaluate(()=>{const root=document.querySelector(".ok-content");return !!root&&!root.querySelector('input[type=password]:not([hidden])')});check(safe);
   stage="visual capture settled route "+cfg.code+" "+cfg.width+" "+r;
   await page.evaluate(()=>{const title=document.getElementById("vp-owner-title");for(let node=title?.parentElement;node;node=node.parentElement){if(node.scrollTop)node.scrollTop=0}window.scrollTo({top:0,left:0,behavior:"instant"})});
   const title=page.locator("#vp-owner-title");await title.waitFor({state:"visible"});
   await page.waitForFunction(()=>{const title=document.getElementById("vp-owner-title"),header=document.querySelector(".loyable-header");if(!title||!header||!matchMedia("(prefers-reduced-motion: reduce)").matches)return false;const t=title.getBoundingClientRect();return t.top>=header.getBoundingClientRect().bottom-2&&t.bottom<=innerHeight&&t.height>0&&getComputedStyle(title).opacity==="1"},null,{timeout:5000});
   const bytes=await page.screenshot({type:"jpeg",quality:70,animations:"disabled",caret:"hide",mask:[screenshotMask],maskColor:"#777777",timeout:10000});
   // Fail closed on unusable captures before recording success or persisting image bytes.
   const encoded=bytes.toString("base64");
   stage="visual capture quality "+cfg.code+" "+cfg.width+" "+r;
   const quality=await page.evaluate(async b64=>{
    const binary=atob(b64),raw=Uint8Array.from(binary,c=>c.charCodeAt(0));
    const bitmap=await createImageBitmap(new Blob([raw],{type:"image/jpeg"}));
    try{
     const canvas=document.createElement("canvas");canvas.width=bitmap.width;canvas.height=bitmap.height;
     const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("capture decode unavailable");
     ctx.drawImage(bitmap,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
     let masked=0,count=0;const colors=new Set();
     for(let y=0;y<canvas.height;y+=4)for(let x=0;x<canvas.width;x+=4){
      const i=4*(y*canvas.width+x),r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      if(Math.abs(r-119)<=5&&Math.abs(g-119)<=5&&Math.abs(b-119)<=5)masked++;
      colors.add(((r>>4)<<8)|((g>>4)<<4)|(b>>4));count++;
     }
     return {width:canvas.width,height:canvas.height,maskedFraction:masked/count,colorBins:colors.size};
    }finally{bitmap.close()}
   },encoded);
   check(quality.width===cfg.width&&quality.height===cfg.height&&quality.maskedFraction<0.8&&quality.colorBins>=16);
   visualCaptures.push({route:r,code:cfg.code,theme:cfg.theme,width:cfg.width,height:cfg.height,format:"jpeg",motionPreference:"reduce",titleInViewport:true,quality,base64:encoded});
   record("visual review capture",{status:"pass",route:r,code:cfg.code,theme:cfg.theme,width:cfg.width,height:cfg.height,maskedFraction:quality.maskedFraction,colorBins:quality.colorBins});
  }
 }
 check(visualCaptures.length===44);console.log("LOYABLE_HOSTED_VISUAL_CAPTURE_PASS 44/44");
 await page.emulateMedia({reducedMotion:"no-preference"});
 await settleTheme("light");
 stage="decision shortcut";await page.getByRole("button",{name:"Français",exact:true}).click();await page.setViewportSize({width:390,height:844});await nav(page,"Tableau de bord");await page.getByRole("button",{name:"Accéder au centre de décisions"}).click();check(await page.evaluate(()=>document.activeElement?.id==="vp-pilot-decisions"));pass("mobile decision shortcut focus");
 stage="theme";const beforeRoute=page.locator(".ok-content");const routeBefore=await beforeRoute.getAttribute("data-owner-route");await settleTheme("dark");check(await beforeRoute.getAttribute("data-owner-route")===routeBefore);await settleTheme("light");check(await beforeRoute.getAttribute("data-owner-route")===routeBefore);pass("theme toggle: committed theme, aria state, completed animation, same route");

 // O04: deterministic UI failure injected on one read, then real hosted server recovery.
 stage="decision loading error recovery";
 const centre=page.getByRole("region",{name:"Centre de décisions"}),reloadPortfolio=page.locator(".vp-overview-filters button");
 await nav(page,"Tableau de bord");await centre.getByRole("button",{name:"Examiner",exact:true}).first().waitFor();
 let releasePortfolio;portfolioFailureGate=new Promise(resolve=>{releasePortfolio=resolve});
 try{
  await reloadPortfolio.click();await centre.getByRole("status").filter({hasText:"Chargement des recommandations…"}).waitFor();
  check(await centre.getAttribute("aria-busy")==="true");check(await centre.getByRole("button",{name:"Examiner",exact:true}).count()===0);
 }finally{releasePortfolio();portfolioFailureGate=null}
 await centre.getByRole("alert").filter({hasText:"Données indisponibles"}).waitFor();await page.waitForFunction(()=>document.querySelector(".vp-decision-centre")?.getAttribute("aria-busy")==="false");
 check(await centre.getByRole("button",{name:"Examiner",exact:true}).count()===0);
 await reloadPortfolio.click();await centre.getByRole("button",{name:"Examiner",exact:true}).first().waitFor();check(await centre.getAttribute("aria-busy")==="false");check(await centre.getByRole("alert").count()===0);
 pass("decision loading / injected 503 / explicit real read recovery; no stale actionable recommendations");console.log("LOYABLE_HOSTED_DECISION_RECOVERY_PASS");
 // O06: exact lang/dir and route selection on real hosted application; not full WCAG or human translation certification.
 stage="locale and direction";
 let localeChecks=0;
 for(const [code,label] of [["fr","Français"],["en","English"],["ff-CM","Fulfulde"],["ar","العربية"]]){
  await page.getByRole("button",{name:label,exact:true}).click();
  for(const r of routes){
   await activateRoute(r);const attrs=await page.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir}));
   const valid=(attrs.lang.toLowerCase()===code.toLowerCase())&&attrs.dir===(code==="ar"?"rtl":"ltr");
   record("document language direction",{code,route:r,status:valid?"pass":"fail",...attrs});if(valid)localeChecks++;
  }
 }
 if(localeChecks===44)console.log("LOYABLE_HOSTED_LOCALE_DIRECTION_PASS 44/44");
 await page.getByRole("button",{name:"Français",exact:true}).click();await nav(page,"Tableau de bord");
 stage="read-only journal";const journal=await property(page,"n6_owner_decision_history",{offset:0});check(journal.status===200&&Array.isArray(journal.value?.data?.rows));pass("authenticated journal read");
 stage="logout";await page.locator(".vp-profile-trigger").click();await page.getByRole("button",{name:"Se déconnecter",exact:true}).click();await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();pass("logout");
 check(evidence.filter(x=>x.name==="navigation").length===176);check(evidence.filter(x=>x.name==="deep route").length===352);const shortcutChecks=evidence.filter(x=>x.name==="shortcut index");check(shortcutChecks.length===352);if(shortcutChecks.every(x=>x.status==="pass"))console.log("LOYABLE_HOSTED_SHORTCUT_INDEX_PASS 352/352");const mobileProperty=evidence.filter(x=>x.name==="subtab"&&x.propertyTab&&x.width===360&&["loyable-finance","loyable-housing"].includes(x.route));check(mobileProperty.length===32);const deepFailures=evidence.filter(x=>["fail","blocked"].includes(x.status));console.log("LOYABLE_HOSTED_DEEP_AUDIT "+JSON.stringify({total:evidence.length,failures:deepFailures.length,disabled:evidence.filter(x=>x.status==="disabled").length,blockedOperations:[...blocked]}));if(deepFailures.length||blocked.size||evidence.some(x=>x.status==="disabled"))process.exitCode=1;else console.log("LOYABLE_HOSTED_VISUAL_NAV_PASS");
}catch{evidence.push({name:stage,status:"fail"});console.error("LOYABLE_HOSTED_VISUAL_NAV_STOP "+stage);process.exitCode=1}
finally{if(context)await context.close().catch(()=>{});if(browser)await browser.close().catch(()=>{});await mkdir("loyable-hosted-visual-evidence",{recursive:true});await writeFile("loyable-hosted-visual-evidence/report.json",JSON.stringify({preview:base,application_revision:candidateRevision,qualification_revision:process.env.GITHUB_SHA,run:process.env.GITHUB_RUN_ID??null,checks:evidence,visualCaptures,blockedOperations:[...blocked],scope:"read-only business operations; login/logout allowed; masked JPEG review captures of dedicated synthetic fixture only; no credentials"},null,2))}
