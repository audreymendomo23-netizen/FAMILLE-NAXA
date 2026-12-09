import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {signedFixture} from '../api/signed-session-fixture.mjs';
import {createBusinessRepository,createBusinessHandler} from './business-reference.mjs';
const require=createRequire(process.env.N360_BROWSER_MODULES+'/package.json'),{chromium}=require('playwright');
const sql=q=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
sql("insert into naxa360_ref.business_access values('A','W','alice','crm'),('A','W','alice','support'),('A','W','alice','documents'),('A','W','alice','config-author')");
const clock=()=>new Date('2026-12-06T00:00:00.000Z'),a=signedFixture({subject:'alice',sessionId:'s-a',clock});
const handler=createBusinessHandler({authenticate:a.authenticate,repository:createBusinessRepository({role:'n360_business_ci',projectionRoleFor:async()=>null,attachmentKey:Buffer.alloc(32,7),attachmentTtlSeconds:60}),clock});
const paths=new Set(['/apps/naxa360/business/business-panel.html','/apps/naxa360/business/business-panel.mjs','/apps/naxa360/business/customer-portal-panel.html','/apps/naxa360/business/customer-portal-panel.mjs','/apps/naxa360/bi/cockpit-model.mjs','/packages/design-system/src/tokens.css','/packages/design-system/src/vision-product-360.css']);
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1:'+server.address().port);
 if(u.pathname.startsWith('/v1/')){const chunks=[];for await(const c of req)chunks.push(c);const headers=new Headers();for(const n of ['authorization','content-type'])if(typeof req.headers[n]==='string')headers.set(n,req.headers[n]);const r=await handler(new Request(u,{method:req.method,headers,...(req.method==='POST'?{body:new Uint8Array(Buffer.concat(chunks))}:{})}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return}
 if(!paths.has(u.pathname)){res.writeHead(404);res.end();return}res.writeHead(200,{'content-type':u.pathname.endsWith('.html')?'text/html':u.pathname.endsWith('.css')?'text/css':'text/javascript'});res.end(await readFile('.'+u.pathname));
 }catch{if(!res.headersSent)res.writeHead(500);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:390,height:844}});
