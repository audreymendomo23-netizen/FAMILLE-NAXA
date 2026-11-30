const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');
const data=require('./cases.json');const results=[];const out=process.env.B3_RESULT||'web-results.json';
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('B3_BROWSER_ERROR',e.message)});page.on('console',m=>{if(m.type()==='error')console.error('B3_BROWSER_CONSOLE',m.text())});page.on('response',r=>{if(r.status()>=400)console.error('B3_HTTP',r.status(),r.url())});page.setDefaultTimeout(6000);
 await page.goto('http://127.0.0.1:4173/b3-fixture.html');const root=page.locator('#root section[aria-labelledby="b3-title"]');const form=root.locator('form');
 try{await root.getByRole('heading',{name:'Gouvernance COTIZ',exact:true}).waitFor({timeout:20000});await root.getByTestId('b3-group').selectOption(data.groups[0].id)}catch(e){console.error('B3_STARTUP',await page.locator('body').innerText(),errors);await page.screenshot({path:out+'.png'});throw e}
 await page.waitForFunction(()=>window.__b3.calls.some(c=>c.action==='b3_page_read'));
 await root.locator('article').first().waitFor();
 const writes=()=>page.evaluate(()=>window.__b3.calls.filter(c=>c.action!=='b3_page_read'));
 for(const p of data.cases){await root.getByRole('navigation',{name:'Pages de gouvernance'}).getByRole('button',{name:p.fr,exact:true}).click();
 await root.getByRole('heading',{name:p.fr,exact:true}).waitFor();for(const a of p.actions){
 try{await root.getByTestId('b3-action').selectOption(a.id);
 for(const f of a.fields){const el=form.getByTestId('b3-field-'+f.id);if(f.select){await el.selectOption(f.raw)}else if(f.raw){await el.fill(f.raw)}}
 let before=(await writes()).length;await form.getByRole('button',{name:'Vérifier et confirmer',exact:true}).click();
 await root.getByRole('heading',{name:'Confirmer cette action',exact:true}).waitFor();assert.equal((await writes()).length,before,'no write before confirmation');
 await root.getByRole('button',{name:'Confirmer',exact:true}).click();await root.getByRole('heading',{name:'Réponse du service',exact:true}).waitFor();
 const sent=(await writes()).at(-1);assert.equal((await writes()).length,before+1);assert.equal(sent.action,'b3_'+a.id);assert.equal(sent.payload.group_id,data.groups[0].id);assert.match(sent.id,/^[0-9a-f-]{36}$/);
 for(const f of a.fields){if(f.kind.endsWith('_optional')&&!f.raw)continue;const v=sent.payload[f.id];if(['boolean'].includes(f.kind))assert.equal(v,f.raw==='true');else if(f.kind.startsWith('integer')||f.kind==='number')assert.equal(v,Number(f.raw));else if(f.kind.startsWith('datetime'))assert.equal(v,new Date(f.raw).toISOString());else if(f.kind==='ids'||f.kind==='csv'||f.kind==='ids_optional')assert.deepEqual(v,f.raw.split(',').map(x=>x.trim()).filter(Boolean));else if(f.kind==='handover_items')assert.equal(v[0].old_mandate,data.fixture.mandate[0].id);else if(f.kind==='cash_items')assert.deepEqual(v,[]);else assert.equal(v,f.raw);}
 if(['document_read','certificate_read'].includes(a.id)){const download=page.waitForEvent('download');await root.getByRole('button',{name:'Télécharger le PDF documentaire'}).click();assert.match((await download).suggestedFilename(),/\.pdf$/)}
 results.push({page:p.id,action:a.id,status:'PASS'});console.log('B3_WEB_PASS',p.id,a.id);
 }catch(e){results.push({page:p.id,action:a.id,status:'FAIL',error:String(e).slice(0,1200)});console.error('B3_WEB_FAIL',p.id,a.id,String(e).slice(0,300));await root.getByRole('navigation',{name:'Pages de gouvernance'}).getByRole('button',{name:p.fr,exact:true}).click().catch(()=>{});}
 }} 
 await root.getByRole('navigation',{name:'Pages de gouvernance'}).getByRole('button',{name:'Bulletin de vote',exact:true}).click();
 await form.getByLabel('Scrutin',{exact:true}).selectOption(data.fixture.election[1].id);assert.equal(await form.getByLabel('Choix autorisé',{exact:true}).locator('option').count(),1,'no secret choices');
 await root.getByRole('navigation',{name:'Pages de gouvernance'}).getByRole('button',{name:'COTIZ Trust',exact:true}).click();
 await root.getByTestId('b3-action').selectOption('trust_read');
 await form.getByRole('button',{name:'Vérifier et confirmer'}).click();let before=(await writes()).length;await root.getByRole('button',{name:'Annuler',exact:true}).click();assert.equal((await writes()).length,before);
 await page.evaluate(()=>window.__b3.failNext());await form.getByRole('button',{name:'Vérifier et confirmer'}).click();await root.getByRole('button',{name:'Confirmer',exact:true}).click();await root.getByRole('alert').filter({hasText:'Refus de recette'}).waitFor();const failed=(await writes()).at(-1);
 await root.getByRole('button',{name:'Confirmer',exact:true}).click();await root.getByRole('heading',{name:'Réponse du service'}).waitFor();assert.equal((await writes()).at(-1).id,failed.id,'stable retry ID');
 await root.getByTestId('b3-group').selectOption(data.groups[1].id);await page.waitForFunction(g=>window.__b3.calls.some(c=>c.action==='b3_page_read'&&c.payload.group_id===g),data.groups[1].id);await root.getByRole('navigation',{name:'Pages de gouvernance'}).getByRole('button',{name:'Assemblées et réunions'}).click();assert.equal(await root.getByText('Réunion de recette',{exact:true}).count(),0);
 await page.getByRole('button',{name:'FR/EN',exact:true}).click();await root.getByRole('navigation',{name:'Governance pages'}).getByRole('button',{name:'Assemblies and meetings',exact:true}).waitFor();
 assert.deepEqual(errors,[]);assert.equal(results.filter(x=>x.status==='PASS').length,data.cases.reduce((n,p)=>n+p.actions.length,0));console.log('B3_WEB_15_PAGES_75_ACTIONS_PASS');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.writeFileSync(out,JSON.stringify({scope:'application with synthetic service',results},null,2)));
