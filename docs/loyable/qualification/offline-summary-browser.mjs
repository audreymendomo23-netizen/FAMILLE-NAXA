import assert from "node:assert/strict";
import {chromium} from "playwright";
const origin="http://127.0.0.1:4173",secret="synthetic local passphrase";
const browser=await chromium.launch({headless:true});
try{for(const width of [360,390,820,1440]){
 const cx=await browser.newContext({viewport:{width,height:800},serviceWorkers:"allow",reducedMotion:"reduce"}),page=await cx.newPage();page.setDefaultTimeout(15000);let disconnected=false,denied=false,reads=0;
 const data={sites:[{id:"site",name:"PRIVATE_SITE"}],units:[],leases:[],dues:[{balance:25000}],payments:[],expenses:[]};
 const session={app_code:"loyable",device_id:"fixture-device",expires_in:3600,require_password_change:false,account:{member_id:"fixture-owner",organization_id:"fixture-org",role_code:"owner",default_locale:"fr",discovery_completed:true,tour_completed:true,active_site_ids:[],accepted_legal_documents:[]}};
 try{
 await cx.route("**/session/**",async route=>{const action=new URL(route.request().url()).pathname.split("/").pop(),q=route.request().postDataJSON()??{};if(disconnected)return route.abort("internetdisconnected");if(action==="refresh")return denied?route.fulfill({status:401,json:{}}):route.fulfill({json:session});if(action==="property_workspace"&&q.operation==="list"){reads++;return route.fulfill({json:{ok:true,data}})}if(action==="billing_status")return route.fulfill({json:{active:true,free_active:false,setup_open:false,rooms:0}});return route.fulfill({json:{ok:true,data:{rows:[],photo:null}}})});
 await page.goto(origin);await page.locator(".vp-profile-trigger").waitFor();await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
 await page.locator(".vp-profile-trigger").click();await page.locator(".vp-profile-popover a").click();
 const box=page.getByRole("region",{name:"Synthèse hors connexion",exact:true});await box.waitFor();
 await box.getByLabel(/Phrase secrète locale/).fill(secret);await box.getByRole("button",{name:"Enregistrer la synthèse"}).click();await box.getByText("25000 FCFA",{exact:true}).waitFor();
 const encrypted=await page.evaluate(()=>localStorage.getItem("loyable-offline-summary-v1"));assert.ok(encrypted&&!encrypted.includes("PRIVATE_SITE")&&!encrypted.includes('"balance"'));assert.ok(reads>=1);
 disconnected=true;await cx.setOffline(true);await page.reload();const local=page.getByRole("region",{name:"Synthèse hors connexion",exact:true});await local.waitFor();assert.equal(await page.locator(".ok-nav").count(),0);
 await local.getByLabel(/Phrase secrète locale/).fill("incorrect long passphrase");await local.getByRole("button",{name:"Ouvrir la copie locale"}).click();await local.getByRole("alert").waitFor();assert.equal(await local.getByText("25000 FCFA",{exact:true}).count(),0);
 await local.getByLabel(/Phrase secrète locale/).fill(secret);await local.getByRole("button",{name:"Ouvrir la copie locale"}).click();await local.getByText("25000 FCFA",{exact:true}).waitFor();assert.equal(await local.getByRole("button",{name:"Enregistrer la synthèse"}).count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 disconnected=false;denied=true;await cx.setOffline(false);await page.getByRole("button",{name:"Réessayer",exact:true}).click();await page.locator(".owner-login-screen").waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem("loyable-offline-summary-v1")),null);
 console.log("LOYABLE_OFFLINE_WEB_COLD_START_PASS",width);
 }finally{await cx.close()}
}}finally{await browser.close()}

await import("./maintenance-outbox-browser.mjs");