let n=0;async function check(name,f){await f();n++;console.log('PASS',name)}
try{
 await page.goto(base+'/apps/naxa360/business/business-panel.html');
 await page.evaluate(async token=>{const {mountBusinessWorkspace,createBusinessTransport}=await import('/apps/naxa360/business/business-panel.mjs');const transport=createBusinessTransport({tenantId:'A',workspaceId:'W',getToken:async()=>token});window.browserTransport=transport;let lose=true;const request=async command=>{const r=await transport(command);if(command?.action==='party-create'&&lose){lose=false;throw Error('SIMULATED_ACK_LOSS')}return r};window.fixture=mountBusinessWorkspace(document.getElementById('app'),{request});await fixture.reload()},a.token());
 await check('mobile navigation only authorized modules',async()=>{assert.equal(await page.getByRole('button',{name:'Customer 360',exact:true}).count(),1);assert.equal(await page.getByRole('button',{name:'Commissions',exact:true}).count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))});
 await check('real create survives lost reply without duplicate',async()=>{const form=page.locator('form').filter({has:page.getByRole('heading',{name:'Ajouter un client',exact:true})});await form.getByLabel('Nom',{exact:true}).fill('Browser synthetic');await form.getByRole('button',{name:'Ajouter un client'}).click();await page.getByRole('button',{name:'Réessayer la demande'}).waitFor();await page.getByRole('button',{name:'Réessayer la demande'}).click();await page.getByText('Browser synthetic · person',{exact:true}).waitFor();assert.equal(sql("select count(*) from naxa360_ref.business_workspace w cross join lateral jsonb_array_elements(w.state->'parties') p where w.tenant_id='A' and w.workspace_id='W' and p->>'name'='Browser synthetic'"),'1')});
 await check('support and document forms navigate',async()=>{await page.getByRole('button',{name:'Assistance et SLA'}).click();await page.getByRole('heading',{name:'Ouvrir un ticket'}).waitFor();await page.getByRole('button',{name:'Devis et contrats'}).click();await page.getByRole('heading',{name:'Créer un devis ou contrat'}).waitFor()});
 await check('private attachment upload and verified download in browser',async()=>{
  const create=await page.evaluate(async()=>{const {createBusinessTransport}=await import('/apps/naxa360/business/business-panel.mjs');return window.browserTransport({requestId:'browser-doc-create',action:'document-draft',data:{id:'browser-doc',partyId:'org',kind:'quote',version:1,title:'Browser PDF',currency:'XAF',lines:[{label:'Service',quantity:1,unitMinor:'10'}]}})});
  assert.equal(create.status,'DRAFT');await page.getByRole('button',{name:'Actualiser'}).click();
  const form=page.locator('form').filter({has:page.getByRole('heading',{name:'Déposer une pièce PDF'})});
  await form.getByLabel('Brouillon à compléter').selectOption('browser-doc|1');
  const bytes=Buffer.from('%PDF-1.7\nbrowser synthetic\n%%EOF');await form.getByLabel('Pièce PDF').setInputFiles({name:'browser.pdf',mimeType:'application/pdf',buffer:bytes});const [uploaded]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/business/W')&&r.request().method()==='POST'&&r.request().postDataJSON()?.action==='attachment-upload'),form.getByRole('button',{name:'Déposer la pièce'}).click()]);assert.equal((await uploaded.json()).status,'STORED');await page.getByRole('button',{name:'Actualiser'}).filter({visible:true}).waitFor();await page.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Actualiser')?.disabled);
  assert.equal(sql("select count(*) from naxa360_ref.business_attachment where document_id='browser-doc' and filename='browser.pdf'"),'1');
  const listing=page.locator('form').filter({has:page.getByRole('heading',{name:'Lister les pièces'})});await listing.locator('select').selectOption('browser-doc|1');await listing.getByRole('button',{name:'Lister les pièces'}).click();await page.getByRole('button',{name:'Télécharger browser.pdf'}).click();
  const save=page.getByRole('link',{name:'Enregistrer browser.pdf'});await save.waitFor();const [download]=await Promise.all([page.waitForEvent('download'),save.click()]);assert.deepEqual(await readFile(await download.path()),bytes);
 });
 await check('configuration forms and session lock',async()=>{await page.getByRole('button',{name:'Studios de configuration'}).click();await page.getByRole('heading',{name:'Barème de commission'}).waitFor();await page.evaluate(()=>fixture.lock());assert.equal(await page.locator('#app').textContent(),'Session verrouillée.')});
 await check('client portal real signed route and isolated support request',async()=>{
  sql("update naxa360_ref.business_portal_access set active=true where tenant_id='A' and workspace_id='W' and actor_id='alice'");
  const staff=await page.evaluate(async()=>window.browserTransport({requestId:'browser-portal-share',action:'portal-share',data:{id:'private-doc',version:1}}));assert.equal(staff.status,'SHARED');
  await page.goto(base+'/apps/naxa360/business/customer-portal-panel.html');
  await page.evaluate(async token=>{const {mountCustomerPortal,createPortalTransport}=await import('/apps/naxa360/business/customer-portal-panel.mjs');window.portal=mountCustomerPortal(document.getElementById('app'),{request:createPortalTransport({tenantId:'A',workspaceId:'W',getToken:async()=>token}),newId:()=> 'browser-portal-request'});await portal.reload()},a.token());
  assert.equal(await page.getByRole('status').textContent(),'Espace actualisé.');await page.getByRole('heading',{name:'Mes demandes'}).waitFor();assert.equal(await page.getByRole('button',{name:'Commissions'}).count(),0);
  await page.getByRole('button',{name:'Télécharger quote.pdf'}).click();
  const link=page.getByRole('link',{name:'Enregistrer quote.pdf'});await link.waitFor();const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);assert.deepEqual(await readFile(await download.path()),Buffer.from('%PDF-1.7\nsynthetic fixture\n%%EOF'));
  assert.equal(await page.getByText('Données d’abonnement indisponibles.',{exact:true}).count(),1);
  await page.getByLabel('Objet',{exact:true}).fill('Question browser');await page.getByLabel('Message',{exact:true}).fill('Message client');await page.getByRole('button',{name:'Envoyer une demande'}).click();await page.getByRole('heading',{name:'Question browser',exact:true}).waitFor();
  sql("update naxa360_ref.business_portal_access set active=false where tenant_id='A' and workspace_id='W' and actor_id='alice'");await page.getByRole('button',{name:'Actualiser'}).click();await page.getByText('Accès indisponible.',{exact:true}).waitFor();assert.equal(await page.getByRole('heading',{name:'Question browser',exact:true}).count(),0);assert.equal(await page.getByRole('link',{name:'Enregistrer quote.pdf'}).count(),0);
 });
 console.log('NAXA360_BUSINESS_BROWSER_PASS '+n);
}finally{await browser.close();server.close()}
