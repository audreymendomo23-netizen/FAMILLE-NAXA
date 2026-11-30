import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {chromium,devices} from 'playwright';
import {PgDraw} from './pg-store.mjs';
import {startMobile} from './server.mjs';
import {makeManifest,commitment,roundTime} from './protocol.mjs';
import {historicalBeacon as beacon} from './historical-beacon.mjs';
const api=process.env.API_URL,anon=process.env.ANON_KEY,dbUrl=process.env.DB_URL;
assert.match(dbUrl,/^postgresql:\/\/[^@]+@(127\.0\.0\.1|localhost):/);
assert.match(api,/^http:\/\/(127\.0\.0\.1|localhost):/);
const pool=new pg.Pool({connectionString:dbUrl}),draw=new PgDraw(pool,{apiUrl:api,anonKey:anon});
const q=async(sql,args=[]) => (await pool.query(sql,args)).rows;
const password='Cotiz-draw-mobile-lab-123!';
// Keep the actual browser CSP intact. Poll locators from Node instead of page.waitForFunction's eval.
const waitText=async(page,locator,part)=>{const deadline=Date.now()+20000;let actual='';while(Date.now()<deadline){actual=await page.locator(locator).textContent({timeout:2000}).catch(()=>null);if(actual?.includes(part))return;await new Promise(r=>setTimeout(r,150))}throw Error('WAIT_TEXT '+locator+' expected '+part+' got '+actual+' / '+await page.locator('#message').textContent())};
const waitVisible=async(page,id)=>page.locator(id).waitFor({state:'visible',timeout:20000});
async function account(n){
 const phone='+237000000'+n,r=await fetch(api+'/functions/v1/cotiz-b1',{method:'POST',headers:{'Content-Type':'application/json',apikey:anon},body:JSON.stringify({action:'register',request_id:randomUUID(),payload:{phone,password,name:'Synthetic mobile '+n,device_id:randomUUID(),device_label:'Mobile bootstrap',accept_terms:true,terms_version:'fixture-b1'}})});
 assert.equal(r.status,200,'registration failed');const token=(await r.json()).access_token;
 return {phone,actor:JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).sub,token};
}
let browser,server;
try{
 const [a,b,c,foreign]=await Promise.all([731,732,733,734].map(account));
 await q('update public.cz_b1_profiles set verified=true,phone_verified=true,organizer=(id=$1) where id=any($2::uuid[])',[a.actor,[a.actor,b.actor,c.actor,foreign.actor]]);
 const group=randomUUID();await q("insert into public.cz_b1_groups(id,creator,dossier,state) values($1,$2,$3,'active')",[group,a.actor,JSON.stringify({name:'Réunion mobile',capacity_max:4,visibility:'private',beneficiary_method:'random'})]);
 for(const x of [a,b,c])await q('insert into public.cz_b1_memberships(group_id,member_id,active) values($1,$2,true)',[group,x.actor]);
 await q("insert into public.cz_b1_mandates(group_id,member_id,role,state) values($1,$2,'controller','pending')",[group,b.actor]);
 await q("update public.cz_b1_mandates set state='accepted' where group_id=$1 and member_id=$2",[group,b.actor]);
 async function cycle(label){
  const id=randomUUID();await q("insert into public.cz_b2_cycles(id,group_id,label,mode,state,rules_version,unit_xaf,due) select $1,id,$2,'random','draft',version,500,'2027-01-01' from public.cz_b1_groups where id=$3",[id,label,group]);
  for(const [x,n] of [[a,2],[b,1],[c,1]])await q('insert into public.cz_b2_parts(cycle_id,member_id,parts) values($1,$2,$3)',[id,x.actor,n]);return id;
 }
 const historical=await cycle('Historique contrôlé'),live=await cycle('Tirage à venir');
 server=await startMobile(draw,{fixtureBeacon:beacon});browser=await chromium.launch({headless:true});
 async function phone(user){
  const context=await browser.newContext({...devices['Pixel 7'],acceptDownloads:true});
  const page=await context.newPage();page.on('pageerror',e=>console.log('BROWSER_ERROR',e.message));
  await page.goto(server.url);await page.locator('#phone').fill(user.phone);await page.locator('#password').fill(password);
  const auth=page.waitForResponse(r=>r.url().endsWith('/api/login'));
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  const response=await auth;assert.equal(response.status(),200);
  const {access_token}=await response.json();await waitVisible(page,'#workspace');return {page,context,token:access_token,user};
 }
 const phones=await Promise.all([a,b,c,foreign].map(phone)),[pa,pb,pc,pf]=phones;
 await waitText(pf.page,'#message','Aucune réunion');
 assert.equal(await pf.page.locator('#cycles option').count(),0);
 for(const [p,n] of [[pa,2],[pb,1],[pc,1]]){await waitText(p.page,'#parts','Mes parts éligibles : '+n);await p.page.locator('#cycles').selectOption(live);await waitVisible(p.page,'#join')}
 // No organizer can silently omit a member who has not registered their device.
 await pa.page.locator('#join').click();await waitText(pa.page,'#message','Téléphone inscrit');
 await pa.page.locator('#freeze').click();await waitText(pa.page,'#message','KEYS_OR_MEMBERS_INCOMPLETE');
 for(const p of [pb,pc]){await p.page.locator('#join').click();await waitText(p.page,'#message','Téléphone inscrit')}
 await pa.page.locator('#refresh').click();await waitText(pa.page,'#registered','3 / 3');
 await pa.page.locator('#freeze').click();await waitText(pa.page,'#state','Liste figée');
 await pa.page.locator('#approve').click();await pa.page.locator('#approve').waitFor({state:'hidden'});
 await pb.page.locator('#refresh').click();await waitVisible(pb.page,'#approve');await pb.page.locator('#approve').click();await waitText(pb.page,'#state','Tirage en attente');
 const replacementPhone=await phone(c);await replacementPhone.page.locator('#cycles').selectOption(live);await waitVisible(replacementPhone.page,'#recover');
 await replacementPhone.page.locator('#recover').click();await waitText(replacementPhone.page,'#message','Demande de reprise enregistrée');
 await pa.page.locator('#refresh').click();await pa.page.getByRole('button',{name:'Autoriser la reprise (organizer)'}).click();await waitText(pa.page,'#recoveries','en attente');
 await pb.page.locator('#refresh').click();await pb.page.getByRole('button',{name:'Autoriser la reprise (controller)'}).click();await waitText(pb.page,'#recoveries','autorisée');
 await replacementPhone.page.locator('#refresh').click();await waitText(replacementPhone.page,'#recoveries','autorisée');await waitVisible(replacementPhone.page,'#participate');
 for(const [p,n] of [[pa,2],[pb,1],[replacementPhone,1]]){
  await p.page.locator('#refresh').click();await waitText(p.page,'#state','Tirage en attente');await waitVisible(p.page,'#participate');
  assert.equal(await p.page.locator('#own-entries li').count(),n);
  await p.page.locator('#participate').click();await waitText(p.page,'#message','Votre participation est enregistrée');
  await p.page.locator('#participate').waitFor({state:'hidden'});
  const secure=await p.page.evaluate(async({actor,cycle,recovery})=>{const d=await new Promise((resolve,reject)=>{const r=indexedDB.open('cotiz-draw-device-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});const key=await new Promise(resolve=>{const r=d.transaction('records').objectStore('records').get(actor+':'+cycle+':key'+(recovery?':recovery':''));r.onsuccess=()=>resolve(r.result)});d.close();return key.privateKey.extractable===false&&key.privateKey.type==='private'}, {actor:p.user.actor,cycle:live,recovery:p===replacementPhone});assert.equal(secure,true);
 }
 assert.equal((await q("select count(*)::int n from public.cz_draw_events where cycle_id=$1 and event_key like 'participation:%'",[live]))[0].n,3);
 assert.equal((await draw.run(pc.token,'status',group,live)).acknowledgements.length,3);
 await pc.page.locator('#refresh').click();await waitText(pc.page,'#recoveries','autorisée');assert.equal(await pc.page.locator('#participate').isVisible(),false);
 assert.equal(await replacementPhone.page.locator('#finalize').isVisible(),false);
 console.log('COTIZ_DRAW_MOBILE_NEW_PHONE_DUAL_APPROVAL_PARTICIPATION_PASS');
 const freezeDownload=pc.page.waitForEvent('download');await pc.page.locator('#save-freeze').click();const freezeFile=await freezeDownload;assert.match(freezeFile.suggestedFilename(),/^cotiz_draw_gel_/);const freezePath=await freezeFile.path();await pc.page.locator('#restore-freeze').setInputFiles(freezePath);await waitText(pc.page,'#message','Preuve comparée');
 await pc.page.locator('#restore-freeze').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});await waitText(pc.page,'#message','Version de preuve inconnue');
 // Historical fixture uses the actual phone-generated keys. Only the test harness
 // can seed past events and supply the authentic historical beacon; no public API accepts a clock.
 for(const p of [pa,pb,pc]){await p.page.locator('#cycles').selectOption(historical);await waitVisible(p.page,'#join');await p.page.locator('#join').click();await waitText(p.page,'#message','Téléphone inscrit')}
 const snap=await draw.run(pa.token,'snapshot',group,historical),at=roundTime(beacon.round)-600000,m=makeManifest(snap.input,at,snap.trust),commit=commitment(m);
 const frozen={manifest:m,trust:snap.trust,commitment:commit};
 async function historicalApproval(p,role){
  const alias=snap.trust[role].id;
  const signature=await p.page.evaluate(async({actor,cycle,msg})=>{const d=await new Promise((resolve,reject)=>{const r=indexedDB.open('cotiz-draw-device-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});const key=await new Promise(resolve=>{const r=d.transaction('records').objectStore('records').get(actor+':'+cycle+':key');r.onsuccess=()=>resolve(r.result)});d.close();const b=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key.privateKey,new TextEncoder().encode(JSON.stringify(msg)));return Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')},{actor:p.user.actor,cycle:historical,msg:['COTIZ-DRAW-v1','APPROVE',commit,role,alias,at]});
  return {role,actor:alias,at,signature};
 }
 for(const [key,actor,data] of [['freeze',a.actor,frozen],['organizer',a.actor,await historicalApproval(pa,'organizer')],['controller',b.actor,await historicalApproval(pb,'controller')]])await q('insert into public.cz_draw_events(cycle_id,event_key,actor,data) values($1,$2,$3,$4)',[historical,key,actor,JSON.stringify(data)]);
 await pc.page.locator('#refresh').click();await waitVisible(pc.page,'#finalize');await pc.page.locator('#finalize').click();
 await waitText(pc.page,'#verification','Signature de la balise et ordre vérifiés sur ce téléphone');
 for(const p of [pa,pb]){await p.page.locator('#refresh').click();await waitText(p.page,'#verification','Signature de la balise et ordre vérifiés sur ce téléphone')}
 for(const p of [pa,pb,pc]){assert.equal(await p.page.locator('#order li').count(),4);await waitText(p.page,'#verification','antériorité non prouvée')}
 // Simulate transport-level corruption of the proof delivered to the phone.
 // The UI must reject the reordered result independently of server verification.
 await pc.page.route('**/api/draw',async route=>{
  if(route.request().postDataJSON()?.action!=='certificate')return route.continue();
  const response=await route.fetch(),proof=await response.json();proof.order.reverse();
  await route.fulfill({response,json:proof});
 });
 await pc.page.locator('#refresh').click();await waitText(pc.page,'#message','Ordre modifié');
 assert.equal(await pc.page.locator('#result-panel').isVisible(),false);
 await pc.page.unroute('**/api/draw');
 await pc.page.locator('#refresh').click();await waitText(pc.page,'#verification','Signature de la balise et ordre vérifiés sur ce téléphone');await waitVisible(pc.page,'#result-panel');
 console.log('COTIZ_DRAW_MOBILE_TAMPERED_ORDER_FAIL_CLOSED_PASS');
 const dl=pc.page.waitForEvent('download');await pc.page.locator('#download').click();assert.match((await dl).suggestedFilename(),/^cotiz_draw_/);
 await pc.page.locator('#contest-note').fill('Une vérification documentaire est demandée.');await pc.page.locator('#contest').click();await waitText(pc.page,'#message','Contestation enregistrée');
 await pb.page.locator('#refresh').click();await pb.page.locator('#disputes button').first().waitFor({state:'visible',timeout:20000});pb.page.once('dialog',d=>d.accept('Revue documentaire indépendante'));await pb.page.getByRole('button',{name:'Accepter pour revue manuelle'}).click();await waitText(pb.page,'#disputes','UPHELD_MANUAL_REVIEW');
 await pc.page.locator('#refresh').click();await waitText(pc.page,'#disputes','UPHELD_MANUAL_REVIEW');
 // A revoked device cannot continue even with the browser session.
 await q('update public.cz_b1_devices set revoked_at=now() where member_id=$1',[c.actor]);await pc.page.locator('#refresh').click();await waitText(pc.page,'#message','SESSION_REVOKED');
 console.log('COTIZ_DRAW_MOBILE_THREE_PHONES_ALL_PARTS_SIGNED_PARTICIPATION_PASS');
 console.log('COTIZ_DRAW_MOBILE_INDEPENDENT_BLS_ORDER_PDF_CONTEST_REVOKED_PASS');
}finally{if(browser)await browser.close();if(server)await server.close();await pool.end()}
