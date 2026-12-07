import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {signedFixture} from '../api/signed-session-fixture.mjs';
import {createCascadeHandler} from './cascade-postgres-reference.mjs';
const require=createRequire(process.env.N360_BROWSER_MODULES+'/package.json'),{chromium}=require('playwright');
const sql=q=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const clock=()=>new Date('2026-12-06T00:00:00.000Z'),{token,authenticate}=signedFixture({subject:'alice',sessionId:'s-a',clock});
const handler=createCascadeHandler({authenticate,roleFor:async p=>p.subject==='alice'?'n360_team_a':null,clock});
const assets=new Set(['/apps/naxa360/bi/cascade-panel.html','/apps/naxa360/bi/cascade-panel.mjs','/apps/naxa360/bi/cockpit-model.mjs','/packages/design-system/src/tokens.css','/packages/design-system/src/vision-product-360.css']);
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1:'+server.address().port);
 if(u.pathname.startsWith('/v1/')){const headers=new Headers();if(typeof req.headers.authorization==='string')headers.set('authorization',req.headers.authorization);const r=await handler(new Request(u,{method:req.method,headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return}
 if(!assets.has(u.pathname)){res.writeHead(404);res.end();return}res.writeHead(200,{'content-type':u.pathname.endsWith('.html')?'text/html':u.pathname.endsWith('.css')?'text/css':'text/javascript'});res.end(await readFile('.'+u.pathname));
 }catch{if(!res.headersSent)res.writeHead(500);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:390,height:844}});
let n=0;async function check(label,f){await f();n++;console.log('PASS',label)}
const reload=async()=>{await page.getByRole('button',{name:'Actualiser la cascade',exact:true}).click()};
const row=(label)=>page.getByRole('row').filter({has:page.getByRole('rowheader',{name:label,exact:true})});
try{
 await page.goto(base+'/apps/naxa360/bi/cascade-panel.html');
 await page.evaluate(async jwt=>{const {mountCascade,createCascadeTransport}=await import('/apps/naxa360/bi/cascade-panel.mjs');const request=createCascadeTransport({tenantId:'A',rootId:'director',productId:'P',asOf:'2026-12-03T00:00:00.000Z',getToken:async()=>jwt});window.panel=mountCascade(document.getElementById('app'),{request});await panel.reload()},token());
 await check('real signed HTTP renders hierarchy responsive',async()=>{await page.getByRole('status').getByText('Objectifs et réalisations disponibles.').waitFor();assert.equal(await page.locator('tbody tr').count(),5);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));});
 await check('director real target and achieved value',async()=>{const cells=await row('Équipe : director').locator('td').allTextContents();assert.deepEqual(cells,['4','2','50,00 %','director-target v1']);});
 await check('individual manager not confused with collective',async()=>{const own=await row('Individuel : bob').locator('td').allTextContents();const collective=await row('Équipe : regional').locator('td').allTextContents();assert.deepEqual(own.slice(0,3),['2','1','50,00 %']);assert.deepEqual(collective.slice(0,3),['4','2','50,00 %']);});
 await check('missing coverage clears old numbers',async()=>{sql("delete from naxa360_ref.projection_coverage where coverage_id='after'");await reload();await page.getByRole('status').getByText('Données indisponibles.').waitFor();assert.equal(await page.locator('tbody tr').count(),0);sql("insert into naxa360_ref.projection_coverage values('A','P','XAF','2026-11-01','2026-12-01','2026-12-03','2026-12-05','after')");await reload();await page.getByRole('status').getByText('Objectifs et réalisations disponibles.').waitFor()});
 await check('revoked session removes hierarchy and numbers',async()=>{sql("update naxa360_ref.identity_session set active=false where session_id='s-a'");await reload();await page.getByRole('status').getByText('Accès ou service indisponible.').waitFor();assert.equal(await page.locator('tbody tr').count(),0);sql("update naxa360_ref.identity_session set active=true where session_id='s-a'")});
 await check('lock hides cockpit',async()=>{await page.evaluate(()=>panel.lock());assert.equal(await page.locator('#app').textContent(),'Session verrouillée.')});
 console.log('NAXA360_CASCADE_BROWSER_PASS '+n);
}finally{await browser.close();server.close()}
