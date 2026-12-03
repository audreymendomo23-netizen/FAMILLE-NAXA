import assert from "node:assert/strict";
import {chromium} from "playwright";
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:360,height:780},serviceWorkers:"block"});
 const page=await context.newPage();const observed=[],propertyOperations=[];const fixtureSite="00000000-0000-4000-8000-000000000123";let sites=[];
 const session={app_code:"loyable",device_id:"device-test",expires_in:3600,require_password_change:true,account:{member_id:"member-test",organization_id:"org-test",role_code:"owner",active_site_ids:[],accepted_legal_documents:[]}};
 await page.route("**/session/*",async route=>{
  const action=route.request().url().split("/").pop(),body=route.request().postDataJSON();observed.push(action);
  assert.equal(body.app_code,"loyable");assert.equal(body.action,action);
  if(action==="refresh")return route.fulfill({status:401,json:{message:"Session expirée."}});
  if(action==="request_recovery"){assert.equal(body.request_note,"Note test");return route.fulfill({json:{accepted:true}})}
  if(action==="login"){assert.equal(body.identifier,"LY-TEST01");if(body.password!=="fixture-only")return route.fulfill({status:401,json:{message:"Refus"}});return route.fulfill({json:session})}
  if(action==="change_password"){assert.equal(body.current_password,"fixture-only");assert.equal(body.new_password,"new-fixture-only");return route.fulfill({json:{...session,require_password_change:false}})}
  if(action==="get_legal_documents")return route.fulfill({json:{documents:["terms","privacy"].map(kind=>({kind,version:"2026-11-v1",locale:"fr",body:"Synthetic fixture "+kind}))}});
  if(action==="accept_legal_document"){assert.equal(body.accepted,true);return route.fulfill({json:{accepted:true}})}
  if(action==="complete_onboarding_step")return route.fulfill({json:{completed:true,step:body.step}});
  if(action==="billing_status")return route.fulfill({json:{configured:sites.length>0,active:false,setup_open:true,rooms:0,paid_rooms:0,monthly_amount:0,valid_until:null,history:[],referrals:{members:[],attached:0,qualified:0,progress:0,rewards:[]},reminders:[]}});
  if(action==="tenant_list")return route.fulfill({json:{memberships:[]}});
  if(action==="landlord_qr_status")return route.fulfill({json:{code:null,funding_mode:"unconfirmed",sticker_name:null}});
  if(action==="property_workspace"){
   propertyOperations.push(body.operation);
   if(body.operation==="list"){assert.deepEqual(body.input,{});return route.fulfill({json:{ok:true,data:{sites,units:[],buildings:[],unit_profiles:[],unit_profile_history:[],unit_photos:[],memberships:[],tenant_directory:[],leases:[],dues:[],arrears:[],payments:[],quittances:[],charges:[],deposits:[],architecture:{multi_owner:false}}}})}
   if(body.operation==="architecture_site_create"){assert.equal(body.input.name,"Résidence fixture");assert.match(body.input.event_id,/^[a-f0-9-]{36}$/);sites=[{id:fixtureSite,name:body.input.name}];return route.fulfill({json:{ok:true,data:{id:fixtureSite}}})}
   if(body.operation==="architecture_status")return route.fulfill({json:{ok:true,data:{premium_entitled:false,multisite:false,multi_owner:false,multi_associate:false,revision:0}}});
   if(body.operation==="architecture_members")return route.fulfill({json:{ok:true,data:{members:[],sites,units:[],buildings:[],grants:[],associate_scopes:[],proofs:[],proof_access:[],hierarchy:[],shares:[],payments:[]}}});
   if(body.operation==="supervision_tasks")return route.fulfill({json:{ok:true,data:{tasks:[]}}});
   throw Error("unexpected property operation: "+body.operation);
  }
  if(action==="logout")return route.fulfill({json:{signed_out:true}});
  throw Error("unexpected action");
 });
 await page.goto("http://127.0.0.1:4173/");
 await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();
 await page.locator("select").selectOption("ff-CM");await page.getByRole("heading",{name:"Nokkuure jeyɗo suudu"}).waitFor();
 await page.locator("select").selectOption("en");await page.getByRole("heading",{name:"Owner workspace"}).waitFor();
 await page.locator("select").selectOption("fr");
 await page.getByRole("button",{name:"Mot de passe oublié ?"}).click();
 await page.getByLabel("Identifiant LOYABLE").fill("LY-TEST01");
 await page.locator("textarea").fill("Note test");await page.getByRole("button",{name:"Envoyer la demande"}).click();
 await page.waitForFunction(()=>document.querySelector('[role=status]')?.textContent?.length>0);
 await page.getByRole("button",{name:"Retour à la connexion"}).click();
 await page.getByLabel("Mot de passe",{exact:true}).fill("wrong");await page.getByRole("button",{name:"Se connecter",exact:true}).click();
 await page.getByRole("status").filter({hasText:"Réessayez"}).waitFor();
 await page.getByLabel("Mot de passe",{exact:true}).fill("fixture-only");await page.getByRole("button",{name:"Afficher",exact:true}).click();
 assert.equal(await page.getByLabel("Mot de passe",{exact:true}).getAttribute("type"),"text");
 await page.getByRole("button",{name:"Masquer",exact:true}).click();await page.getByRole("button",{name:"Se connecter",exact:true}).click();
 await page.getByRole("heading",{name:"Sécurise ton compte"}).waitFor();
 await page.getByLabel("Mot de passe temporaire / actuel").fill("fixture-only");
 await page.getByLabel("Nouveau mot de passe (10 caractères minimum)",{exact:true}).fill("new-fixture-only");
 await page.getByLabel("Confirmer le nouveau mot de passe").fill("new-fixture-only");
 await page.getByRole("button",{name:"Enregistrer le nouveau mot de passe"}).click();
 await page.getByRole("heading",{name:"Vue d’ensemble",exact:true}).waitFor();
 await page.getByRole("heading",{name:"Premier site immobilier",exact:true}).waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await page.getByRole("button",{name:"Lire les documents"}).count(),0);
 await page.getByLabel("Nom du site",{exact:true}).fill("Résidence fixture");await page.getByRole("button",{name:"Créer le site",exact:true}).click();
 await page.getByRole("heading",{name:"Abonnement à configurer",exact:true}).waitFor();
 await page.locator('.owner-navigation a[href="#loyable-tenants"]').click();
 await page.getByLabel("Site autorisé",{exact:true}).waitFor();assert.equal(await page.getByLabel("Site autorisé",{exact:true}).inputValue(),fixtureSite);
 await page.locator(".owner-nav-more").click();
 await page.locator('.owner-navigation a[href="#loyable-collaborators"]').click();
 const arc=page.getByRole("region",{name:"Architecture du patrimoine"});await arc.getByText("Droit Premium : Non activé",{exact:true}).waitFor();assert.ok(await arc.getByRole("checkbox",{name:"Multi-associés"}).isDisabled());
 await page.getByRole("button",{name:"Se déconnecter"}).click();
 await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();
 assert.ok(await page.evaluate(()=>!Object.keys(localStorage).some(k=>/token|password|refresh/i.test(k))));
 await page.setViewportSize({width:1280,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(observed.filter(x=>["refresh","request_recovery","login","change_password","logout"].includes(x)),["refresh","request_recovery","login","login","change_password","logout"]);
 assert.ok(observed.includes("billing_status"));assert.ok(!observed.some(x=>["get_legal_documents","accept_legal_document","complete_onboarding_step"].includes(x)));
 for(const operation of ["architecture_members","architecture_status","list"])assert.ok(propertyOperations.includes(operation),operation);
 console.log("LOYABLE_CHROMIUM_AUTH_UI_PASS: responsive FR EN FF, recovery, failed login, password visibility, forced password change, direct owner workspace, initial setup, logout; mocked gateway only");

 // Separate context: real service worker, no identity or mocked session.
 const pwa=await browser.newContext({serviceWorkers:"allow"});
 const offline=await pwa.newPage();
 await offline.goto("http://127.0.0.1:4173/");
 await offline.evaluate(async()=>{await navigator.serviceWorker.ready});
 await offline.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
 const manifest=await (await pwa.request.get("http://127.0.0.1:4173/manifest.webmanifest")).json();
 assert.equal(manifest.display,"standalone");assert.equal(manifest.scope,"/");
 for(const size of [192,512]){const icon=manifest.icons.find(i=>i.sizes===size+"x"+size);assert.ok(icon);const r=await pwa.request.get("http://127.0.0.1:4173"+icon.src);assert.equal(r.status(),200);const bytes=await r.body();assert.equal(bytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a");assert.equal(bytes.readUInt32BE(16),size);assert.equal(bytes.readUInt32BE(20),size)}
 const cached=await offline.evaluate(async()=>{const names=(await caches.keys()).filter(k=>k.startsWith("loyable-shell-"));return (await Promise.all(names.map(async n=>(await (await caches.open(n)).keys()).map(r=>new URL(r.url).pathname)))).flat()});
 assert.ok(cached.includes("/")&&cached.includes("/manifest.webmanifest")&&cached.some(p=>p.startsWith("/assets/")&&p.endsWith(".js")));assert.ok(!cached.some(p=>p.startsWith("/session/")||p.startsWith("/api/")));
 await pwa.setOffline(true);await offline.reload();await offline.getByRole("button",{name:"Se connecter",exact:true}).waitFor();await offline.getByLabel("Identifiant LOYABLE").waitFor();
 await pwa.close();
 console.log("LOYABLE_PWA_SHELL_PASS: manifest, branded icons, actual service worker, offline shell and no session cache");
}finally{await browser.close()}
