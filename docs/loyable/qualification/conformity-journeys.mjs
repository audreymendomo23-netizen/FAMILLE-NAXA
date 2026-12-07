import assert from "node:assert/strict";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {chromium} from "playwright";
const origin="http://127.0.0.1:4174",out=process.env.LOYABLE_CONFORMITY_OUT??"loyable-conformity",code="12345678-1234-1234-1234-123456789abc",link="https://loyable.naxa.cm/locataire?b="+code;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true}),results=[];
const session=role=>({app_code:"loyable",device_id:"audit-device",expires_in:3600,require_password_change:false,account:{member_id:"audit-"+role,organization_id:"audit-org-"+role,role_code:role,display_name:"Bailleur synthétique",default_locale:"fr",discovery_completed:true,tour_completed:true,active_site_ids:[],accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]}});
async function fixture(role,width=390,qrCode=code){
 const cx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true,serviceWorkers:"block",reducedMotion:"reduce"}),calls=[];
 const page=await cx.newPage();page.setDefaultTimeout(12000);let currentRole=role;const paymentDeclarations=[],paymentCalls=[];const dueId="76543210-1234-1234-1234-123456789abc";
 await cx.route("**/*",async r=>{const req=r.request(),u=new URL(req.url());if(u.origin!==origin)return r.abort();if(!u.pathname.startsWith("/session/"))return r.continue();
 const action=u.pathname.split("/").pop();calls.push(action);const body=req.postDataJSON()??{};
 const ok=json=>r.fulfill({json});
 if(action==="refresh")return currentRole==="public"?r.fulfill({status:401,json:{}}):ok(session(currentRole));
 if(action==="logout"){currentRole="public";return ok({signed_out:true})}
 if(action==="login"){currentRole=body.identifier==="LY-TENANT01"?"tenant":"owner";return ok(session(currentRole))}
 if(action==="landlord_qr_status"||action==="operator_sticker_status")return ok({code:qrCode,funding_mode:"naxa",sticker_name:null});
 if(action==="operator_mfa_setup")return ok({enrollment_required:false,factors:[{id:"audit-factor"}]});
 if(action==="operator_mfa_verify")return ok(session("support"));
 if(action==="tenant_memberships"||action==="tenant_list")return ok({memberships:[]});
 if(action==="billing_status")return ok({active:true,free_active:false,setup_open:false,rooms:0});
 if(action==="property_workspace"){if(body.operation==="bulk_list"&&currentRole==="tenant")return ok({ok:true,data:{leases:[{id:"audit-lease",unit:"Logement fixture",starts_on:"2026-01-01",ends_on:"2027-01-01"}],dues:[{id:dueId,lease_id:"audit-lease",due_on:"2026-12-15",balance:50000}],declarations:paymentDeclarations,contracts:[],batches:[],advances:[],lease_requests:[],renewal_reminders:[],lease_notices:[],mail_notifications:[],reminders:[],expenses:[],expense_proofs:[],rebills:[],journal_shares:[]}});if(body.operation==="declare_rent"&&currentRole==="tenant"){paymentCalls.push(body.input);paymentDeclarations.push({id:"audit-declaration",...body.input,state:"pending",proof_id:null});return ok({ok:true,data:{saved:true}})}if(body.operation==="list")return ok({ok:true,data:{sites:[],units:[],leases:[],dues:[],payments:[],expenses:[]}});return ok({ok:true,data:{rows:[],photo:null}})}
 return r.fulfill({status:503,json:{message:"Synthetic fixture: operation not provisioned"}});
 });return {cx,page,calls,paymentCalls,dueId};
}
async function task(id,fn){try{await fn();results.push({id,status:"PASS"});console.log("LOYABLE_CONFORMITY_PASS",id)}catch(e){results.push({id,status:"FAIL",error:String(e.message).slice(0,800)});console.error("LOYABLE_CONFORMITY_FAIL",id,String(e.message).slice(0,800))}}
async function downloaded(page,control,id,format,expected){
 const pending=page.waitForEvent("download",{timeout:20000});await control.click();const d=await pending;assert.equal(await d.failure(),null);assert.ok(d.suggestedFilename().endsWith("."+format));const dest=out+"/"+id+"."+format;await d.saveAs(dest);const bytes=await readFile(dest);assert.ok(bytes.length>100);
 if(format==="pdf"){assert.equal(bytes.subarray(0,5).toString(),"%PDF-");execFileSync("pdftoppm",["-r","150","-png","-singlefile",dest,out+"/"+id+"-render"]);assert.equal(execFileSync("zbarimg",["--quiet","--raw",out+"/"+id+"-render.png"],{encoding:"utf8"}).trim(),expected)}
 else{assert.equal(bytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a");assert.equal(execFileSync("zbarimg",["--quiet","--raw",dest],{encoding:"utf8"}).trim(),expected)}
}
try{
 await task("PUBLIC_TENANT_ENTRY",async()=>{const {cx,page}=await fixture("public");try{await page.goto(origin+"/locataire");await page.locator(".tenant-login-screen form").waitFor();assert.ok(await page.locator(".tenant-login-screen input[autocomplete=username]").isVisible());assert.ok(await page.locator(".tenant-login-screen button[type=submit]").isVisible())}finally{await cx.close()}});
 for(const width of [390,1440])await task("TENANT_ENTRY_WITH_OWNER_SESSION_"+width,async()=>{const {cx,page,calls}=await fixture("owner",width);try{
  await page.goto(origin+"/locataire?b="+code);const guard=page.locator("[data-tenant-account-switch]");await guard.waitFor();
  assert.equal(await page.locator(".owner-private-shell,.ok-nav,.tenant-workspace").count(),0);assert.deepEqual(calls,["refresh"]);assert.equal(new URL(page.url()).searchParams.get("b"),code);
  await page.reload();await guard.waitFor();assert.equal(await page.locator(".ok-nav").count(),0);assert.equal(calls.filter(x=>x==="logout").length,0);
  await guard.getByRole("button",{name:"Se déconnecter et accéder à l’espace locataire",exact:true}).click();await page.locator(".tenant-login-screen form").waitFor();
  assert.equal(calls.filter(x=>x==="logout").length,1);assert.equal(new URL(page.url()).searchParams.get("b"),code);
  await page.locator('input[autocomplete=username]').fill("LY-TENANT01");await page.locator('input[autocomplete=current-password]').fill("fixture-only");await page.locator(".tenant-login-screen button[type=submit]").click();await page.locator(".tenant-workspace").waitFor();assert.equal(await page.locator(".ok-nav").count(),0);
 }finally{await cx.close()}});
 await task("TENANT_ENTRY_WITH_SUPPORT_SESSION",async()=>{const {cx,page,calls}=await fixture("support");try{await page.goto(origin+"/locataire");await page.locator("[data-tenant-account-switch]").waitFor();assert.equal(await page.locator(".owner-private-shell,.tenant-workspace,.workspace-layout").count(),0);assert.deepEqual(calls,["refresh"])}finally{await cx.close()}});
 await task("TENANT_ENTRY_WRONG_ROLE_LOGIN",async()=>{const {cx,page,calls}=await fixture("public");try{await page.goto(origin+"/locataire");await page.locator(".tenant-login-screen form").waitFor();await page.locator('input[autocomplete=username]').fill("LY-OWNER01");await page.locator('input[autocomplete=current-password]').fill("fixture-only");await page.locator(".tenant-login-screen button[type=submit]").click();await page.locator("[data-tenant-account-switch]").waitFor();assert.equal(await page.locator(".ok-nav,.tenant-workspace").count(),0);assert.deepEqual(calls,["refresh","login"])}finally{await cx.close()}});
 for(const width of [390,1440])await task("OWNER_QR_DOWNLOAD_"+width,async()=>{const {cx,page,calls}=await fixture("owner",width);try{
  await page.goto(origin+"/");await page.locator(".vp-profile-trigger").click();await page.getByRole("button",{name:"Mes QR et stickers",exact:true}).click();const section=page.locator("#vp-landlord-qr");await section.waitFor();assert.equal(await page.locator(".ok-content").getAttribute("data-owner-route"),"loyable-tenants");
  await downloaded(page,section.getByRole("link",{name:"Télécharger le sticker (PNG)",exact:true}),"owner-"+width,"png",link);
  await downloaded(page,section.getByRole("link",{name:"Télécharger le sticker (PDF)",exact:true}),"owner-"+width,"pdf",link);
  await downloaded(page,page.getByRole("link",{name:"Télécharger le QR universel (PNG)",exact:true}),"universal-"+width,"png","https://loyable.naxa.cm/locataire");
  assert.ok(calls.filter(a=>a==="landlord_qr_status").length>=3);assert.equal(calls.filter(a=>/landlord_qr_(generate|rotate|revoke)/.test(a)).length,0);
 }finally{await cx.close()}});
 await task("OWNER_QR_ABSENT_EXPLAINED",async()=>{const {cx,page}=await fixture("owner",390,null);try{await page.goto(origin+"/");await page.locator(".vp-profile-trigger").click();await page.locator("[data-owner-qr-entry]").click();const section=page.locator("#vp-landlord-qr");await section.getByRole("button",{name:"Générer mon QR bailleur",exact:true}).waitFor();assert.equal(await section.locator("a[download]").count(),0)}finally{await cx.close()}});
 await task("OWNER_FAQ_DISCOVERY",async()=>{const {cx,page}=await fixture("owner");try{await page.goto(origin+"/");await page.locator(".vp-profile-trigger").click();await page.locator("[data-owner-faq-entry]").click();const panel=page.locator("#vp-owner-support-panel");await panel.getByRole("heading",{name:"FAQ",exact:true}).waitFor();await page.keyboard.press("Escape");await panel.waitFor({state:"hidden"});await page.locator(".vp-owner-support-widget .market-faq-support-launch").click();await panel.getByRole("button",{name:"Démarrer une conversation",exact:true}).waitFor()}finally{await cx.close()}});
 await task("TENANT_ROUTES",async()=>{const {cx,page}=await fixture("tenant");try{await page.goto(origin+"/locataire");await page.locator(".tenant-workspace").waitFor();for(const id of ["loyable-overview","tenant-housing","loyable-management","loyable-documents","tenant-requests","tenant-help"]){const control=page.locator('.tenant-sidebar nav a[href="#'+id+'"]');await control.click();await page.locator("#"+id).waitFor();assert.equal(await page.evaluate(()=>location.hash),"#"+id)}assert.equal(await page.locator("[data-owner-qr-entry]").count(),0);assert.equal(await page.getByRole("button",{name:"Télécharger le sticker (PNG)",exact:true}).count(),0)}finally{await cx.close()}});
 for(const width of [390,1440])await task("TENANT_PAYMENT_DISCOVERY_"+width,async()=>{const {cx,page,paymentCalls,dueId}=await fixture("tenant",width);try{
  await page.goto(origin+"/locataire");await page.locator(".tenant-dashboard-heading").waitFor();assert.ok(await page.locator(".tenant-dashboard-heading .tenant-payment-cta").isVisible());await page.locator(".tenant-dashboard-heading .tenant-payment-cta").click();
  const panel=page.getByRole("region",{name:"Gestion locative avancée",exact:true});const submit=panel.getByRole("button",{name:"Déclarer le loyer",exact:true});await submit.waitFor();assert.ok(await submit.isDisabled());
  await panel.getByLabel("Échéance",{exact:true}).selectOption(dueId);await panel.getByLabel("Montant FCFA",{exact:true}).fill("50001");await panel.getByLabel("Canal",{exact:true}).selectOption("mtn_momo");await panel.getByLabel("Référence",{exact:true}).fill("SYNTHETIC-TEST");assert.ok(await submit.isDisabled());await panel.getByLabel("Montant FCFA",{exact:true}).fill("10000");await submit.click();await panel.getByText("Paiement déclaré — en attente de validation du bailleur.",{exact:true}).waitFor();assert.equal(paymentCalls.length,1);assert.equal(paymentCalls[0].due_id,dueId);assert.equal(paymentCalls[0].amount,10000);assert.equal(paymentCalls[0].channel,"mtn_momo");assert.ok(paymentCalls[0].event_id);await panel.getByText(/SYNTHETIC-TEST.*En attente/).waitFor();assert.equal(await panel.getByRole("button",{name:"Confirmer la déclaration",exact:true}).count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:out+"/tenant-payment-"+width+".png",animations:"disabled"});
 }finally{await cx.close()}});
 await task("ADMIN_QR_DOWNLOAD",async()=>{const {cx,page,calls}=await fixture("support",1440);try{
  await page.goto(origin+"/");const admin=page.getByRole("region",{name:"Administration des bailleurs",exact:true});await admin.waitFor();assert.equal(await admin.getByRole("button",{name:"Télécharger le sticker (PNG)",exact:true}).count(),0);
  await admin.getByRole("button",{name:"Configurer ou vérifier",exact:true}).click();await admin.getByLabel("Code de sécurité",{exact:true}).fill("123456");await admin.getByRole("button",{name:"Vérifier",exact:true}).click();
  const panel=admin.getByRole("region",{name:"QR et sticker du bailleur",exact:true});await panel.getByLabel("Identifiant du bailleur",{exact:true}).fill("LY-AUDIT01");
  await downloaded(page,panel.getByRole("button",{name:"Télécharger le sticker (PNG)",exact:true}),"admin","png",link);
  await downloaded(page,panel.getByRole("button",{name:"Télécharger le sticker (PDF)",exact:true}),"admin","pdf",link);
  assert.equal(calls.filter(a=>a==="operator_sticker_status").length,4);
 }finally{await cx.close()}});
}finally{await browser.close();await writeFile(out+"/journeys.json",JSON.stringify({revision:process.env.GITHUB_SHA??"local",scope:"synthetic gateway; real browser, user clicks, actual downloaded files; no real role, subscription, backend or hosted proof",results},null,2))}
assert.equal(results.length,13);assert.equal(results.filter(x=>x.status==="FAIL").length,0,"Functional discovery/exports remain nonconforming");
