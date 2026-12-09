import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {createCollectHandler} from './collect-http.mjs';
const require=createRequire(process.env.N360_BROWSER_MODULES+'/package.json');
const {chromium}=require('playwright');
const sql=q=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const principal={tenantId:'B',actorId:'bob',deviceId:'phone'};
const handler=createCollectHandler({authenticate:async token=>token==='synthetic-browser-token'?principal:null,roleFor:async()=> 'n360_collect_b',clock:()=>new Date('2026-12-06T00:00:00.000Z')});
const trace=[];
const paths=new Set(['/apps/naxa360/collect/collect-panel.html','/apps/naxa360/collect/collect-panel.mjs','/apps/naxa360/collect/form-schema.mjs','/apps/naxa360/collect/collect-queue.mjs','/apps/naxa360/collect/collect-transport.mjs','/packages/design-system/src/tokens.css','/packages/design-system/src/vision-product-360.css']);
const server=createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://127.0.0.1:'+server.address().port);
 if(url.pathname==='/healthz'){res.writeHead(200,{'cache-control':'no-store'});res.end('online');return;}
 if(url.pathname.startsWith('/v1/')){
  const chunks=[];for await(const c of req)chunks.push(c);
  const headers=new Headers(); for(const name of ['authorization','content-type'])if(typeof req.headers[name]==='string')headers.set(name,req.headers[name]);
  const r=await handler(new Request(url,{method:req.method,headers,...(req.method==='POST'?{body:new Uint8Array(Buffer.concat(chunks))}:{})}));
  const reply=await r.clone().json();trace.push({status:r.status,outcome:reply.status,reason:reply.reason??null});console.log('COLLECT_HTTP',JSON.stringify(trace.at(-1)));
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return;
 }
 if(!paths.has(url.pathname)){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'content-type':url.pathname.endsWith('.html')?'text/html':url.pathname.endsWith('.css')?'text/css':'text/javascript'});res.end(await readFile('.'+url.pathname));
 }catch(error){console.error('COLLECT_BRIDGE_ERROR',error.name,error.code??'',error.message);trace.push({bridgeError:error.name});if(!res.headersSent)res.writeHead(500);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();
page.on('console',msg=>{if(msg.text().startsWith('COLLECT_TRANSPORT_ERROR'))console.log(msg.text());});
page.on('requestfailed',req=>{if(req.url().includes('/collect/events'))console.log('COLLECT_REQUEST_FAILED',req.failure()?.errorText);});
let n=0;async function check(name,f){await f();n++;console.log('PASS',name)}
try{
 await page.goto(base+'/apps/naxa360/collect/collect-panel.html');
 await page.evaluate(async()=>{
  const {openCollectStore,createCollectQueue,createSessionKey}=await import('/apps/naxa360/collect/collect-queue.mjs');
  const {createCollectTransport}=await import('/apps/naxa360/collect/collect-transport.mjs');
  const {mountCollectPanel}=await import('/apps/naxa360/collect/collect-panel.mjs');
  const scope={tenantId:'B',actorId:'bob',deviceId:'phone',sessionId:'browser-fixture'},key=await createSessionKey(),store=await openCollectStore();
  let at=1000,seq=10;const queue=createCollectQueue({store,scope,key,clock:()=>at,leaseMs:100,retryMs:50});
  const transport=createCollectTransport({tenantId:'B',getToken:async()=> 'synthetic-browser-token',fetcher:(url,opts)=>window.fetch(url,opts)});
  const send=async e=>{try{return await transport(e)}catch(error){console.info('COLLECT_TRANSPORT_ERROR',error.name,error.message);throw error}};
  const form={label:'Rapport commercial',formId:'report',version:1,productId:'P',fields:[{id:'kind',label:'Activité',type:'choice',required:true,choices:['visit','prospect','sale-declared']},{id:'note',label:'Compte rendu',type:'text',required:true,maxLength:100}]};
  const panel=mountCollectPanel(document.getElementById('app'),{queue,send,form,scope,allocateSequence:async()=>seq++,clock:()=>new Date('2026-12-05T00:00:00.000Z'),newId:()=> 'browser-'+crypto.randomUUID()});
  window.fixture={queue,key,scope,store,panel,send,advance:()=>{at+=60},reopen:async()=>createCollectQueue({store:await openCollectStore(),scope,key,clock:()=>at,leaseMs:100,retryMs:50})};await panel.refresh();
 });
 const status=page.locator('#collect-status');
 await check('responsive real Chromium panel',async()=>{assert.equal(await page.locator('h1').textContent(),'Collecte terrain');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));});
 await check('offline capture in actual IndexedDB',async()=>{await context.setOffline(true);await page.getByRole('combobox',{name:'Activité',exact:true}).selectOption('visit');await page.getByLabel('Compte rendu').fill('browser private synthetic');await page.getByRole('button',{name:'Enregistrer localement'}).click();await status.getByText('Activité enregistrée sur cet appareil.').waitFor();assert.equal(await page.evaluate(async()=> (await fixture.queue.list()).length),1);});
 await check('ciphertext and reopen same browser key',async()=>{const result=await page.evaluate(async()=>{const rows=await fixture.store.list(JSON.stringify(['naxa360','B','bob','phone','browser-fixture'])+':');const q=await fixture.reopen();return {encrypted:rows[0].ciphertext instanceof ArrayBuffer&&!JSON.stringify(rows).includes('browser private synthetic'),state:(await q.list())[0].state};});assert.deepEqual(result,{encrypted:true,state:'queued'});});
 await check('offline HTTP failure keeps queued',async()=>{await context.setOffline(false);await page.waitForFunction(async()=>{try{return (await (await fetch('/healthz',{cache:'no-store'})).text())==='online'}catch{return false}},{},{timeout:10000});const abort=route=>route.abort('internetdisconnected');await page.route('**/collect/events',abort);await page.getByRole('button',{name:'Synchroniser'}).click();await status.getByText('Connexion indisponible ou réponse non confirmée.').waitFor();assert.equal(await page.evaluate(async()=> (await fixture.queue.list())[0].state),'queued');assert.equal(trace.length,0);await page.unroute('**/collect/events',abort);});
 await check('HTTP commit with lost acknowledgement',async()=>{await context.setOffline(false);await page.waitForFunction(async()=>{try{return (await (await fetch('/healthz',{cache:'no-store'})).text())==='online'}catch{return false}},{},{timeout:10000});
  // Exercise the actual browser fetch and actual PostgreSQL commit; discard ACK at the
  // consumer boundary, not by crashing the socket (which is a separate fault mode).
  const result=await page.evaluate(async()=>{fixture.advance();let ack=null;const state=await fixture.queue.syncOne(async e=>{ack=await fixture.send(e);throw Error('SIMULATED_ACK_LOSS_AFTER_HTTP');});return {state,ack};});
  assert.equal(result.ack?.status,'ACKNOWLEDGED','Actual HTTP ACK required; trace '+JSON.stringify(trace));assert.equal(result.ack?.replayed,false);assert.equal(result.state.status,'queued');assert.equal(trace.filter(x=>x.status===201).length,1);assert.equal(sql("select count(*) from naxa360_ref.collect_submission where event_id like 'browser-%'"),'1');await page.evaluate(()=>fixture.panel.refresh());
 });
 await check('actual HTTP retry idempotent',async()=>{await page.evaluate(()=>fixture.advance());await page.getByRole('button',{name:'Synchroniser'}).click();await status.getByText('Activité synchronisée.').waitFor();assert.equal(sql("select count(*) from naxa360_ref.collect_submission where event_id like 'browser-%'"),'1');});
 await check('separate IndexedDB connections claim one event',async()=>{const calls=await page.evaluate(async()=>{const q2=await fixture.reopen(),e={...(await fixture.queue.list())[0].event,eventId:'browser-concurrent',deviceSequence:100};await fixture.queue.enqueue(e);let calls=0;const send=async e=>{calls++;return fixture.send(e)};await Promise.all([fixture.queue.syncOne(send),q2.syncOne(send)]);return calls});assert.equal(calls,1);assert.equal(sql("select count(*) from naxa360_ref.collect_submission where event_id='browser-concurrent'"),'1');});
 await check('missing credentials HTTP 401',async()=>{const r=await fetch(base+'/v1/tenants/B/collect/events',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});assert.equal(r.status,401);});
 await check('foreign tenant route HTTP 403',async()=>{const r=await fetch(base+'/v1/tenants/A/collect/events',{method:'POST',headers:{authorization:'Bearer synthetic-browser-token','content-type':'application/json'},body:'{}'});assert.equal(r.status,403);});
 await check('device revocation before sync',async()=>{await page.getByRole('combobox',{name:'Activité',exact:true}).selectOption('visit');await page.getByLabel('Compte rendu').fill('revoked synthetic');await page.getByRole('button',{name:'Enregistrer localement'}).click();await status.getByText('Activité enregistrée sur cet appareil.').waitFor();sql("update naxa360_ref.collect_device set active=false where tenant_id='B'");await page.getByRole('button',{name:'Synchroniser'}).click();await status.getByText('Transmission refusée.').waitFor();});
 await check('conditional date and GPS controls do not persist hidden values',async()=>{
  await page.evaluate(async()=>{const {mountCollectPanel}=await import('/apps/naxa360/collect/collect-panel.mjs');const fields=[{id:'kind',label:'Type',type:'choice',required:true,choices:['normal','other']},{id:'reason',label:'Motif',type:'text',required:true,maxLength:100,when:{fieldId:'kind',equals:'other'}},{id:'date',label:'Date',type:'date',required:true},{id:'gps',label:'Position',type:'gps',required:false,maxAccuracyMeters:100}];fixture.panel=mountCollectPanel(document.getElementById('app'),{queue:fixture.queue,send:fixture.send,scope:fixture.scope,form:{label:'Conditional',formId:'conditional',version:1,productId:'P',fields},allocateSequence:async()=>500,clock:()=>new Date('2026-12-05T00:00:00.000Z'),newId:()=> 'conditional-browser'});});
  const kind=page.getByRole('combobox',{name:'Type',exact:true});await kind.selectOption('other');await page.getByLabel('Motif',{exact:true}).fill('hidden');await kind.selectOption('normal');assert.equal(await page.getByLabel('Motif',{exact:true}).isVisible(),false);
  await page.getByLabel('Date',{exact:true}).fill('2026-12-05');await page.getByLabel('Latitude',{exact:true}).fill('4');await page.getByLabel('Longitude',{exact:true}).fill('9');await page.getByLabel('Précision (m)',{exact:true}).fill('20');await page.getByRole('button',{name:'Enregistrer localement'}).click();await page.locator('#collect-status').getByText('Activité enregistrée sur cet appareil.').waitFor();
  const payload=await page.evaluate(async()=> (await fixture.queue.list()).find(x=>x.event.eventId==='conditional-browser').event.payload);assert.deepEqual(payload,{kind:'normal',date:'2026-12-05',gps:{latitude:4,longitude:9,accuracyMeters:20}});
 });
 await check('lock hides content and disallows queue',async()=>{await page.evaluate(()=>fixture.panel.lock());assert.equal(await page.locator('#app').textContent(),'Session verrouillée.');assert.equal(await page.evaluate(async()=>{try{await fixture.queue.list();return false}catch{return true}}),true);});
 await check('no financial confirmation',()=>assert.equal(sql("select count(*) from naxa360_ref.collect_submission where event_type<>'activity.declared'"),'0'));
 console.log('NAXA360_COLLECT_BROWSER_PASS '+n);
}finally{await browser.close();server.close();}
