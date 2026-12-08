import assert from "node:assert/strict";
import {chromium} from "playwright";
import {mkdir,writeFile} from "node:fs/promises";
const base="http://127.0.0.1:4173";
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:412,height:900},serviceWorkers:"allow",reducedMotion:"reduce"});
const evidence={};
await mkdir("zipple-offline-proof",{recursive:true});
try{
 const page=await context.newPage();
 await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 await page.goto(base+"/#demo=table");
 await page.getByRole("button",{name:"Voir la carte",exact:true}).click();
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const item=()=>page.getByRole("spinbutton",{name:/Assiette à composer/});
 await item().fill("2");
 const studio=page.getByRole("region",{name:"Composer Assiette à composer",exact:true});
 // Classic selection uses the same choices model; choose the actual select.
 const choice=page.getByLabel("Assiette à composer · Accompagnement",{exact:true});
 await choice.selectOption("demo-plantain");
 await page.getByRole("textbox",{name:/Instruction de préparation pour Assiette à composer/}).fill("TEST_PRIVATE_NOTE");
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem("zipple-guest-draft-v1:demo-restaurant")||"{}").choices?.["demo-8"]?.["demo-side"]==="demo-plantain");
 assert.ok(!(await page.evaluate(()=>localStorage.getItem("zipple-guest-draft-v1:demo-restaurant"))).includes("TEST_PRIVATE_NOTE"));
 await context.setOffline(true);await page.reload();
 await item().waitFor();assert.equal(await item().inputValue(),"2");
 assert.equal(await choice.inputValue(),"demo-plantain");
 assert.equal(await page.getByRole("textbox",{name:/Instruction de préparation pour Assiette à composer/}).inputValue(),"");
 assert.equal(await page.getByRole("button",{name:"Confirmer ma commande",exact:true}).isDisabled(),true);
 await page.screenshot({path:"zipple-offline-proof/qr-restored-offline.png",fullPage:true});evidence.qrReload=true;
 await page.goto(base+"/#demo=snack");await page.reload();
 await page.getByRole("button",{name:"Voir la carte",exact:true}).waitFor();
 assert.equal(await page.getByRole("spinbutton",{name:/Assiette à composer/}).count(),0);
 await page.goto(base+"/#demo=table");await page.reload();await item().waitFor();assert.equal(await item().inputValue(),"2");evidence.qrScope=true;
 await context.setOffline(false);
 await page.getByRole("button",{name:"Voir la carte",exact:true}).click();await page.getByRole("button",{name:"Confirmer ma commande",exact:true}).click();
 await page.getByRole("heading",{name:"Commande confirmée",exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem("zipple-guest-draft-v1:demo-restaurant:pending")),null);evidence.demoConfirmedClearsJournal=true;
 // Simulated prior ambiguous response journal, not an actual order or server reconciliation.
 await page.evaluate(()=>localStorage.setItem("zipple-guest-draft-v1:demo-restaurant:pending","synthetic-uncertain"));
 await page.reload();await page.getByText(/Une commande précédente reste à vérifier/).waitFor();
 await page.getByRole("button",{name:"Voir la carte",exact:true}).click();
 assert.equal(await page.getByRole("button",{name:"Confirmer ma commande",exact:true}).isDisabled(),true);
 await page.getByRole("button",{name:"Après vérification avec le personnel, abandonner le brouillon",exact:true}).click();
 assert.equal(await page.evaluate(()=>localStorage.getItem("zipple-guest-draft-v1:demo-restaurant:pending")),null);evidence.recoveryGuard=true;
 // Actual IndexedDB using the production outbox module, isolated synthetic events.
 await page.addScriptTag({path:"/tmp/zipple-outbox-browser.js"});
 const result=await page.evaluate(async()=>{
  const q=globalThis.ZippleOfflineTest;
  const row={eventId:"synthetic-1",orgId:"test-org",memberId:"test-member",siteId:"test-site",sequence:1,aggregateType:"erp_produce",payload:'{"item_id":"item","servings":1,"expected_version":1}',state:"queued"};
  await q.enqueue(row,()=>true);await q.enqueue(row,()=>true);
  const count=(await q.pending(row.orgId,row.memberId,row.siteId)).length;
  await q.applyReceipt(row,{app_id:"ZIPPLE",event_id:row.eventId,organization_id:row.orgId,site_id:row.siteId,state:"conflict"});
  let blocked=false,denied=false;
  try{await q.enqueue({...row,eventId:"synthetic-2"},()=>true)}catch{blocked=true}
  try{await q.enqueue({...row,eventId:"synthetic-3",siteId:"other"},()=>false)}catch{denied=true}
  await q.enqueue({...row,eventId:"synthetic-4",siteId:"other"},()=>true);
  return {count,blocked,denied,other:(await q.pending(row.orgId,row.memberId,"other")).length,foreign:(await q.pending(row.orgId,"other-member","other")).length};
 });
 assert.deepEqual(result,{count:1,blocked:true,denied:true,other:1,foreign:0});
 await page.reload();await page.addScriptTag({path:"/tmp/zipple-outbox-browser.js"});
 assert.equal(await page.evaluate(async()=> (await globalThis.ZippleOfflineTest.blockedEvents("test-org","test-member","test-site")).length),1);
 assert.equal(await page.evaluate(async()=> (await globalThis.ZippleOfflineTest.pending("test-org","test-member","other")).length),1);
 evidence.indexedDb=result;
 const replay=await page.evaluate(async()=>{
  const q=globalThis.ZippleOfflineTest,scope={orgId:"replay-org",memberId:"member",siteId:"site"};
  const e={...scope,eventId:"replay-1",sequence:1,aggregateType:"erp_produce",payload:'{"item_id":"item","servings":1,"expected_version":1}',state:"queued"};
  const receipt=(x)=>({app_id:"ZIPPLE",event_id:x.eventId,organization_id:x.orgId,site_id:x.siteId,member_id:x.memberId,state:"acknowledged"});
  await q.enqueue(e);let effects=0;const seen=new Set();const sent=[];
  const server=async x=>{sent.push(x.eventId);if(!seen.has(x.eventId)){seen.add(x.eventId);effects++}return receipt(x)};
  let failed=false;try{await q.flush(scope,async x=>{await server(x);throw Error("SIMULATED_LOST_RESPONSE")},()=>true)}catch{failed=true}
  const retained=(await q.pending(scope.orgId,scope.memberId,scope.siteId)).length;
  const retried=await q.flush(scope,server,()=>true);
  const e2={...e,eventId:"replay-2",sequence:2};await q.enqueue(e2);
  let authorized=true;await q.flush(scope,async x=>{const r=await server(x);authorized=false;return r},()=>authorized);
  const revokedRetained=(await q.pending(scope.orgId,scope.memberId,scope.siteId)).length;
  let rejected=false;try{await q.applyReceipt(e2,{...receipt(e2),member_id:"foreign"})}catch{rejected=true}
  const e3={...e,eventId:"replay-3",sequence:3,siteId:"other"};await q.enqueue(e3);
  const other={...scope,siteId:"other"};
  let release,entered;const gate=new Promise(r=>release=r),started=new Promise(r=>entered=r);let concurrent=0;
  const first=q.flush(other,async x=>{concurrent++;entered();await gate;return receipt(x)},()=>true);
  await started;const second=await q.flush(other,async x=>{concurrent++;return receipt(x)},()=>true);release();
  return {failed,retained,retried,sameId:sent[0]===sent[1],effectsBeforeRevocation:seen.has(e.eventId)&&sent.filter(id=>id===e.eventId).length===2,revokedRetained,rejected,concurrent,second,first:await first,effects};
 });
 assert.deepEqual(replay,{failed:true,retained:1,retried:1,sameId:true,effectsBeforeRevocation:true,revokedRetained:1,rejected:true,concurrent:1,second:0,first:1,effects:2});evidence.syntheticReplay=replay;
 await writeFile("zipple-offline-proof/result.json",JSON.stringify(evidence,null,2));
}finally{await context.close();await browser.close()}
