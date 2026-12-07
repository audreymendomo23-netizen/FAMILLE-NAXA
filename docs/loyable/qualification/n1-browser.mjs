import assert from "node:assert/strict";
import {ownerDecisions,ownerLeaseState} from "../../../apps/web/loyable/src/owner-decisions.mjs";
const modelFixture={sites:[{id:"s"},{id:"other"}],units:[{id:"u",site_id:"s",label:"A"},{id:"v",site_id:"s",label:"B"},{id:"w",site_id:"other",label:"C"}],leases:[{id:"l",unit_id:"u",starts_on:"2026-01-01",ends_on:"2026-12-20"},{id:"x",unit_id:"w",starts_on:"2026-01-01",ends_on:"2027-01-01"}],dues:[{id:"d",lease_id:"l",kind:"rent",due_on:"2026-12-01",balance:5000},{id:"paid",lease_id:"l",kind:"rent",due_on:"2026-12-01",balance:0},{id:"outside",lease_id:"x",kind:"rent",due_on:"2026-12-01",balance:1000}]};const decisionScope={site:"s",today:"2026-12-06",limit:"2027-01-05"};assert.deepEqual(ownerDecisions(modelFixture,decisionScope).items.map(x=>x.kind),["rent","lease","unit"]);assert.equal(ownerDecisions(modelFixture,decisionScope).items[0].amount,5000);assert.equal(ownerDecisions(modelFixture,{...decisionScope,site:"wrong"}),null);assert.equal(ownerDecisions({...modelFixture,dues:[{id:"bad",lease_id:"l",kind:"rent",due_on:"bad",balance:5000}]},decisionScope).incomplete,true);assert.ok(!ownerDecisions({...modelFixture,leases:[...modelFixture.leases,{id:"uncertain",unit_id:"v",starts_on:"bad",ends_on:"2027-01-01"}]},decisionScope).items.some(x=>x.id==="unit:v"));
const reversedLease={id:"reversed",unit_id:"v",starts_on:"2027-01-01",ends_on:"2026-01-01"};assert.equal(ownerLeaseState(reversedLease,decisionScope.today,decisionScope.limit),"unknown");assert.equal(ownerLeaseState({...reversedLease,closed_at:"2026-01-01"},decisionScope.today,decisionScope.limit),"ended");assert.equal(ownerLeaseState(modelFixture.leases[0],decisionScope.today,decisionScope.limit),"ending");assert.equal(ownerLeaseState(modelFixture.leases[1],decisionScope.today,decisionScope.limit),"ending");const reversedResult=ownerDecisions({...modelFixture,leases:[...modelFixture.leases,reversedLease]},decisionScope);assert.equal(reversedResult.incomplete,true);assert.ok(!reversedResult.items.some(x=>x.id==="unit:v"));console.log("LOYABLE_OWNER_LEASE_STATE_PASS: invalid interval remains unknown across decision and register model");
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
import {businessLabel,businessField} from "../../../apps/web/loyable/src/business-display.mjs";
assert.equal(businessLabel("in_progress","fr"),"En cours");
assert.equal(businessLabel("waiting_customer","en"),"Awaiting your reply");
assert.equal(businessLabel("unexpected_internal_code","fr"),"État non renseigné");
assert.equal(businessField("property_type","villa","fr"),"villa");
assert.equal(businessField("state","published","ar"),"منشور");
assert.equal(businessField("title","Mon appartement","fr"),"Mon appartement");
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:360,height:780},serviceWorkers:"block"});
 const page=await context.newPage();const observed=[],propertyOperations=[];let refreshMode="expired",decisionFixture=false,portfolioFailureGate=null;const journalRows=[];let profilePhoto=null,fixtureLocale="fr",localeFailure=false,taskFailure=false;
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Africa/Douala",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());const currentMonth=today.slice(0,7);
 await mkdir("loyable-marketplace-evidence/owner",{recursive:true});
 const session={app_code:"loyable",device_id:"device-test",expires_in:3600,require_password_change:true,account:{member_id:"member-test",organization_id:"org-test",role_code:"owner",display_name:"Propriétaire fixture",active_site_ids:[],accepted_legal_documents:[]}};
 await page.route("**/session/*",async route=>{
  const action=route.request().url().split("/").pop(),body=route.request().postDataJSON();observed.push(action);
  assert.equal(body.app_code,"loyable");assert.equal(body.action,action);
  if(action==="refresh"){if(refreshMode==="active")return route.fulfill({json:{...session,account:{...session.account,default_locale:fixtureLocale},require_password_change:false}});return route.fulfill({status:refreshMode==="unavailable"?503:401,json:{message:"Session non disponible."}})}
  if(action==="billing_status")return route.fulfill({json:{configured:false,active:false,setup_open:true}});
  if(action==="request_recovery"){assert.equal(body.request_note,"Note test");return route.fulfill({json:{accepted:true}})}
  if(action==="login"){assert.equal(body.identifier,"LY-TEST01");if(body.password!=="fixture-only")return route.fulfill({status:401,json:{message:"Refus"}});return route.fulfill({json:session})}
  if(action==="change_password"){assert.equal(body.current_password,"fixture-only");assert.equal(body.new_password,"new-fixture-only");return route.fulfill({json:{...session,require_password_change:false}})}
  if(action==="get_legal_documents")return route.fulfill({json:{documents:["terms","privacy"].map(kind=>({kind,version:"2026-11-v1",locale:"fr",body:"Synthetic fixture "+kind}))}});
  if(action==="accept_legal_document"){assert.equal(body.accepted,true);return route.fulfill({json:{accepted:true}})}
  if(action==="complete_onboarding_step")return route.fulfill({json:{completed:true,step:body.step}});
  if(action==="landlord_qr_status")return route.fulfill({json:{code:null,funding_mode:"unconfirmed",sticker_name:null}});
  if(action==="property_workspace"){
   propertyOperations.push(body.operation);
   if(body.operation==="owner_profile_get"){assert.deepEqual(body.input,{});return route.fulfill({json:{ok:true,data:{photo:profilePhoto}}})}
   if(body.operation==="owner_profile_put"){assert.deepEqual(Object.keys(body.input),["content"]);const bytes=Buffer.from(body.input.content,"base64");assert.equal(bytes[0],255);assert.equal(bytes[1],216);assert.ok(bytes.length<=262144);profilePhoto=body.input.content;return route.fulfill({json:{ok:true,data:{photo:profilePhoto}}})}
   if(body.operation==="owner_profile_delete"){assert.deepEqual(body.input,{});profilePhoto=null;return route.fulfill({json:{ok:true,data:{photo:null}}})}
   if(["n6_camera_inventory","n6_gateway_list","n6_camera_pending"].includes(body.operation)){assert.deepEqual(body.input,{});return route.fulfill({json:{ok:true,data:{rows:[]}}})}
   if(body.operation==="n6_owner_decision_record"){assert.equal(body.input.kind,"rent");assert.equal(body.input.record_id,"decision-due");assert.equal(body.input.amount,5000);assert.equal(body.input.decision,"approved");const row={...body.input,unit_label:"Logement fixture",created_at:new Date().toISOString()};journalRows.push(row);return route.fulfill({json:{ok:true,data:{saved:true,event_id:row.event_id,created_at:row.created_at}}})}
   if(body.operation==="n6_support_list"){assert.deepEqual(body.input,{});return route.fulfill({json:{ok:true,data:{rows:[]}}})}
    if(body.operation==="n6_owner_decision_history")return route.fulfill({json:{ok:true,data:{rows:journalRows,has_more:false}}});
   if(body.operation==="list"){assert.deepEqual(body.input,{});if(portfolioFailureGate){const gate=portfolioFailureGate;portfolioFailureGate=null;await gate;return route.fulfill({status:503,json:{message:"Synthetic portfolio unavailable"}})}return route.fulfill({json:{ok:true,data:{sites:[{id:"site-fixture",name:"Résidence test"}],units:[{id:"unit-fixture",site_id:"site-fixture",label:"Logement fixture"},...(decisionFixture?Array.from({length:7},(_,i)=>({id:"decision-unit-"+i,site_id:"site-fixture",label:"Vacant "+i})):[])],unit_photos:[],unit_profiles:[],memberships:[],leases:[{id:"lease-fixture",unit_id:"unit-fixture",starts_on:"2020-01-01",ends_on:"2099-12-31",monthly_rent:100000}],dues:[{id:"due-fixture",lease_id:"lease-fixture",kind:"rent",due_on:today,amount:100000,balance:60000},...(decisionFixture?[{id:"decision-due",lease_id:"lease-fixture",kind:"rent",due_on:"2020-01-01",amount:5000,balance:5000}]:[])],payments:[{id:"payment-fixture",due_id:"due-fixture",amount:30000,confirmed_at:new Date().toISOString(),reference:"FIXTURE-CASH"},{id:"allocation-fixture",due_id:"due-fixture",amount:10000,confirmed_at:new Date().toISOString(),reference:"FIXTURE-ADVANCE",from_advance:true}],charges:[],deposits:[],architecture:{multi_owner:false}}}})}
   if(body.operation==="n5_maintenance_inbox")return route.fulfill({json:{ok:true,data:{rows:[{id:"maintenance-fixture",title:"Réparation fixture",unit:"Logement test",state:"in_progress"}]}}});
   if(body.operation==="n5_listing_list")return route.fulfill({json:{ok:true,data:{rows:[{id:"listing-fixture",title:"Annonce fixture",city:"Douala",state:"draft"}]}}});
   if(body.operation==="architecture_status")return route.fulfill({json:{ok:true,data:{premium_entitled:false,multisite:false,multi_owner:false,multi_associate:false,revision:0}}});
   if(body.operation==="architecture_members")return route.fulfill({json:{ok:true,data:{members:[],sites:[],units:[],buildings:[],grants:[],associate_scopes:[],proofs:[],proof_access:[],hierarchy:[],shares:[],payments:[]}}});
   if(body.operation==="supervision_tasks"){if(taskFailure){taskFailure=false;return route.fulfill({json:{ok:true,data:{rows:[]}}})}return route.fulfill({json:{ok:true,data:{tasks:[]}}})}
   if(body.operation==="n6_locale_set"){assert.ok(["fr","en","ff-CM","ar"].includes(body.input.locale));assert.deepEqual(Object.keys(body.input),["locale"]);if(localeFailure){localeFailure=false;return route.fulfill({status:503,json:{}})}fixtureLocale=body.input.locale;return route.fulfill({json:{ok:true,data:{locale:fixtureLocale}}})}
   throw Error("unexpected property operation: "+body.operation);
  }
  if(action==="logout")return route.fulfill({json:{signed_out:true}});
  throw Error("unexpected action");
 });
 await page.addInitScript(()=>{window.__startupTrace=[];new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1&&n.matches?.(".naxa-startup"))window.__startupTrace.push({images:[...n.querySelectorAll("img")].map(i=>i.getAttribute("src")),pointer:getComputedStyle(n).pointerEvents,hidden:n.getAttribute("aria-hidden")})}).observe(document,{childList:true,subtree:true})});
 await page.goto("http://127.0.0.1:4173/");
 // Strict asset check, independent of the optional startup timing on slow devices.
 const startupAssets=await page.evaluate(async()=>{return await Promise.all(["/naxa-sticker-logo.png","/loyable-tenant-wordmark.png"].map(async src=>{const im=new Image();im.src=src;await im.decode();const c=document.createElement("canvas");c.width=c.height=48;const ctx=c.getContext("2d");ctx.drawImage(im,0,0,48,48);const d=ctx.getImageData(0,0,48,48).data;let transparent=0,visible=0;for(let i=3;i<d.length;i+=4){if(d[i]<16)transparent++;if(d[i]>128)visible++}return {src,transparent,visible}}))});
 assert.ok(startupAssets.every(a=>a.transparent>=48&&a.visible>=48),"official startup logos must contain transparent and visible pixels: "+JSON.stringify(startupAssets));
 await page.waitForFunction(()=>!document.querySelector(".naxa-startup"),{},{timeout:4000});
 const trace=await page.evaluate(()=>window.__startupTrace);assert.ok(trace.length<=1);for(const row of trace){assert.deepEqual(row.images,["/naxa-sticker-logo.png","/loyable-tenant-wordmark.png"]);assert.equal(row.pointer,"none");assert.equal(row.hidden,"true")}
 console.log("LOYABLE_STARTUP_ASSETS_PASS: existing logos decoded, alpha pixels checked, optional nonblocking overlay cleaned up");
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
 await page.getByRole("heading",{name:"Espace propriétaire"}).waitFor();
 await page.locator(".owner-rent-copy strong").getByText(/30\s*000\s*FCFA/).waitFor();
 const nav=page.locator(".ok-nav"),board=page.locator(".ok-board");
 const assertPlot=async(expected)=>{const bars=await page.locator(".vp-trend-bar").evaluateAll(els=>els.map(e=>({amount:Number(e.getAttribute("data-amount")),height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width,fill:getComputedStyle(e).fill,svgHeight:e.ownerSVGElement.getBoundingClientRect().height,selected:e.closest("button").getAttribute("aria-pressed")==="true"})));assert.equal(bars.length,6);assert.equal(bars.reduce((n,b)=>n+b.amount,0),expected);assert.equal(bars.filter(b=>b.selected).length,1);assert.ok(bars.every(b=>b.svgHeight>=70&&b.width>0&&b.fill!=="none"&&b.fill!=="rgba(0, 0, 0, 0)"&&(b.amount>0?b.height>1:b.height===0)));if(expected>0){const peak=Math.max(...bars.map(b=>b.amount));assert.ok(bars.every(b=>Math.abs(b.height-b.svgHeight*b.amount/peak)<1));assert.ok(bars.some(b=>b.amount===peak&&b.height>=70));}};
 const openNav=async(name,exact=true)=>{if(name==="Mon compte"){await page.locator(".vp-profile-trigger").click();const link=page.locator(".vp-profile-popover a");await link.click();await page.locator('.ok-content[data-owner-route="loyable-profile"]').waitFor();await page.waitForFunction(()=>document.querySelector(".vp-profile-popover a")?.getAttribute("aria-current")==="page");return link;}const link=nav.getByRole("link",{name,exact,includeHidden:true});if(!await link.isVisible())await nav.getByRole("button",{name:"Plus",exact:true}).click();await link.click();return link};
 await board.getByRole("heading",{name:"Loyers",exact:true}).waitFor();
 assert.equal(await nav.getByRole("link",{name:"Tableau de bord"}).getAttribute("aria-current"),"page");
 assert.equal(await board.locator(".ok-columns").evaluate(e=>e.classList.contains("ok-list")),true);
 await board.getByRole("button",{name:"Tableau",exact:true}).click();
 assert.equal(await page.locator(".ok-board .ok-column").count(),5);
 await page.locator(".vp-kpi").filter({hasText:"Reste à encaisser"}).getByText(/60\s*000\s*FCFA/).waitFor();
 await page.locator(".ok-column.ok-due").getByText("Logement fixture",{exact:true}).waitFor();
 await page.locator(".vp-overview-filters select").selectOption("site-fixture");
 await page.locator(".owner-rent-copy strong").getByText(/30\s*000\s*FCFA/).waitFor();
 await assertPlot(30000);assert.equal(await page.locator(".vp-kpi-spark polyline").count(),1);
 const previousMonth=await page.locator(".vp-trend-point").first().getAttribute("aria-label");await page.locator(".vp-trend-point").first().click();assert.equal(await page.locator(".vp-overview-filters input[type=month]").inputValue(),previousMonth.slice(0,7));
 await page.locator(".vp-overview-filters input[type=month]").fill("2000-01");
 await page.locator(".owner-rent-copy strong").getByText(/^0\s*FCFA$/).waitFor();await assertPlot(0);
 assert.equal(await board.locator(".ok-item").count(),0);
 await page.locator(".vp-overview-filters input[type=month]").fill(currentMonth);
 await page.locator(".vp-overview-filters select").selectOption("");
 await board.locator(".ok-item").waitFor();

 await board.getByRole("button",{name:"Liste",exact:true}).click();
 assert.equal(await board.locator(".ok-columns").evaluate(el=>el.classList.contains("ok-list")),true);
 await board.getByRole("table").waitFor();
 await board.getByRole("button",{name:"Tableau",exact:true}).click();
 await openNav("Patrimoine",false);
 await page.locator(".ok-board").getByRole("heading",{name:"Logements",exact:true}).waitFor();
 await page.locator(".ok-board").getByRole("heading",{name:"Baux",exact:true}).waitFor();assert.equal(await page.locator(".ok-board .vp-register").count(),2);assert.equal(await page.locator(".ok-board .vp-register-summary").count(),2);
 await page.locator("#ok-property-management").getByRole("button",{name:"Galerie",exact:true}).click();
 assert.equal(await page.locator(".vp-unit-gallery").isVisible(),true);
 await page.locator(".vp-unit-gallery").getByText("Aucune photo disponible",{exact:true}).waitFor();
 const unitBoard=page.locator(".ok-board").filter({has:page.getByRole("heading",{name:"Logements",exact:true})});
 const unitCard=unitBoard.getByRole("button",{name:/Logement fixture/});await unitCard.click();
 const close=unitBoard.locator(".ok-detail").getByRole("button",{name:"Fermer",exact:true});
 await close.waitFor();assert.equal(await close.evaluate(e=>e===document.activeElement),true);
 await page.keyboard.press("Escape");await unitBoard.locator(".ok-detail").waitFor({state:"hidden"});
 await unitCard.evaluate(e=>new Promise(resolve=>requestAnimationFrame(()=>resolve(e===document.activeElement)))).then(v=>assert.equal(v,true));console.log("LOYABLE_OWNER_REGISTER_DEFAULT_PASS: table default, compact rows, exact record and keyboard focus");
 const registerViewport=page.viewportSize();try{
  for(const width of [360,820,1280]){
   await page.setViewportSize({width,height:800});
   const geometry=await unitBoard.locator(".vp-register").evaluate(table=>{
    const row=table.tBodies[0].rows[0],cells=[...row.cells];return {table:getComputedStyle(table).display,row:getComputedStyle(row).display,cells:cells.map(c=>({display:getComputedStyle(c).display,rect:c.getBoundingClientRect().toJSON()})),rowHeight:row.getBoundingClientRect().height,touch:row.querySelector("button").getBoundingClientRect().height,overflow:document.documentElement.scrollWidth>innerWidth+1};
   });
   assert.equal(geometry.cells.length,5);assert.ok(geometry.cells.every(c=>c.rect.width>0&&c.rect.height>0));assert.equal(geometry.overflow,false);
   if(width===360){assert.equal(geometry.row,"grid");assert.ok(geometry.touch>=44);assert.ok(geometry.rowHeight<=116,"compact French fixture row "+geometry.rowHeight);assert.ok(Math.abs(geometry.cells[0].rect.y-geometry.cells[3].rect.y)<24);assert.equal(await unitBoard.locator(".vp-register tbody tr").first().evaluate(el=>getComputedStyle(el).borderRadius),"0px");}
   else {assert.equal(geometry.table,"table");assert.equal(geometry.row,"table-row");assert.ok(geometry.cells.every(c=>c.display==="table-cell"));}
  }
 }finally{await page.setViewportSize(registerViewport)}
 console.log("LOYABLE_REFERENCE_REGISTER_RESPONSIVE_PASS: desktop and tablet table, phone continuous rows, five fields retained");


 await page.locator("#ok-property-management").getByRole("button",{name:"Liste",exact:true}).click();
 assert.equal(await page.locator("#loyable-profile").isVisible(),false);
 assert.equal(await page.getByRole("region",{name:"Architecture du patrimoine",includeHidden:true}).count(),0);
 await page.locator(".vp-profile-trigger").click();await page.locator("[data-owner-qr-entry]").click();await page.locator("#vp-landlord-qr").waitFor();assert.equal(await page.locator(".ok-content").getAttribute("data-owner-route"),"loyable-tenants");await page.getByRole("link",{name:"Télécharger le QR universel (PNG)",exact:true}).waitFor();
 console.log("LOYABLE_OWNER_QR_DISCOVERY_PASS: header profile to existing landlord QR, universal PNG export visible");
 await openNav("Collaborateurs",false);
 assert.equal(await nav.getByRole("link",{name:"Collaborateurs",exact:false,includeHidden:true}).getAttribute("aria-current"),"page");
 assert.equal(await page.locator("#loyable-management").isVisible(),false);
 await page.getByRole("region",{name:"Architecture du patrimoine"}).getByText("Droit Premium : Non activé",{exact:true}).waitFor();
 const arc=page.getByRole("region",{name:"Architecture du patrimoine"});assert.ok(await arc.getByRole("checkbox",{name:"Multi-associés"}).isDisabled());await arc.getByRole("region",{name:"Tâches des concierges"}).waitFor();
 assert.equal(await page.locator("#loyable-collaborators").isVisible(),true);
 for(const [label,id] of [["Locataires","loyable-tenants"],["Maintenance","loyable-maintenance"],["Documents","loyable-documents"],["Services immobiliers","loyable-services"],["Assistance","loyable-assistance"],["Mon compte","loyable-profile"]]){
  const link=await openNav(label);await page.locator("#"+id).waitFor();assert.equal(await link.getAttribute("aria-current"),"page");
  assert.equal(await page.locator("#loyable-collaborators").isVisible(),false);
 if(id==="loyable-tenants"){await page.getByRole("region",{name:"Fiches locataires",exact:true}).waitFor();assert.equal(await page.locator("#ok-property-management").getByRole("button",{name:"Fiches locataires",exact:true}).isVisible(),true);}
 if(id==="loyable-services"){const service=page.locator("#loyable-services .b5-hub");assert.equal(await service.getByRole("button",{name:"Recherche de prestataires",exact:true}).getAttribute("aria-pressed"),"true");await service.locator(".vp-b5-intro").getByRole("heading",{name:"Recherche de prestataires",exact:true}).waitFor();await service.getByRole("button",{name:"Rechercher / actualiser",exact:true}).waitFor();}
 if(id==="loyable-assistance"){const assistance=page.locator("#loyable-assistance");assert.equal(await assistance.getByRole("button",{name:"FAQ",exact:true}).getAttribute("aria-pressed"),"true");await assistance.getByRole("region",{name:"FAQ",exact:true}).waitFor();await assistance.getByRole("button",{name:"Ouvrir l’assistant immobilier",exact:true}).waitFor();}

 }
 await openNav("Maintenance",true);
 const maintenance=page.locator("#loyable-maintenance");
 await maintenance.getByRole("button",{name:"Rechercher / actualiser",exact:true}).click();
 await maintenance.locator(".vp-service-column").getByRole("heading",{name:/En cours/}).waitFor();
 await maintenance.locator(".vp-service-item").getByText("Réparation fixture").waitFor();
 await openNav("Annonces",true);
 const listings=page.locator("#loyable-listings");
 await listings.getByRole("button",{name:"Rechercher / actualiser",exact:true}).click();
 await listings.locator(".vp-service-column").getByRole("heading",{name:/Brouillon/}).waitFor();
 await listings.getByRole("button",{name:"Liste",exact:true}).click();
 await listings.locator(".b5-record").getByText("Annonce fixture",{exact:false}).waitFor();
 await listings.getByRole("button",{name:"Tableau",exact:true}).click();
 await listings.locator(".vp-service-item").getByText("Annonce fixture").waitFor();
 assert.equal(await nav.getByRole("link",{name:"Annonces",exact:true,includeHidden:true}).count(),1);
 await nav.getByRole("button",{name:"Plus",exact:true}).click();assert.equal(await nav.getByRole("link").count(),10);await page.keyboard.press("Escape");assert.equal(await nav.getByRole("button",{name:"Plus",exact:true}).getAttribute("aria-expanded"),"false");
 await openNav("Finances",false);
 assert.equal(await page.getByRole("region",{name:"Architecture du patrimoine",includeHidden:true}).count(),0);
 await board.getByRole("heading",{name:"Loyers",exact:true}).waitFor();
 assert.equal(await page.locator("#loyable-overview").isVisible(),false);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.setViewportSize({width:1280,height:800});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await page.locator('[data-vision-product="360"]').count(),1);
 assert.equal(await page.locator(".ok-nav").evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(255, 255, 255)");
 assert.equal(await nav.locator(".vp-mobile-more").isVisible(),false);
 const navStyle=await nav.locator("a").evaluateAll(els=>els.map(e=>({shadow:getComputedStyle(e).textShadow,bg:getComputedStyle(e).backgroundColor,width:e.getBoundingClientRect().width,selected:e.getAttribute("aria-current")==="page"})));assert.ok(navStyle.every(x=>x.shadow==="none"&&x.width>180&&(x.selected||x.bg==="rgba(0, 0, 0, 0)")));
 assert.equal(await page.locator(".owner-private-shell").evaluate(e=>getComputedStyle(e).getPropertyValue("--ok-blue").trim()),"#082A5D");
 assert.equal(await page.locator(".owner-private-shell").evaluate(e=>getComputedStyle(e).getPropertyValue("--ok-orange").trim()),"#E89A67");
 const compact=nav.getByRole("button",{name:"Navigation compacte"});await compact.click();assert.equal(await compact.getAttribute("aria-pressed"),"true");
 assert.equal(await nav.getByRole("link").count(),10);await compact.click();
 const lang=page.locator(".vp-owner-languages");
 for(const [code,title] of [["fr","Tableau de bord"],["en","Dashboard"],["ff-CM","Ƴeewndo"],["ar","لوحة التحكم"]]){
  await lang.getByRole("button",{name:({fr:"Français",en:"English","ff-CM":"Fulfulde",ar:"العربية"})[code],exact:true}).click();await openNav(title,true);
  await page.locator("#vp-owner-title").getByText(title,{exact:true}).waitFor();
  assert.equal(await page.locator("html").getAttribute("dir"),code==="ar"?"rtl":"ltr");
  for(const width of [360,820,1280,1920]){
   await page.setViewportSize({width,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const navBox=await nav.boundingBox();assert.ok(navBox&&navBox.width>0);assert.ok(await nav.locator("a:visible").evaluateAll(els=>els.every(e=>getComputedStyle(e).textShadow==="none")));assert.equal(await nav.locator(".vp-mobile-more").isVisible(),width===360);assert.ok(await nav.evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert.equal(await page.locator(".vp-trend-point").count(),6);await assertPlot(30000);assert.ok(await page.locator(".vp-activity").isVisible());assert.ok(await page.locator(".vp-decision-centre").isVisible());assert.ok(await page.locator(".vp-attention-row,.owner-shortcuts a").evaluateAll(els=>els.every(e=>getComputedStyle(e).textShadow==="none")));if(width===820)assert.ok(navBox.width>=70&&navBox.width<=80);if(width===360)assert.ok(navBox.y+navBox.height<=801);
   const shell=await page.locator(".owner-private-shell").boundingBox();const header=await page.locator(".loyable-header").boundingBox();assert.ok(shell&&header&&Math.abs(shell.x)<2&&Math.abs(shell.width-width)<2&&Math.abs(header.x)<2&&Math.abs(header.width-width)<2);assert.equal(await page.locator(".owner-shortcuts a").count(),4);assert.equal(await page.locator(".vp-owner-heading").getByText("Connecte-toi à ton espace professionnel.",{exact:true}).count(),0);const footer=await page.locator(".vp-brand-footer").boundingBox(),logo=await page.locator(".vp-footer-loyable").boundingBox();assert.ok(footer&&logo&&logo.x>=footer.x&&logo.x<footer.x+footer.width/3);await page.screenshot({path:"loyable-marketplace-evidence/owner/"+code+"-"+width+".png",animations:"disabled"});
  }
 }
 console.log("LOYABLE_OWNER_PLOT_GEOMETRY_PASS: positive and zero series, exact proportional SVG bounds, 4 locales x 4 viewports, advance excluded, selection preserved");
 await lang.getByRole("button",{name:"Français",exact:true}).click();
 assert.deepEqual(observed.filter(x=>x!=="property_workspace"&&x!=="billing_status"),["refresh","request_recovery","login","login","change_password","landlord_qr_status","landlord_qr_status"]);assert.equal(observed.filter(x=>x==="property_workspace").length,7);assert.deepEqual(propertyOperations.slice().sort(),["architecture_members","architecture_status","list","n5_listing_list","n5_maintenance_inbox","owner_profile_get","supervision_tasks"]);
 await openNav("Tableau de bord");await page.locator(".vp-owner-kicker").getByText("Espace propriétaire",{exact:true}).waitFor();const beforeCamera=propertyOperations.length;await page.getByRole("button",{name:"Caméras",exact:true}).click();await page.locator('.ok-content[data-owner-route="loyable-services"]').waitFor();await page.getByRole("heading",{name:"Vidéosurveillance",exact:true}).waitFor();assert.equal(new URL(page.url()).hash,"#loyable-cameras");await page.waitForResponse(r=>r.url().endsWith("/session/property_workspace")&&r.request().postDataJSON().operation==="n6_camera_pending",{timeout:5000}).catch(()=>{assert.ok(propertyOperations.slice(beforeCamera).includes("n6_camera_pending"))});assert.deepEqual(propertyOperations.slice(beforeCamera).filter(op=>op.startsWith("n6_camera")||op==="n6_gateway_list").sort(),["n6_camera_inventory","n6_camera_pending","n6_gateway_list"]);await page.goBack();await page.locator('.ok-content[data-owner-route="loyable-overview"]').waitFor();console.log("LOYABLE_OWNER_CAMERA_SHORTCUT_PASS: existing security panel, synthetic reads, browser back");
 await page.locator(".vp-profile-trigger").click();await page.getByRole("button",{name:"Modifier ma photo",exact:true}).click();const photoEditor=page.locator("#vp-profile-photo-editor");await photoEditor.getByRole("button",{name:"Choisir une photo",exact:true}).waitFor();const png=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=c.height=32;const ctx=c.getContext("2d");ctx.fillStyle="#376bb1";ctx.fillRect(0,0,32,32);return c.toDataURL("image/png").split(",")[1]});await photoEditor.locator('input[type=file]').first().setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});await photoEditor.getByRole("button",{name:"Confirmer la photo",exact:true}).click();await photoEditor.getByRole("status").getByText("Photo enregistrée",{exact:true}).waitFor();await page.locator(".vp-profile-avatar img").waitFor();assert.ok(profilePhoto);await photoEditor.getByRole("button",{name:"Supprimer la photo",exact:true}).click();await page.locator(".vp-profile-avatar img").waitFor({state:"detached"});assert.equal(profilePhoto,null);await openNav("Tableau de bord");console.log("LOYABLE_OWNER_PHOTO_EDITOR_PASS: direct profile entry, PNG compression, synthetic persisted response, header update and removal");
 decisionFixture=true;await openNav("Tableau de bord");await page.locator(".vp-overview-filters").getByRole("button").click();const decisions=page.getByRole("region",{name:"Centre de décisions"});await decisions.getByRole("button",{name:"Examiner",exact:true}).first().waitFor();assert.equal(await decisions.getByRole("button",{name:"Examiner",exact:true}).count(),6);await decisions.getByRole("button",{name:"Suivant",exact:true}).click();assert.equal(await decisions.getByRole("button",{name:"Examiner",exact:true}).count(),2);await decisions.getByRole("button",{name:"Précédent",exact:true}).click();assert.equal(await decisions.getByRole("button",{name:"Examiner",exact:true}).count(),6);await decisions.getByRole("searchbox",{name:"Rechercher un logement"}).fill("introuvable");assert.equal(await decisions.getByRole("button",{name:"Examiner",exact:true}).count(),0);await decisions.getByRole("searchbox",{name:"Rechercher un logement"}).fill("fixture");await decisions.getByRole("button",{name:"Examiner",exact:true}).waitFor();assert.ok(await decisions.locator(".vp-decision-summary strong").getByText(/5\s*000\s*FCFA/).isVisible());assert.equal(await decisions.getAttribute("aria-busy"),"false");const valueBdi=decisions.locator(".vp-decision-list article[data-kind=rent] bdi");assert.equal(await valueBdi.count(),2);assert.equal(await valueBdi.nth(0).innerText(),"2020-01-01");assert.match(await valueBdi.nth(1).innerText(),/5\s*000\s*FCFA/);console.log("LOYABLE_DECISION_BIDI_PASS: date and amount isolated, loaded state not busy");console.log("LOYABLE_DECISION_QUEUE_PASS: 8 recommendations, all reachable, search, amount and page reset");const beforeDecisionCalls=observed.length;await decisions.getByRole("button",{name:"Examiner",exact:true}).click();const decisionDialog=decisions.getByRole("dialog");await decisionDialog.waitFor();await decisionDialog.getByText(/Aucun message, paiement/).waitFor();await page.keyboard.press("Escape");await decisionDialog.waitFor({state:"hidden"});assert.equal(observed.length,beforeDecisionCalls);await decisions.getByRole("button",{name:"Examiner",exact:true}).click();await decisionDialog.getByRole("button",{name:"Valider la recommandation",exact:true}).click();await decisionDialog.getByText("Décision enregistrée — aucune action exécutée",{exact:true}).waitFor();assert.equal(journalRows.length,1);await decisionDialog.getByRole("button",{name:"Fermer",exact:true}).click();await decisionDialog.waitFor({state:"hidden"});await decisions.getByRole("button",{name:"Afficher le journal",exact:true}).click();await decisions.locator(".vp-decision-history").getByText("Validée",{exact:true}).waitFor();await decisions.getByRole("button",{name:"Examiner",exact:true}).click();await decisionDialog.getByRole("button",{name:"Ouvrir le registre",exact:true}).click();console.log("LOYABLE_OWNER_DECISION_JOURNAL_UI_PASS: explicit review and server acknowledgement, journal read, navigation preserved; mocked transport");await page.locator('.ok-content[data-owner-route="loyable-finance"]').waitFor();const targetBoard=page.locator("#loyable-management .ok-board");const targetDetail=targetBoard.locator('.ok-detail[data-record-id="decision-due"]');await targetDetail.waitFor();assert.equal(await targetBoard.locator('input[type="month"]').inputValue(),"2020-01");assert.ok(await targetDetail.getByText(/5\s*000\s*FCFA/).first().isVisible());await targetDetail.getByRole("button",{name:"Fermer",exact:true}).click();await targetDetail.waitFor({state:"hidden"});await page.waitForFunction(()=>document.activeElement?.getAttribute("data-owner-record")==="decision-due");console.log("LOYABLE_DECISION_EXACT_RECORD_PASS: historical due selected by ID, correct month and balance, explicit close");console.log("LOYABLE_OWNER_DECISION_REVIEW_PASS: scoped overdue recommendation, explanation, escape, no mutation, explicit register navigation");
 // Dedicated actual motion check. Existing geometry matrix uses reduced motion for stable evidence.
 await page.setViewportSize({width:1280,height:900});
 await page.evaluate(()=>{window.__ownerCountTrace=[];const read=()=>{const n=document.querySelector(".owner-rent-copy .vp-owner-count");if(!n)return;const v=n.getAttribute("data-count-value"),state=n.getAttribute("data-count-state");if(v!==null&&state==="running")window.__ownerCountTrace.push(Number(v))};const o=new MutationObserver(read);o.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-count-value","data-count-state"]});window.__ownerCountObserver=o});
 await openNav("Tableau de bord");
 await page.waitForFunction(()=>{const cards=[...document.querySelectorAll(".vp-metrics>div")];return cards.length===4&&cards.every(e=>e.dataset.ownerReveal==="seen"&&e.dataset.ownerRevealAt)},{},{timeout:15000});
 await page.waitForFunction(()=>{const n=document.querySelector(".owner-rent-copy .vp-owner-count");return n?.getAttribute("data-count-state")==="done"&&n?.getAttribute("data-count-value")==="30000"});
 const countTrace=await page.evaluate(()=>{window.__ownerCountObserver.disconnect();return window.__ownerCountTrace});assert.ok(countTrace.includes(0),"KPI starts at zero");assert.ok(countTrace.some(v=>v>0&&v<30000),"KPI has intermediate values");assert.ok(countTrace.every((v,i)=>v>=0&&v<=30000&&(i===0||v>=countTrace[i-1])),"KPI never overshoots or reverses");
 console.log("LOYABLE_OWNER_COUNTUP_PASS: zero, monotonic intermediate steps, exact 30000 FCFA");
 const firstReveal=await page.locator(".vp-metrics>div").evaluateAll(els=>els.map(e=>Number(e.dataset.ownerRevealAt)).sort((a,b)=>a-b));
 assert.ok(firstReveal.every((t,i)=>i===0||t-firstReveal[i-1]>=145),"individual KPI start intervals "+JSON.stringify(firstReveal));
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await page.evaluate(()=>window.scrollTo(0,0));
 const persistent=await page.locator(".vp-metrics>div").evaluateAll(els=>els.map(e=>Number(e.dataset.ownerRevealAt)).sort((a,b)=>a-b));
 assert.deepEqual(persistent,firstReveal,"seen KPI must not restart on reverse scroll");assert.equal(await page.locator(".owner-rent-copy .vp-owner-count").getAttribute("data-count-value"),"30000");
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.waitForFunction(()=>!document.querySelector('[data-owner-reveal="pending"],[data-owner-reveal="pending-control"]'));
 assert.equal(await page.locator('[data-owner-reveal="pending"],[data-owner-reveal="pending-control"]').count(),0);assert.equal(await page.locator('.vp-owner-count[data-count-state="running"]').count(),0);
 console.log("LOYABLE_OWNER_SEQUENTIAL_MOTION_PASS: four distinct KPI starts, persistent timestamps after scroll, reduced motion");
 // All-route shell matrix: retain existing business assertions above; record each route state.
 // Focused regression: existing supervision through Collaborateurs; explicit server locale save, error and retry.
 await page.locator('.market-languages button[lang="fr"]').click();
 taskFailure=true;await openNav("Collaborateurs");
 const tasks=page.locator("#vp-staff-supervision");await tasks.getByRole("alert").waitFor();assert.equal(taskFailure,false);
 await page.getByRole("button",{name:/Supervision des tâches/}).click();
 await tasks.getByRole("button",{name:"Actualiser",exact:true}).click();
 await tasks.getByText("Aucune tâche enregistrée.",{exact:true}).waitFor();assert.equal(await tasks.getByRole("alert").count(),0);
 assert.equal(await page.locator("#vp-staff-supervision").count(),1);
 await openNav("Mon compte");const pref=page.locator("#vp-profile-preferences");
 await pref.getByLabel("Langue",{exact:true}).selectOption("ar");assert.equal(await page.locator("html").getAttribute("dir"),"rtl");assert.equal(fixtureLocale,"fr");
 localeFailure=true;await pref.getByRole("button",{name:"حفظ · اللغة",exact:true}).click();await pref.getByRole("alert").waitFor();assert.equal(fixtureLocale,"fr");
 await pref.getByRole("button",{name:"حفظ · اللغة",exact:true}).click();await pref.getByText("تم حفظ اللغة.",{exact:true}).waitFor();assert.equal(fixtureLocale,"ar");
 refreshMode="active";await page.reload();await page.locator(".vp-profile-trigger").waitFor();assert.equal(await page.locator("html").getAttribute("lang"),"ar");
 await page.locator('.market-languages button[lang="fr"]').click();await pref.getByRole("button",{name:"Enregistrer la langue",exact:true}).click();await pref.getByText("Langue enregistrée.",{exact:true}).waitFor();assert.equal(fixtureLocale,"fr");
 await openNav("Tableau de bord");
 console.log("LOYABLE_OWNER_SUPERVISION_LOCALE_PASS: direct task shortcut, malformed recovery, no auto-write, explicit save, failed save retry and reload; synthetic gateway");
 // Regression for hosted audit's ten blocked property tabs at 360px.
 const mobileTabViewport=page.viewportSize(),mobileTabTheme=page.getByRole("button",{name:"Light / dark",exact:true});
 let mobilePropertyChecks=0;
 await page.setViewportSize({width:360,height:900});
 for(const theme of ["light","dark"]){
  if(await page.locator("html").getAttribute("data-theme")!==theme)await mobileTabTheme.click();
  await page.waitForFunction(t=>document.documentElement.dataset.theme===t&&!document.documentElement.dataset.ownerThemeTransition,theme);
  for(const [code,label] of [["fr","Français"],["en","English"],["ff-CM","Fulfulde"],["ar","العربية"]]){
   await lang.getByRole("button",{name:label,exact:true}).click();
   for(const route of ["loyable-housing","loyable-finance"]){
    const link=nav.locator('a[href="#'+route+'"]');if(!await link.isVisible())await nav.locator(".vp-mobile-more").click();await link.click();
    await page.locator('.ok-content[data-owner-route="'+route+'"]').waitFor();
    const panel=page.locator("#ok-property-management>section"),tabs=panel.locator(":scope>nav>button:visible");await tabs.first().waitFor();assert.equal(await tabs.count(),2);
    const quick=page.locator(".vp-task-nav .vp-task-link").last();await quick.click();
    for(const i of [1,0]){
     const button=tabs.nth(i);assert.equal(await button.isEnabled(),true);
     await button.evaluate(el=>el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"}));
     const handle=await button.elementHandle();try{await page.waitForFunction(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.height>=44&&!!hit&&(hit===el||el.contains(hit))},handle,{timeout:3000})}finally{await handle?.dispose()}
     await button.click({timeout:3000});assert.equal(await button.getAttribute("aria-pressed"),"true",code+" "+theme+" "+route+" tab "+i);
     assert.equal(await tabs.nth(1-i).getAttribute("aria-pressed"),"false");assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    mobilePropertyChecks++;
   }
  }
 }
 assert.equal(mobilePropertyChecks,16);console.log("LOYABLE_OWNER_MOBILE_PROPERTY_TABS_PASS: 16 configurations, both tabs, hit testing and selected state, no forced clicks");
 // Independent direct-click check: shorter mobile screens, no explicit scrollIntoView or force.
 let directMobileClicks=0;
 for(const height of [640,780]){
  await page.setViewportSize({width:360,height});
  for(const theme of ["light","dark"]){
   if(await page.locator("html").getAttribute("data-theme")!==theme)await mobileTabTheme.click();
   await page.waitForFunction(t=>document.documentElement.dataset.theme===t&&!document.documentElement.dataset.ownerThemeTransition,theme);
   for(const [code,label] of [["fr","Français"],["en","English"],["ff-CM","Fulfulde"],["ar","العربية"]]){
    await lang.getByRole("button",{name:label,exact:true}).click();
    for(const route of ["loyable-housing","loyable-finance"]){
     const link=nav.locator('a[href="#'+route+'"]');if(!await link.isVisible())await nav.locator(".vp-mobile-more").click();await link.click();
     await page.locator('.ok-content[data-owner-route="'+route+'"]').waitFor();
     const panel=page.locator("#ok-property-management>section"),tabs=panel.locator(":scope>nav>button:visible");await tabs.first().waitFor();assert.equal(await tabs.count(),2);
     await page.locator(".vp-task-nav .vp-task-link").last().click();
     for(const i of [1,0]){
      const button=tabs.nth(i);assert.equal(await button.isEnabled(),true);
      try{
       await button.click({timeout:5000});
       assert.equal(await button.getAttribute("aria-pressed"),"true");
       assert.equal(await tabs.nth(1-i).getAttribute("aria-pressed"),"false");
       assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
       assert.ok(await panel.isVisible());directMobileClicks++;
      }catch(error){console.error("LOYABLE_OWNER_MOBILE_DIRECT_CLICK_FAIL "+JSON.stringify({height,theme,code,route,index:i,errorType:error?.name}));throw error}
     }
    }
   }
  }
 }
 assert.equal(directMobileClicks,64);console.log("LOYABLE_OWNER_MOBILE_DIRECT_CLICK_PASS: 64 clicks; 360x640/780, four locales, two themes, two routes, no explicit centering or force");

 await lang.getByRole("button",{name:"Français",exact:true}).click();
 if(await page.locator("html").getAttribute("data-theme")!=="light")await mobileTabTheme.click();
 await page.waitForFunction(()=>document.documentElement.dataset.theme==="light"&&!document.documentElement.dataset.ownerThemeTransition);
 await page.setViewportSize(mobileTabViewport);await openNav("Tableau de bord");
 const matrixRoutes=["loyable-overview","loyable-housing","loyable-tenants","loyable-finance","loyable-maintenance","loyable-listings","loyable-documents","loyable-collaborators","loyable-services","loyable-assistance","loyable-profile"];
 await mkdir("loyable-marketplace-evidence/owner/modules",{recursive:true});
 const matrixTheme=page.getByRole("button",{name:"Light / dark",exact:true});
 let checkedShells=0,legacyShells=0;
 for(const theme of ["dark","light"]){
  if(await page.locator("html").getAttribute("data-theme")!==theme)await matrixTheme.click();
  await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
  for(const [code,label] of [["fr","Français"],["en","English"],["ff-CM","Fulfulde"],["ar","العربية"]]){
  await lang.getByRole("button",{name:label,exact:true}).click();
  for(const width of [360,390,768,820,1024,1280,1440,1920]){
   await page.setViewportSize({width,height:800});
   for(const r of matrixRoutes){const link=r==="loyable-profile"?page.locator(".vp-profile-popover a"):nav.locator('a[href="#'+r+'"]');if(r==="loyable-profile"){await page.locator(".vp-profile-trigger").click();}else if(!await link.isVisible())await nav.locator(".vp-mobile-more").click();await link.click();await page.locator('.ok-content[data-owner-route="'+r+'"]').waitFor();await page.waitForFunction(r=>document.querySelector(`a[href="#${r}"]`)?.getAttribute("aria-current")==="page",r);assert.equal(await link.getAttribute("aria-current"),"page");assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),code+" "+width+" "+r+" overflow");assert.ok(await page.locator("#vp-owner-title").isVisible());await page.waitForFunction(()=>window.scrollY<=1);await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished));});const spacing=await page.locator('.ok-content[data-owner-route="'+r+'"]').evaluate(el=>{const px=(e,p)=>parseFloat(getComputedStyle(e).getPropertyValue(p));const title=el.querySelector(".vp-owner-heading");const panel=el.querySelector("#ok-property-management>section");const visible=e=>e&&e.getClientRects().length>0;const bound=el.getBoundingClientRect();const result={outer:Math.min(px(el,"padding-inline-start"),px(el,"padding-inline-end")),heading:title?px(title,"margin-block-end"):0,width:bound.width,panel:null};if(visible(panel)){const b=panel.getBoundingClientRect(),h=panel.querySelector(":scope>h3"),button=panel.querySelector(":scope>button"),tabs=panel.querySelector(":scope>nav");result.panel={padding:Math.min(px(panel,"padding-inline-start"),px(panel,"padding-inline-end")),contained:b.left>=bound.left-1&&b.right<=bound.right+1,headingGap:h&&button?button.getBoundingClientRect().top-h.getBoundingClientRect().bottom:0,buttonHeight:button?.getBoundingClientRect().height??0,tabsGap:visible(tabs)?px(tabs,"margin-block-start"):null}}return result});assert.ok(spacing.outer>=14&&spacing.heading>=16,code+" "+width+" "+r+" shell breathing room "+JSON.stringify(spacing));if(spacing.panel){assert.ok(spacing.panel.padding>=16&&spacing.panel.contained&&spacing.panel.headingGap>=12&&spacing.panel.buttonHeight>=44,code+" "+width+" "+r+" property spacing "+JSON.stringify(spacing.panel));if(spacing.panel.tabsGap!==null)assert.ok(spacing.panel.tabsGap>=12,code+" "+width+" "+r+" property tab separation");}const intro=page.locator(".vp-b5-intro:visible");for(const node of await intro.all()){const positions=await node.evaluate(el=>({heading:el.querySelector("h3").getBoundingClientRect().bottom,description:el.querySelector("p").getBoundingClientRect().top}));assert.ok(positions.description>=positions.heading+4,code+" "+width+" "+r+" heading/description overlap");}assert.equal(await page.locator(".vp-task-nav:visible").count(),1,code+" "+width+" "+r+" task navigation missing");if(r==="loyable-overview"){const metric=await page.locator(".owner-rent-copy .vp-count-display").evaluate(el=>{const card=el.closest(".owner-rent-photo"),count=el.closest(".vp-owner-count"),rect=el.getBoundingClientRect(),rgb=s=>{const m=s.match(/[0-9.]+/g);if(!m||m.length<3)throw Error("unresolved metric color");return m.slice(0,3).map(Number)},L=s=>rgb(s).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);const fg=L(getComputedStyle(el).color),bg=L(getComputedStyle(card).backgroundColor);return {ratio:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05),text:el.textContent,expected:count.getAttribute("data-count-final"),value:count.getAttribute("data-count-value"),width:rect.width,height:rect.height}});assert.ok(metric.ratio>=4.5&&metric.width>0&&metric.height>0&&metric.text===metric.expected&&metric.value==="30000",theme+" "+code+" "+width+" KPI "+JSON.stringify(metric));}const indices=await page.locator(".vp-task-link:visible .vp-task-index").evaluateAll(nodes=>nodes.map(el=>{const range=document.createRange();range.selectNodeContents(el);const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);const style=getComputedStyle(el);return {text:el.textContent.trim(),lines:new Set(rects.map(r=>Math.round(r.top))).size,nowrap:style.whiteSpace==="nowrap",shrink:style.flexShrink}}));assert.ok(indices.length>0&&indices.every(x=>/^\d{2}$/.test(x.text)&&x.lines===1&&x.nowrap&&x.shrink==="0"),code+" "+width+" "+r+" shortcut index split "+JSON.stringify(indices));checkedShells++;if(theme==="light"&&[360,820,1280,1920].includes(width)){await page.screenshot({path:"loyable-marketplace-evidence/owner/modules/"+code+"-"+width+"-"+r+".png",animations:"disabled"});legacyShells++;}else if(theme==="dark"&&code==="fr"&&[360,820,1280,1920].includes(width)){await page.screenshot({path:"loyable-marketplace-evidence/owner/modules/dark-"+code+"-"+width+"-"+r+".png",animations:"disabled"});}}
  }
 }
 }
 assert.equal(checkedShells,704);assert.equal(legacyShells,176);
 console.log("LOYABLE_OWNER_SHORTCUT_INDEX_PASS: all 704 shells, visible shortcut digits remain on one line");
 console.log("LOYABLE_OWNER_704_ROUTE_SHELLS_PASS: 11 routes x 8 widths x 4 locales x 2 themes; mocked data");
 console.log("LOYABLE_OWNER_176_ROUTE_SHELLS_PASS: 11 routes x 4 locales x 4 viewports; mocked data, shell states only");
 console.log("LOYABLE_OWNER_BREATHING_ROOM_PASS: all 704 shells; property panel padding, heading gap, control height and containment where visible");
 // O06: add actual forward/reverse keyboard traversal on existing synthetic owner shell.
 // No business writes, no additional dependency; keep scope distinct from screen-reader/physical acceptance.
 await lang.getByRole("button",{name:"Français",exact:true}).click();
 let keyboardRoutes=0;
 for(const theme of ["dark","light"]){
  if(await page.locator("html").getAttribute("data-theme")!==theme)await matrixTheme.click();
  await page.waitForFunction(t=>document.documentElement.dataset.theme===t&&!document.documentElement.dataset.ownerThemeTransition,theme);
  for(const width of [360,1440]){
   await page.setViewportSize({width,height:800});
   for(const r of matrixRoutes){
    const link=r==="loyable-profile"?page.locator(".vp-profile-popover a"):nav.locator('a[href="#'+r+'"]');
    if(r==="loyable-profile"){await page.locator(".vp-profile-trigger").click();}else if(!await link.isVisible())await nav.locator(".vp-mobile-more").click();
    await link.click();await page.locator('.ok-content[data-owner-route="'+r+'"]').waitFor();
    // O05: original wordmark remains transparent and legible against the dark header.
    const brand=await page.locator(".owner-private-shell > .loyable-header .loyable-brand img").evaluate(el=>{const s=getComputedStyle(el);return {src:el.getAttribute("src"),ready:el.complete&&el.naturalWidth>0,background:s.backgroundColor,filter:s.filter}});
    assert.equal(brand.src,"/loyable-tenant-wordmark.png");assert.ok(brand.ready,"O05 wordmark decoded "+theme+" "+width+" "+r);
    assert.equal(brand.background,"rgba(0, 0, 0, 0)","O05 wordmark background "+theme+" "+width+" "+r);
    if(theme==="dark")assert.ok(brand.filter.includes("drop-shadow("),"O05 dark wordmark treatment "+width+" "+r);
    const buttons=page.locator(".vp-task-nav .vp-task-link:visible");
    assert.ok(await buttons.count()>=2,"O06 shortcut count "+r);
    const first=buttons.nth(0),second=buttons.nth(1);
    // Route navigation schedules focus on the heading in requestAnimationFrame.
    // Wait for that navigation handoff before beginning the keyboard traversal.
    if(r!=="loyable-profile")await page.waitForFunction(()=>document.activeElement?.id==="vp-owner-title",null,{timeout:5000});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await first.focus();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
    const initialFocus=await first.evaluate(el=>({matches:document.activeElement===el,active:document.activeElement?.id==="vp-owner-title"?"route-title":document.activeElement?.tagName,disabled:el.disabled}));
    assert.equal(initialFocus.matches,true,"O06 initial focus "+theme+" "+width+" "+r+" "+JSON.stringify(initialFocus));
    await page.keyboard.press("Tab");assert.equal(await second.evaluate(el=>document.activeElement===el),true,"O06 forward "+theme+" "+width+" "+r);
    await page.keyboard.press("Shift+Tab");assert.equal(await first.evaluate(el=>document.activeElement===el),true,"O06 reverse "+theme+" "+width+" "+r);
    const focus=await first.evaluate(el=>{const s=getComputedStyle(el),b=el.getBoundingClientRect();return {visible:el.matches(":focus-visible"),outline:s.outlineStyle!=="none"&&parseFloat(s.outlineWidth)>0,width:b.width,height:b.height}});
    assert.ok(focus.visible&&focus.outline&&focus.width>0&&focus.height>=44,"O06 keyboard focus indication "+theme+" "+width+" "+r+" "+JSON.stringify(focus));keyboardRoutes++;
   }
  }
 }
 assert.equal(keyboardRoutes,44);console.log("LOYABLE_O05_WORDMARK_TREATMENT_PASS 44/44: asset decoded, transparent background, dark filter; visual review separate");console.log("LOYABLE_O06_SHORTCUT_KEYBOARD_PASS 44/44: Tab, Shift+Tab, focus-visible outline, 11 routes x 2 widths x 2 themes; synthetic owner");
 // FAQ and support use one contextual panel without navigating away.
 let supportEntryChecks=0;
 for(const width of [360,1440]){await page.setViewportSize({width,height:800});
  for(const theme of ["light","dark"]){
   if(await page.locator("html").getAttribute("data-theme")!==theme)await matrixTheme.click();
   await page.waitForFunction(t=>document.documentElement.dataset.theme===t&&!document.documentElement.dataset.ownerThemeTransition,theme);
   const originalRoute=await page.locator(".ok-content").getAttribute("data-owner-route"),originalHash=await page.evaluate(()=>location.hash);
   const profileTrigger=page.locator(".vp-profile-trigger"),supportWidget=page.locator(".vp-owner-support-widget"),supportLauncher=supportWidget.locator(".market-faq-support-launch");
   if(width===360){
    const more=nav.locator(".vp-mobile-more");
    const separated=()=>{const dock=document.querySelector(".ok-nav"),launch=document.querySelector(".vp-owner-support-widget .market-faq-support-launch"),button=document.querySelector(".ok-nav .vp-mobile-more");if(!dock||!launch||!button)return false;const d=dock.getBoundingClientRect(),a=launch.getBoundingClientRect(),b=button.getBoundingClientRect(),hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return a.bottom<=d.top-1&&!!hit&&button.contains(hit)};
    await page.waitForFunction(separated);assert.equal(await more.getAttribute("aria-expanded"),"false");
    await more.click();assert.equal(await more.getAttribute("aria-expanded"),"true");await page.waitForFunction(separated);
    await more.click();assert.equal(await more.getAttribute("aria-expanded"),"false");await page.waitForFunction(separated);
   }
   await profileTrigger.click();await page.locator("[data-owner-faq-entry]").click();
   const supportPanel=supportWidget.getByRole("dialog",{name:"Assistance LOYABLE",exact:true});await supportPanel.waitFor();
   await supportPanel.getByRole("heading",{name:"FAQ",exact:true}).waitFor();
   const query=supportPanel.locator("input").first();await query.fill("zzzz-no-faq-match");assert.equal(await supportPanel.locator("details").count(),0);await query.fill("");assert.ok(await supportPanel.locator("details").count()>0);
   await supportPanel.locator("select").first().selectOption("1");assert.equal(await supportPanel.locator("details").count(),2);
   assert.equal(await page.evaluate(()=>location.hash),originalHash);assert.equal(await page.locator(".ok-content").getAttribute("data-owner-route"),originalRoute);
   await page.keyboard.press("Escape");await supportPanel.waitFor({state:"hidden"});assert.ok(await profileTrigger.evaluate(el=>document.activeElement===el));
   await supportLauncher.click();await supportPanel.waitFor();await supportPanel.getByRole("heading",{name:"FAQ",exact:true}).waitFor();
   await supportPanel.getByRole("button",{name:"Démarrer une conversation",exact:true}).click();assert.equal(await supportPanel.getByRole("button",{name:"Démarrer une conversation",exact:true}).getAttribute("aria-pressed"),"true");
   await supportPanel.getByLabel("Sujet",{exact:true}).waitFor();await supportPanel.getByLabel("Votre message",{exact:true}).waitFor();assert.ok(await supportPanel.getByRole("button",{name:"Envoyer",exact:true}).isDisabled());
   await supportPanel.getByRole("button",{name:"Consulter la FAQ",exact:true}).click();await supportPanel.getByRole("heading",{name:"FAQ",exact:true}).waitFor();
   const panelBounds=await supportPanel.boundingBox();assert.ok(panelBounds&&panelBounds.x>=0&&panelBounds.x+panelBounds.width<=width+1&&panelBounds.y>=0,"support panel fits viewport");
   await supportPanel.getByRole("button",{name:"Fermer",exact:true}).click();await supportPanel.waitFor({state:"hidden"});assert.ok(await supportLauncher.evaluate(el=>document.activeElement===el));supportEntryChecks++;
  }
 }
 assert.equal(supportEntryChecks,4);console.log("LOYABLE_OWNER_CONTEXTUAL_SUPPORT_PASS 4/4: profile and widget FAQ, topic/search, chat selection, route retained, focus restored, mobile/desktop light/dark; no support write");
 // Restore the post-matrix state expected by the preexisting tests.
 await lang.getByRole("button",{name:"العربية",exact:true}).click();

 // Bulk module contract: every direct route panel stays within its own content column;
 // verify the route's actual visible sections, not the absence of hidden overflow.
 for(const width of [360,820,1280,1920]){
  await page.setViewportSize({width,height:800});
  for(const r of ["loyable-tenants","loyable-documents","loyable-collaborators","loyable-services","loyable-assistance","loyable-profile"]){
   const link=r==="loyable-profile"?page.locator(".vp-profile-popover a"):nav.locator('a[href="#'+r+'"]');if(r==="loyable-profile"){await page.locator(".vp-profile-trigger").click();}else if(!await link.isVisible())await nav.locator(".vp-mobile-more").click();await link.click();const content=page.locator('.ok-content[data-owner-route="'+r+'"]');await content.waitFor();const zone=content.locator('#'+r);await zone.waitFor();
   const layout=await zone.evaluate(el=>{const b=el.getBoundingClientRect();return {display:getComputedStyle(el).display,panels:[...el.children].filter(c=>c.getClientRects().length>0).map(c=>{const d=c.getBoundingClientRect();return d.left>=b.left-1&&d.right<=b.right+1}),overflow:el.scrollWidth>el.clientWidth+1}});
   assert.equal(layout.display,"grid",r);assert.ok(layout.panels.length>0,r);assert.ok(layout.panels.every(Boolean),r+" panel bounds");assert.equal(layout.overflow,false,r+" local overflow");
  }
 }
 console.log("LOYABLE_BULK_MODULE_LAYOUT_PASS: six secondary routes, four widths, local panel containment");
 await page.emulateMedia({reducedMotion:"no-preference"});
 // Check actual resolved palette in both themes, with no simulated change to CSS tokens.
 const themeToggle=page.getByRole("button",{name:"Light / dark",exact:true});
 const themeBefore=await page.locator("html").getAttribute("data-theme"),themeAfter=themeBefore==="dark"?"light":"dark",urlBeforeTheme=page.url(),scrollBeforeTheme=await page.evaluate(()=>scrollY);
 await themeToggle.locator(".vp-lamp").waitFor();await themeToggle.click();await page.locator(".vp-light-veil").waitFor();assert.equal(await page.locator("html").getAttribute("data-owner-theme-transition"),"active");
 await page.waitForFunction(t=>document.documentElement.dataset.theme===t,themeAfter);await page.locator(".vp-light-veil").waitFor({state:"detached"});assert.equal(await page.locator("html").getAttribute("data-owner-theme-transition"),null);
 assert.equal(page.url(),urlBeforeTheme);assert.equal(await page.evaluate(()=>scrollY),scrollBeforeTheme);assert.equal(await page.locator(".vp-ambient-bubbles").evaluate(e=>getComputedStyle(e).pointerEvents),"none");
 await page.emulateMedia({reducedMotion:"reduce"});await themeToggle.click();await page.waitForFunction(t=>document.documentElement.dataset.theme===t,themeBefore);assert.equal(await page.locator(".vp-light-veil").count(),0);assert.equal(await page.locator(".vp-ambient-bubbles").isVisible(),false);await page.emulateMedia({reducedMotion:"no-preference"});
 console.log("LOYABLE_OWNER_THEME_LAMP_PASS: lamp, dimming veil, exact theme, same route/scroll and reduced motion");
 for(const theme of ["light","dark"]){
  if(await page.locator("html").getAttribute("data-theme")!==theme)await themeToggle.click();
  await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
  await page.waitForFunction(()=>!document.documentElement.hasAttribute("data-owner-theme-transition"));
  const ratios=await page.locator(".owner-private-shell").evaluate(el=>{
   const style=getComputedStyle(el),rgb=name=>{const node=document.createElement("span");node.style.color=style.getPropertyValue(name).trim();el.append(node);const val=getComputedStyle(node).color;node.remove();const numbers=val.match(/[\d.]+/g);if(!numbers||numbers.length<3)throw Error(name+" unresolved");return numbers.slice(0,3).map(Number)};
   const L=name=>rgb(name).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
   return [["--owner-ink","--owner-surface"],["--owner-ink","--owner-canvas"],["--owner-muted","--owner-surface"],["--owner-muted","--owner-canvas"],["--owner-primary-ink","--owner-primary"]].map(([fg,bg])=>{const a=L(fg),b=L(bg);return {fg,bg,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});
  });
  for(const pair of ratios)assert.ok(pair.ratio>=4.5,theme+" "+pair.fg+"/"+pair.bg+" contrast "+pair.ratio);
 }
 await themeToggle.click();await page.waitForFunction(()=>document.documentElement.dataset.theme==="light");await page.waitForFunction(()=>!document.documentElement.hasAttribute("data-owner-theme-transition"));
 console.log("LOYABLE_OWNER_THEME_PALETTE_PASS: five resolved text/background pairs in light and dark at WCAG AA 4.5:1; not full accessibility certification");


 await lang.getByRole("button",{name:"Français",exact:true}).click();
 await page.setViewportSize({width:1440,height:900});await openNav("Tableau de bord");
 const pilot=page.locator(".vp-pilot-grid"),analysis=pilot.locator(".vp-pilot-analysis"),decision=pilot.locator(".vp-pilot-decisions");
 await decision.getByRole("region",{name:"Centre de décisions"}).waitFor();
 for(const width of [360,820,1440,1920]){
  await page.setViewportSize({width,height:900});const a=await analysis.boundingBox(),d=await decision.boundingBox();assert.ok(a&&d);
  if(width>=1200){assert.ok(d.x>=a.x+a.width-2,"decision rail beside analytics");assert.ok(Math.abs(a.y-d.y)<3);}
  else assert.ok(a.y+a.height<=d.y+2,"narrow stack in reading order");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:"loyable-marketplace-evidence/owner/pilot-"+width+".png",animations:"disabled"});
 }
 await page.setViewportSize({width:390,height:844});const jump=page.getByRole("button",{name:"Accéder au centre de décisions"});await jump.click();assert.equal(await page.evaluate(()=>document.activeElement?.id),"vp-pilot-decisions");await openNav("Patrimoine");await page.waitForFunction(()=>window.scrollY<=1);await openNav("Tableau de bord");await page.waitForFunction(()=>window.scrollY<=1);await page.emulateMedia({reducedMotion:"reduce"});
 assert.ok(await decision.locator("button").first().evaluate(e=>parseFloat(getComputedStyle(e).transitionDuration)<=.001));
 await page.emulateMedia({reducedMotion:"no-preference"});
 console.log("LOYABLE_OWNER_REFERENCE_LAYOUT_PASS: adaptive decision rail, reading order, no overflow, reduced motion; visual review still required");
 await lang.getByRole("button",{name:"Français",exact:true}).click();
 const stateCentre=page.getByRole("region",{name:"Centre de décisions"}),reloadPortfolio=page.locator(".vp-overview-filters button");let releasePortfolio;portfolioFailureGate=new Promise(resolve=>{releasePortfolio=resolve});
 try{await reloadPortfolio.click();await stateCentre.getByRole("status").filter({hasText:"Chargement des recommandations…"}).waitFor();assert.equal(await stateCentre.getAttribute("aria-busy"),"true");assert.equal(await stateCentre.getByRole("button",{name:"Examiner",exact:true}).count(),0);}finally{releasePortfolio()}
 await stateCentre.getByRole("alert").filter({hasText:"Données indisponibles"}).waitFor();await page.waitForFunction(()=>document.querySelector(".vp-decision-centre")?.getAttribute("aria-busy")==="false");assert.equal(await stateCentre.getByRole("button",{name:"Examiner",exact:true}).count(),0);await reloadPortfolio.click();await stateCentre.getByRole("button",{name:"Examiner",exact:true}).first().waitFor();assert.equal(await stateCentre.getAttribute("aria-busy"),"false");assert.equal(await stateCentre.getByRole("alert").count(),0);console.log("LOYABLE_DECISION_LOADING_ERROR_RECOVERY_PASS: pending, HTTP 503, explicit retry, no stale actionable recommendations");
 await openNav("Finances",false);
 const loginCount=observed.filter(x=>x==="login").length;
 refreshMode="active";await page.reload();
 await nav.getByRole("link",{name:"Finances",exact:false}).waitFor();
 assert.equal(await nav.getByRole("link",{name:"Finances",exact:false}).getAttribute("aria-current"),"page");
 assert.equal(observed.filter(x=>x==="login").length,loginCount);
 refreshMode="unavailable";await page.reload();
 await page.getByRole("status").filter({hasText:"momentanément indisponible"}).waitFor();
 refreshMode="active";await page.getByRole("button",{name:"Réessayer",exact:true}).click();
 await nav.getByRole("link",{name:"Finances",exact:false}).waitFor();
 assert.equal(await nav.getByRole("link",{name:"Finances",exact:false}).getAttribute("aria-current"),"page");
 const logout=page.locator(".loyable-header").getByRole("button",{name:"Se déconnecter",exact:true,includeHidden:true});const profileTrigger=page.locator(".vp-profile-trigger");
 assert.equal(await page.getByRole("button",{name:"Se déconnecter",exact:true,includeHidden:true}).count(),1);assert.equal(await nav.locator('a[href="#loyable-profile"]').count(),0);await profileTrigger.click();await logout.waitFor();await page.keyboard.press("Escape");assert.equal(await profileTrigger.getAttribute("aria-expanded"),"false");
 for(const width of [360,1280]){
  await page.setViewportSize({width,height:600});
  assert.ok(await profileTrigger.isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.equal(await page.locator(".loyable-header").evaluate(e=>getComputedStyle(e).position),"sticky");
  assert.equal(await page.locator(".loyable-header").evaluate(e=>getComputedStyle(e).backgroundImage),"none");
  assert.equal(await nav.evaluate(e=>getComputedStyle(e).position),"fixed");
  const before=await nav.boundingBox();
  assert.ok(before&&before.y>=0&&before.y+before.height<=600);
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  const after=await nav.boundingBox();
  assert.ok(after&&Math.abs(after.y-before.y)<2&&Math.abs(after.x-before.x)<2);
  await page.evaluate(()=>window.scrollTo(0,0));

  const delta=await page.evaluate(()=>{window.scrollTo(0,250);return window.scrollY});
  if(delta>80){const box=await profileTrigger.boundingBox();assert.ok(box&&box.y>=0&&box.y+box.height<=105)}
 }
 await page.setViewportSize({width:1280,height:800});
 refreshMode="expired";
 await profileTrigger.click();await logout.click();
 await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();
 assert.ok(await page.evaluate(()=>!Object.keys(localStorage).some(k=>/token|password|refresh/i.test(k))));
 await page.setViewportSize({width:1280,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(observed.filter(x=>x==="login").length,loginCount);assert.equal(observed.filter(x=>x==="logout").length,1);await page.reload();await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();console.log("LOYABLE_REFRESH_UI_PASS: same dashboard route after reload, temporary error retry, explicit logout");
 // Canonical UI identity is also covered by the compiled asset inventory in CI.
 console.log("LOYABLE_CHROMIUM_AUTH_UI_PASS: responsive FR EN FF, recovery, failed login, password visibility, forced password change, direct owner access, Kanban navigation, marketplace palette, logout; mocked gateway only");

 // Fresh owner: first site, first unit and tenant account, using synthetic data only.
 const fresh=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:"block"});
 const first=await fresh.newPage();const newSites=[],newUnits=[];let created=false;const quoteRequests=[];
 await first.route("**/session/*",async route=>{
  const body=route.request().postDataJSON(),action=body.action;
  if(action==="refresh")return route.fulfill({json:{...session,require_password_change:false}});
  if(action==="landlord_qr_status")return route.fulfill({json:{code:null,funding_mode:"unconfirmed",sticker_name:null}});
  if(action==="property_workspace"){
   if(body.operation==="owner_profile_get"){assert.deepEqual(body.input,{});return route.fulfill({json:{ok:true,data:{photo:null}}})}
   if(body.operation==="list")return route.fulfill({json:{ok:true,data:{sites:newSites,units:newUnits,unit_photos:[],unit_profiles:[],memberships:[],leases:[],dues:[],payments:[],charges:[],deposits:[],architecture:{multi_owner:false}}}});
   if(body.operation==="architecture_site_create"){assert.equal(body.input.name,"Site test");assert.ok(body.input.event_id);newSites.push({id:"first-site",name:"Site test"});return route.fulfill({json:{ok:true,data:{id:"first-site"}}})}
   if(body.operation==="create_unit"){assert.equal(body.input.site_id,"first-site");assert.equal(body.input.label,"Logement test");assert.ok(body.input.event_id);newUnits.push({id:"first-unit",site_id:"first-site",label:"Logement test"});return route.fulfill({json:{ok:true,data:{id:"first-unit"}}})}
  }
  if(action==="billing_status")return route.fulfill({json:newUnits.length?{configured:true,active:false,setup_open:true,rooms:newUnits.length,paid_rooms:0,monthly_amount:newUnits.length*1000,annual_amount:null,valid_until:null,cadence:"monthly",suspended:false,history:[],referrals:{qualified:0,progress:0,members:[],rewards:[]},reminders:[]}:{configured:false,active:false,setup_open:true}});
  if(action==="billing_create_intent"){assert.equal(body.cadence,"monthly");assert.ok(["mtn_momo","orange_money"].includes(body.channel));assert.ok(body.request_id);quoteRequests.push({id:body.request_id,channel:body.channel});return route.fulfill({json:{intent:{amount:1000,status:"pending",id:"fixture-intent-"+body.channel}}})}
  if(action==="tenant_create"){assert.equal(body.site_id,"first-site");assert.equal(body.display_name,"Locataire test");created=true;return route.fulfill({json:{login_id:"LY-FIXTURE",temporary_password:"synthetic-fixture-only",require_password_change:true}})}
  return route.fulfill({status:503,json:{}});
 });
 await first.goto("http://127.0.0.1:4173/#loyable-subscription");
 await first.getByText("Préparer votre premier abonnement",{exact:true}).waitFor();
 await first.getByRole("button",{name:"Configurer mon patrimoine",exact:true}).click();
 const property=first.getByRole("region",{name:"Gestion immobilière",exact:true});
 await property.getByLabel("Nom du site",{exact:true}).fill("Site test");
 await property.getByRole("button",{name:"Créer le site",exact:true}).click();
 await property.getByText("Site enregistré",{exact:true}).waitFor();
 assert.equal(await property.getByLabel("Site du logement",{exact:true}).inputValue(),"first-site");
 await property.getByLabel("Nom du logement",{exact:true}).fill("Logement test");
 await property.getByRole("button",{name:"Ajouter le logement",exact:true}).click();
 await property.getByText("Logement enregistré",{exact:true}).waitFor();
 await first.getByRole("button",{name:"Mon abonnement",exact:true}).click();
 await first.getByRole("button",{name:"Souscrire",exact:true}).click();
 await first.getByText(/1\s*000\s*FCFA.*En attente de confirmation/).waitFor();
 const quote=first.locator("#vp-payment-summary");await quote.getByLabel("Référence du paiement").fill("TEST123456");await quote.getByLabel("Numéro du payeur").fill("600000000");await quote.getByLabel("Date et heure du paiement (Douala)").fill("2026-12-01T10:30");assert.equal(await quote.getByRole("button",{name:"Déclarer le paiement",exact:true}).isEnabled(),true);await first.getByLabel("Mobile Money",{exact:true}).selectOption("orange_money");await quote.waitFor({state:"hidden"});await first.getByRole("button",{name:"Souscrire",exact:true}).click();await quote.waitFor();assert.equal(await quote.getByLabel("Référence du paiement").inputValue(),"");assert.equal(await quote.getByLabel("Numéro du payeur").inputValue(),"");assert.equal(await quote.getByLabel("Date et heure du paiement (Douala)").inputValue(),"");assert.equal(await quote.getByRole("button",{name:"Déclarer le paiement",exact:true}).isEnabled(),false);assert.equal(quoteRequests.length,2);assert.notEqual(quoteRequests[0].id,quoteRequests[1].id);assert.equal(quoteRequests[1].channel,"orange_money");await first.locator(`.market-languages button[lang="ar"]`).click();await quote.getByLabel("مرجع الدفع",{exact:true}).waitFor();await first.locator(`.market-languages button[lang="fr"]`).click();console.log("LOYABLE_BILLING_QUOTE_ISOLATION_PASS: new channel clears declaration, new request ID, Arabic labels, no money transfer");
 await first.locator(".ok-nav").getByRole("link",{name:"Locataires",exact:true}).click();
 const accounts=first.getByRole("region",{name:"Accès locataires",exact:true});
 await accounts.getByLabel("Nom du locataire",{exact:true}).fill("Locataire test");
 assert.equal(await accounts.getByLabel("Site autorisé",{exact:true}).inputValue(),"first-site");
 await accounts.getByRole("button",{name:"Créer un compte personnel",exact:true}).click();
 await accounts.getByText("Identifiant et mot de passe temporaire",{exact:true}).waitFor();
 assert.ok(created);await fresh.close();
 console.log("LOYABLE_FIRST_PROPERTY_PASS: first site, first unit, live tenant site selection; synthetic API only");

 // Separate context: real service worker, no identity or mocked session.
 const pwa=await browser.newContext({serviceWorkers:"allow"});
 const offline=await pwa.newPage();
 await offline.goto("http://127.0.0.1:4173/");
 await offline.evaluate(async()=>{await navigator.serviceWorker.ready});
 await offline.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
 const manifest=await (await pwa.request.get("http://127.0.0.1:4173/manifest.webmanifest")).json();
 assert.equal(manifest.display,"standalone");assert.equal(manifest.scope,"/");
 for(const size of [192,512]){const icon=manifest.icons.find(i=>i.sizes===size+"x"+size);assert.ok(icon);const r=await pwa.request.get("http://127.0.0.1:4173"+icon.src);assert.equal(r.status(),200);assert.match(await r.text(),new RegExp('width="'+size+'"'))}
 const cached=await offline.evaluate(async()=>{const names=(await caches.keys()).filter(k=>k.startsWith("loyable-shell-"));return (await Promise.all(names.map(async n=>(await (await caches.open(n)).keys()).map(r=>new URL(r.url).pathname)))).flat()});
 assert.ok(cached.includes("/")&&cached.includes("/manifest.webmanifest")&&cached.some(p=>p.startsWith("/assets/")&&p.endsWith(".js")));assert.ok(!cached.some(p=>p.startsWith("/session/")||p.startsWith("/api/")));
 await pwa.setOffline(true);await offline.reload();await offline.getByRole("status").filter({hasText:"momentanément indisponible"}).waitFor();await offline.getByRole("button",{name:"Réessayer",exact:true}).waitFor();
 await pwa.close();
 console.log("LOYABLE_PWA_SHELL_PASS: manifest, branded icons, actual service worker, offline shell and no session cache");
}finally{await browser.close()}
