import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {signedFixture} from '../api/signed-session-fixture.mjs';
import {createCollectHandler} from '../collect/collect-http.mjs';
import {createProspectHandler} from './prospect-http-reference.mjs';
import {createPipelineHandler} from './pipeline-http-reference.mjs';
const require=createRequire(process.env.N360_BROWSER_MODULES+'/package.json'),{chromium}=require('playwright');
const sql=q=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
sql("update naxa360_ref.identity_session set active=true where session_id='s-a'; insert into naxa360_ref.collect_grant values('A','alice','P','n360_collect_vertical')");
const clock=()=>new Date('2026-12-06T00:00:00.000Z'),{token,authenticate}=signedFixture({subject:'alice',sessionId:'s-a',clock});
const ports={authenticate,roleFor:async p=>p.subject==='alice'?'n360_collect_vertical':null,clock};
const collect=createCollectHandler(ports),prospect=createProspectHandler(ports),pipeline=createPipelineHandler(ports);
const assets=new Set(['/apps/naxa360/crm/prospect-panel.html','/apps/naxa360/crm/prospect-panel.mjs','/apps/naxa360/crm/pipeline-panel.mjs','/apps/naxa360/collect/collect-queue.mjs','/apps/naxa360/collect/collect-transport.mjs','/packages/design-system/src/tokens.css','/packages/design-system/src/vision-product-360.css']);
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1:'+server.address().port);
 if(u.pathname.startsWith('/v1/')){const chunks=[];for await(const c of req)chunks.push(c);const headers=new Headers();for(const n of ['authorization','content-type'])if(typeof req.headers[n]==='string')headers.set(n,req.headers[n]);const handler=u.pathname.includes('/collect/')?collect:u.pathname.includes('/crm/prospects')?prospect:pipeline;const r=await handler(new Request(u,{method:req.method,headers,...(req.method==='POST'?{body:new Uint8Array(Buffer.concat(chunks))}:{})}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return}
 if(!assets.has(u.pathname)){res.writeHead(404);res.end();return}res.writeHead(200,{'content-type':u.pathname.endsWith('.html')?'text/html':u.pathname.endsWith('.css')?'text/css':'text/javascript'});res.end(await readFile('.'+u.pathname));
 }catch{if(!res.headersSent)res.writeHead(500);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:390,height:844}});
let n=0;async function check(label,f){await f();n++;console.log('PASS',label)}
try{
 await page.goto(base+'/apps/naxa360/crm/prospect-panel.html');
 await page.evaluate(async jwt=>{
  const {openCollectStore,createCollectQueue,createSessionKey}=await import('/apps/naxa360/collect/collect-queue.mjs');
  const {createCollectTransport}=await import('/apps/naxa360/collect/collect-transport.mjs');
  const {mountProspectPanel,createProspectTransport}=await import('/apps/naxa360/crm/prospect-panel.mjs');
  const scope={tenantId:'A',actorId:'alice',deviceId:'phone',sessionId:'prospect-browser'},queue=createCollectQueue({scope,key:await createSessionKey(),store:await openCollectStore(),leaseMs:10000,retryMs:1000});
  const getToken=async()=>jwt,send=createCollectTransport({tenantId:'A',getToken}),transport=createProspectTransport({tenantId:'A',getToken});
  let lose=true;const request=async(path,body)=>{const r=await transport(path,body);if(path.endsWith('/opportunities')&&r.code===201&&lose){lose=false;throw Error('SIMULATED_ACK_LOSS')}return r};
  const event={appId:'naxa360',schemaVersion:1,tenantId:'A',actorId:'alice',deviceId:'phone',eventId:'browser-prospect-source',deviceSequence:300,formId:'report',formVersion:1,productId:'P',occurredAt:'2026-12-05T00:00:00.000Z',payload:{kind:'prospect',name:'Browser synthetic prospect'}};
  await queue.enqueue(event);window.fixture={queue,send,panel:mountProspectPanel(document.getElementById('app'),{queue,tenantId:'A',getToken,request})};await fixture.panel.reload();
 },token());
 await check('pending collection is not offered for conversion',async()=>assert.equal(await page.locator('#source-event option').count(),0));
 await check('real IndexedDB and HTTP acknowledgement unlock source',async()=>{const r=await page.evaluate(async()=>{const r=await fixture.queue.syncOne(fixture.send);await fixture.panel.reload();return r});assert.equal(r.status,'acknowledged');assert.equal(await page.locator('#source-event option').count(),1)});
 await check('convert source into persisted prospect',async()=>{await page.getByRole('button',{name:'Créer le prospect',exact:true}).click();await page.getByText('Prospect : Browser synthetic prospect',{exact:true}).waitFor();assert.equal(sql("select count(*) from naxa360_ref.crm_prospect where event_id='browser-prospect-source'"),'1')});
 await check('opportunity acknowledgement loss retains same request',async()=>{await page.getByRole('button',{name:'Créer une opportunité',exact:true}).click();await page.locator('#prospect-status').getByText('Réponse non confirmée. Réessayez la création.').waitFor();assert.equal(sql("select count(*) from naxa360_ref.crm_opportunity o join naxa360_ref.crm_prospect p on p.tenant_id=o.tenant_id and p.prospect_id=o.prospect_ref where p.event_id='browser-prospect-source'"),'1')});
 await check('retry opens existing pipeline without duplicate',async()=>{await page.getByRole('button',{name:'Réessayer la création',exact:true}).click();await page.locator('#prospect-status').getByText('Opportunité enregistrée.').waitFor();await page.getByText('Étape : new · Révision 1',{exact:true}).waitFor();assert.equal(sql("select count(*) from naxa360_ref.crm_opportunity o join naxa360_ref.crm_prospect p on p.tenant_id=o.tenant_id and p.prospect_id=o.prospect_ref where p.event_id='browser-prospect-source'"),'1')});
 await check('existing pipeline transition persists from new prospect',async()=>{await page.getByRole('button',{name:'Appliquer la transition',exact:true}).click();await page.getByText('Étape : qualified · Révision 2',{exact:true}).waitFor();assert.equal(sql("select o.stage_id from naxa360_ref.crm_opportunity o join naxa360_ref.crm_prospect p on p.tenant_id=o.tenant_id and p.prospect_id=o.prospect_ref where p.event_id='browser-prospect-source'"),'qualified')});
 await check('session lock hides prospect and pipeline',async()=>{await page.evaluate(()=>fixture.panel.lock());assert.equal(await page.locator('#app').textContent(),'Session verrouillée.')});
 console.log('NAXA360_PROSPECT_BROWSER_PASS '+n);
}finally{await browser.close();server.close()}
