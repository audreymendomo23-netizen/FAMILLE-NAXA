import test from "node:test";
import assert from "node:assert/strict";
import {chromium} from "playwright";
const origin="https://naxa-zipple.pages.dev";
const edge="https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/zipple-n1";
test("public Pages UI and exact-origin CORS",async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  // Pages may be building at the same time as GitHub Actions; only qualify the new version.
  let published=false;for(let i=0;i<18;i++){const res=await fetch(origin+"/zipple-restaurant-bar.webp",{cache:"no-store"});if(res.ok&&res.headers.get("content-type")?.includes("image/webp")){published=true;break}await new Promise(r=>setTimeout(r,5000))}assert.equal(published,true,"new photo build not deployed");
  let latest=false;for(let i=0;i<24;i++){try{const manifest=await (await fetch(origin+"/manifest.webmanifest",{cache:"no-store"})).json();const pre=await (await fetch(origin+"/zipple-precache.json",{cache:"no-store"})).json();if(manifest.icons?.some(x=>x.sizes==="512x512")&&pre.some(x=>x.endsWith(".js"))){latest=true;break}}catch{}await new Promise(r=>setTimeout(r,5000))}assert.ok(latest,"Latest PWA manifest and asset list not deployed");
  // A green negative-login test alone does not qualify owner onboarding.
  let ownerEntry=false;
  for(let i=0;i<18;i++){
    await page.goto(origin+"?owner_release_probe="+Date.now(),{waitUntil:"networkidle"});
    if(await page.getByRole("button",{name:"Première connexion ZIPPLE",exact:true}).isVisible()){ownerEntry=true;break}
    await new Promise(r=>setTimeout(r,5000));
  }
  assert.equal(ownerEntry,true,"ZIPPLE owner onboarding entry not published or disabled");
  await page.getByRole("button",{name:"Première connexion ZIPPLE",exact:true}).click();
  await page.getByRole("heading",{name:"Première connexion ZIPPLE",exact:true}).waitFor();
  console.log("ZIPPLE_PAGES_OWNER_ENTRY_PASS");
  await page.goto(origin,{waitUntil:"networkidle"});
  await page.getByRole("heading",{name:/Servez mieux, gérez en toute sécurité\.|Votre restaurant, bien piloté/}).waitFor();
  const submit=page.getByRole("button",{name:"Se connecter",exact:true});
  assert.equal(await submit.isDisabled(),true,"empty submit must be disabled");
  await page.getByRole("button",{name:"EN",exact:true}).click();
  await page.getByRole("heading",{name:/Serve better, manage securely\.|Manage your restaurant/}).waitFor();
  await page.getByRole("button",{name:"FR",exact:true}).click();
  await page.getByRole("button",{name:"Thème",exact:true}).click();
  assert.equal(await page.locator("main").getAttribute("data-theme"),"dark");
  assert.equal(await page.locator("main").evaluate(e=>getComputedStyle(e).getPropertyValue("--zipple-navy").trim()),"#142744");
  assert.equal(await page.locator('main[data-view="login"]>article>img.brand').getAttribute("src"),"/zipple-logo.jpg");
  await page.locator('main[data-view="login"]>article>img.brand').evaluate(async img=>{await img.decode()});
  const scene=page.locator(".zipple-restaurant-scene");
  assert.equal(await scene.getAttribute("aria-hidden"),"true");
  assert.equal(await scene.locator(".zr-dome").evaluate(e=>getComputedStyle(e).animationName),"zr-lift");
  await page.getByRole("button",{name:"Pause animation",exact:true}).click();
  assert.equal(await scene.locator(".zr-dome").evaluate(e=>getComputedStyle(e).animationPlayState),"paused");
  await page.getByRole("button",{name:"Animer le fond",exact:true}).click();
  await page.emulateMedia({reducedMotion:"reduce"});
  assert.equal(await scene.locator(".zr-dome").evaluate(e=>getComputedStyle(e).animationName),"none");
  console.log("ZIPPLE_PAGES_3D_OFFICIAL_LOGO_MOTION_PASS");
  assert.equal(await page.getByRole("checkbox",{name:"Rester connecté"}).isChecked(),false);
  let noCookie;for(let i=0;i<24;i++){noCookie=await fetch(origin+"/session/refresh",{method:"POST",headers:{origin,"Content-Type":"application/json"},body:"{}",redirect:"error"});if(noCookie.headers.get("x-zipple-session-revision")==="3")break;await new Promise(r=>setTimeout(r,5000))}assert.equal(noCookie?.headers.get("x-zipple-session-revision"),"3","new session worker not deployed");assert.equal(noCookie.status,401,"Pages session worker must fail closed without cookie");assert.match(noCookie.headers.get("set-cookie")??"",/HttpOnly; SameSite=Strict; Max-Age=0/);
  console.log("ZIPPLE_PAGES_PHOTO_AND_COOKIE_BOUNDARY_PASS");
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);console.log("ZIPPLE_PAGES_PWA_PRECACHE_DEPLOYED_PASS");
  console.log("ZIPPLE_PAGES_UI_PASS");
  const preflight=await fetch(edge+"/login",{method:"OPTIONS",headers:{origin,"access-control-request-method":"POST","access-control-request-headers":"content-type"},redirect:"error"});
  console.log("ZIPPLE_PAGES_PREFLIGHT_STATUS",preflight.status,"ORIGIN",preflight.headers.get("access-control-allow-origin"));
  assert.ok([200,204].includes(preflight.status),"preflight denied");
  assert.equal(preflight.headers.get("access-control-allow-origin"),origin,"exact Pages origin required");
  await page.getByLabel("Identifiant").fill("zipple-pages-ci-negative-"+Date.now());
  await page.getByLabel("Mot de passe",{exact:true}).fill("synthetic-test-only");
  assert.equal(await submit.isEnabled(),true);
  const responsePromise=page.waitForResponse(r=>r.url()===edge+"/login"&&r.request().method()==="POST",{timeout:20000});
  await submit.click();
  const response=await responsePromise;
  assert.ok([401,403].includes(response.status()),"invalid credentials must be refused");
  assert.equal((await response.allHeaders())["access-control-allow-origin"],origin);
  await page.getByRole("alert").waitFor();
  assert.equal(await page.getByLabel("Mot de passe",{exact:true}).inputValue(),"");
  console.log("ZIPPLE_PAGES_CORS_NEGATIVE_LOGIN_PASS");
  const forbidden=await fetch(origin+"/session/login",{method:"POST",headers:{origin:"https://untrusted.invalid","content-type":"application/json"},body:JSON.stringify({identifier:"zipple-ci-negative",password:"fixture-only"}),redirect:"error"});
  assert.equal(forbidden.status,403);assert.equal(forbidden.headers.get("set-cookie"),null);
  const invalid=await fetch(origin+"/session/login",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify({identifier:"zipple-ci-cookie-negative-"+Date.now(),password:"fixture-only"}),redirect:"error"});
  const rejection=await invalid.json();console.log("ZIPPLE_PAGES_COOKIE_STATUS",invalid.status,"REASON",["DENIED","UPSTREAM_REDIRECT","TRANSPORT_UNAVAILABLE","UPSTREAM_UNAVAILABLE","RATE_LIMITED"].includes(rejection.error)?rejection.error:"OTHER");assert.equal(invalid.status,401);assert.equal(invalid.headers.get("set-cookie"),null);assert.match(invalid.headers.get("cache-control")??"",/no-store/);assert.equal(rejection.refresh_token,undefined);
  console.log("ZIPPLE_PAGES_COOKIE_NEGATIVE_LOGIN_PASS");
  // Check present layout only; approved HD assets intentionally deferred.
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.ok(await submit.isVisible());
  }
  console.log("ZIPPLE_PAGES_RESPONSIVE_EXISTING_LAYOUT_PASS");
  // Real published QR route: no synthetic demo and no actual guest/order creation.
  const qr=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
  await page.goto(origin+"/?qa_route="+Date.now()+"#table="+qr,{waitUntil:"domcontentloaded"});
  await page.getByRole("heading",{name:"Commander sans compte",exact:true}).waitFor();
  assert.ok(await page.getByRole("button",{name:"Voir la carte",exact:true}).isVisible());
  assert.equal(await page.locator('[data-demo="table"]').count(),0);
  const businessOrigin="https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/zipple-business";
  const businessPreflight=await fetch(businessOrigin+"/guest_open",{method:"OPTIONS",headers:{origin,"access-control-request-method":"POST","access-control-request-headers":"content-type"},redirect:"error"});
  assert.ok([200,204].includes(businessPreflight.status));
  assert.equal(businessPreflight.headers.get("access-control-allow-origin"),origin);
  console.log("ZIPPLE_LIVE_BUSINESS_ROUTE_AND_ORIGIN_PASS");
 }finally{await browser.close()}
});
