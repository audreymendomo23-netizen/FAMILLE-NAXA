import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {signedFixture} from '../api/signed-session-fixture.mjs';
import {createPipelineHandler} from './pipeline-http-reference.mjs';
const require=createRequire(process.env.N360_BROWSER_MODULES+'/package.json');
const {chromium}=require('playwright');
const sql=q=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
sql("update naxa360_ref.identity_session set active=true where session_id='s-a'; insert into naxa360_ref.crm_opportunity_grant values ('A','opp2','alice','n360_crm_a',true)");
const clock=()=>new Date('2026-12-06T00:00:00.000Z'),{token,authenticate}=signedFixture({subject:'alice',sessionId:'s-a',clock});
const handler=createPipelineHandler({authenticate,roleFor:async p=>p.subject==='alice'?'n360_crm_a':null,clock});
const assets=new Set(['/apps/naxa360/crm/pipeline-panel.html','/apps/naxa360/crm/pipeline-panel.mjs','/packages/design-system/src/tokens.css','/packages/design-system/src/vision-product-360.css']);
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1:'+server.address().port);
 if(u.pathname.startsWith('/v1/')){const chunks=[];for await(const c of req)chunks.push(c);const headers=new Headers();for(const n of ['authorization','content-type'])if(typeof req.headers[n]==='string')headers.set(n,req.headers[n]);const r=await handler(new Request(u,{method:req.method,headers,...(req.method==='POST'?{body:new Uint8Array(Buffer.concat(chunks))}:{})}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return}
 if(!assets.has(u.pathname)){res.writeHead(404);res.end();return}res.writeHead(200,{'content-type':u.pathname.endsWith('.html')?'text/html':u.pathname.endsWith('.css')?'text/css':'text/javascript'});res.end(await readFile('.'+u.pathname));
 }catch{if(!res.headersSent)res.writeHead(500);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;const browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});
const mount=async()=>{await page.goto(base+'/apps/naxa360/crm/pipeline-panel.html');await page.evaluate(async jwt=>{const {mountPipeline,createPipelineTransport}=await import('/apps/naxa360/crm/pipeline-panel.mjs');const transport=createPipelineTransport({tenantId:'A',opportunityId:'opp2',getToken:async()=>jwt});let lose=true;const request=async body=>{const r=await transport(body);if(body&&r.code===201&&lose){lose=false;throw Error('SIMULATED_ACK_LOSS')}return r};window.panel=mountPipeline(document.getElementById('app'),{request});await window.panel.reload()},token())};
let n=0;async function check(label,f){await f();n++;console.log('PASS',label)}
try{
 await check('real Chromium signed HTTP read responsive',async()=>{await mount();await page.getByText('Étape : new · Révision 1',{exact:true}).waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))});
 await check('configured transition with real commit and lost consumer ACK',async()=>{await page.getByRole('button',{name:'Appliquer la transition'}).click();await page.getByRole('status').getByText('Réponse non confirmée. Réessayez la même demande.').waitFor();assert.equal(sql("select stage_id from naxa360_ref.crm_opportunity where tenant_id='A' and opportunity_id='opp2'"),'qualified')});
 await check('retry same request exactly once and refresh',async()=>{await page.getByRole('button',{name:'Réessayer la même demande'}).click();await page.getByRole('status').getByText('Transition enregistrée.').waitFor();assert.equal(sql("select count(*) from naxa360_ref.crm_transition_log where opportunity_id='opp2'"),'1');await page.getByText('Étape : qualified · Révision 2',{exact:true}).waitFor()});
 await check('new page reads persisted stage',async()=>{await mount();await page.getByText('Étape : qualified · Révision 2',{exact:true}).waitFor();assert.equal(await page.locator('#pipeline-reason').evaluate(n=>n.required),true)});
 await check('revocation prevents later UI transition',async()=>{sql("update naxa360_ref.identity_session set active=false where session_id='s-a'");await page.getByLabel('Motif',{exact:true}).fill('synthetic reason');await page.getByRole('button',{name:'Appliquer la transition'}).click();await page.getByRole('status').getByText('Accès refusé.').waitFor();assert.equal(sql("select stage_id from naxa360_ref.crm_opportunity where tenant_id='A' and opportunity_id='opp2'"),'qualified')});
 await check('lock hides opportunity',async()=>{await page.evaluate(()=>window.panel.lock());assert.equal(await page.locator('#app').textContent(),'Session verrouillée.')});
 console.log('NAXA360_PIPELINE_BROWSER_PASS '+n);
}finally{await browser.close();server.close()}
