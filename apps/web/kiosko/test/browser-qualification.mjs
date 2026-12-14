import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:360,height:800}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('BROWSER_PAGE_ERROR',e.message)});
 await page.goto('http://127.0.0.1:4173/test/browser-fixture.html');
 const treasury=page.getByRole('region',{name:'Opérations de trésorerie',exact:true});
 const business=page.locator('section.k-panel').filter({has:page.getByRole('heading',{name:'Gestion métier',exact:true})});
 await page.waitForFunction(()=>document.querySelector('[aria-label="Opérations de trésorerie"]')?.getAttribute('aria-busy')==='false');
 await business.getByText('Liste chargée.',{exact:true}).waitFor();
 await treasury.getByRole('textbox',{name:'Montant FCFA',exact:true}).fill('500');
 assert.equal(await treasury.getByRole('textbox',{name:'Montant FCFA',exact:true}).inputValue(),'500');
 await treasury.getByRole('button',{name:'Dépôt',exact:true}).click();
 const treasuryRetry=()=>treasury.getByRole('button',{name:'Reprendre la même demande',exact:true});
 const businessRetry=()=>business.getByRole('button',{name:'Reprendre la même demande',exact:true});
 try{await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('kiosko-browser-synthetic')||'{}').version===1);await treasuryRetry().waitFor();await treasuryRetry().and(page.locator(':enabled')).waitFor();assert.equal(await page.evaluate(()=>Object.keys(JSON.parse(sessionStorage.getItem('kiosko-browser-synthetic')).journal).length),1)}catch(e){console.error('TREASURY_RECOVERY_DIAGNOSTICS',await treasury.innerText(),await page.evaluate(()=>JSON.parse(sessionStorage.getItem('kiosko-browser-synthetic')||'null')));throw e}
 await page.reload();await treasuryRetry().click();await page.getByText('Opération déclarative enregistrée. Aucun paiement opérateur confirmé.',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('kiosko-browser-synthetic')).version),1);
 await page.getByRole('button',{name:'Fournisseurs',exact:true}).click();await page.getByRole('textbox',{name:'Nom',exact:true}).fill('Synthetic Supplier');await page.getByRole('button',{name:'Créer un fournisseur',exact:true}).click();
 await page.waitForFunction(()=>Object.keys(JSON.parse(sessionStorage.getItem('kiosko-browser-synthetic')||'{}').suppliers||{}).length===1);await businessRetry().waitFor();await businessRetry().and(page.locator(':enabled')).waitFor();await page.reload();await businessRetry().click();await page.locator('.k-records article').filter({hasText:'Synthetic Supplier'}).waitFor();assert.equal(await page.locator('.k-records article').filter({hasText:'Synthetic Supplier'}).count(),1);await businessRetry().waitFor({state:'hidden'});
 assert.equal(await page.evaluate(()=>Object.keys(JSON.parse(sessionStorage.getItem('kiosko-browser-synthetic')).suppliers).length),1);
 for(const width of [360,768,1280]){await page.setViewportSize({width,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width)}
 assert.deepEqual(errors,[]);console.log('PASS Chromium IndexedDB reload/replay cash and supplier, responsive 360/768/1280, synthetic server');
 await page.goto('http://127.0.0.1:4173/test/support-fixture.html');
 const client=page.getByRole('region',{name:'Client',exact:true}),agent=page.getByRole('region',{name:'Agent',exact:true});
 await client.getByRole('button',{name:'Historique du ticket'}).click();
 const c=client.getByRole('region',{name:'Conversation d’assistance'});await c.getByRole('textbox',{name:'Message',exact:true}).fill('Diagnostic client');
 await c.getByLabel('Pièce jointe texte (.txt, 4 Ko maximum)').setInputFiles({name:'trace.txt',mimeType:'text/plain',buffer:Buffer.from('Trace synthétique')});
 await c.getByText('trace.txt',{exact:false}).waitFor();await c.getByRole('button',{name:'Envoyer le message',exact:true}).click();await c.getByText('Message enregistré.',{exact:true}).waitFor();
 const ticketSelect=agent.getByRole('combobox',{name:'Ticket',exact:true});
 try{
  await agent.getByRole('heading',{name:'Console d’assistance',exact:true}).waitFor();
  await ticketSelect.getByRole('option',{name:'Ticket synthétique · Ouvert',exact:true}).waitFor({state:'attached'});
  await ticketSelect.and(page.locator(':enabled')).waitFor();
  await ticketSelect.selectOption({label:'Ticket synthétique · Ouvert'});
  assert.equal(await ticketSelect.inputValue(),'11111111-1111-4111-8111-000000000006');
 }catch(e){console.error('SUPPORT_AGENT_DIAGNOSTICS',await agent.innerText(),await agent.locator('select').evaluateAll(xs=>xs.map(x=>({name:x.getAttribute('aria-label'),disabled:x.disabled,options:[...x.options].map(o=>o.text)}))),errors);throw e}
 const a=agent.getByRole('region',{name:'Conversation d’assistance'});await a.getByRole('button',{name:'Actualiser la conversation'}).click();await a.getByText('Diagnostic client',{exact:true}).waitFor();await a.getByRole('button',{name:'Lire trace.txt'}).click();await a.getByText('Trace synthétique',{exact:true}).waitFor();
 await a.getByRole('textbox',{name:'Message',exact:true}).fill('Réponse agent');await a.getByRole('button',{name:'Envoyer le message',exact:true}).click();await a.getByText('Message enregistré.',{exact:true}).waitFor();
 await c.getByRole('button',{name:'Actualiser la conversation'}).click();await c.getByText('Réponse agent',{exact:true}).waitFor();
 await agent.getByRole('combobox',{name:'Nouvel état',exact:true}).selectOption('in_progress');await agent.getByLabel('Motif visible par le demandeur').fill('Diagnostic en cours');await agent.getByRole('button',{name:'Enregistrer la décision'}).click();await agent.getByText('Décision enregistrée.',{exact:true}).waitFor();
 await agent.getByRole('combobox',{name:'Nouvel état',exact:true}).selectOption('resolved');await agent.getByLabel('Motif visible par le demandeur').fill('Diagnostic résolu');await agent.getByRole('button',{name:'Enregistrer la décision'}).click();await agent.getByText('Décision enregistrée.',{exact:true}).waitFor();
 await client.getByRole('button',{name:'Actualiser côté client'}).click();await client.getByRole('button',{name:'Fermer ce ticket résolu'}).click();await client.getByText('Ticket fermé.',{exact:true}).waitFor();assert.equal(await c.getByRole('button',{name:'Envoyer le message',exact:true}).count(),0);
 assert.deepEqual(errors,[]);console.log('PASS Chromium support conversation, inert file, agent transition and customer closure on synthetic fixture');

}finally{await browser.close()}
