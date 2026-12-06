import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch({headless:true});
const origin='http://127.0.0.1:4182';
try{
 const ctx=await browser.newContext({serviceWorkers:'block'}),page=await ctx.newPage();
 let authorized=true,created=0,nativeCreates=0,requestId='',nativeDelay=true,releaseNative;const nativeGate=new Promise(resolve=>{releaseNative=resolve});
 const token='e30.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture';
 await page.route('https://idupfjbkwjcavyisxteo.supabase.co/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname;
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type','content-type':'application/json'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  let data={},status=200;
  if(p.endsWith('/token'))data={access_token:token};
  else if(p.endsWith('/naxa_control_password_status'))data={state:'ready',mfa_required:false};
  else if(p.endsWith('/naxa_control_session_allowed'))data=true;
  else if(p.endsWith('/naxa_control_dashboard'))data={role:'administrator',applications:[],accounts:[],organizations:[],decisions:[]};
  else if(p.endsWith('/naxa_control_loyable_password_allowed'))data=authorized;
  else if(p.endsWith('/naxa-control-client-provision')){
   const b=req.postDataJSON();if(b.action!=='capabilities')nativeCreates++;else if(nativeDelay)await nativeGate;
   data={ok:true,applications:[{code:'grillad',identity:'alias'},{code:'zipple'}]};
  }else if(p.endsWith('/naxa-control-loyable-owner')){
   const b=req.postDataJSON();assert.equal(b.app,'loyable');assert.equal(b.kind,'owner');assert.equal(b.name,'Bailleur synthétique');assert.equal(b.organization,'Organisation synthétique');assert.equal(b.identity_verified,true);assert.equal(b.customer_consent,true);assert.equal(Object.hasOwn(b,'site'),false);created++;requestId=b.request_id;
   data={ok:true,login_id:'LY-0123456789AB',temporary_password:'Synthetic-only-123!',require_password_change:true,request_id:requestId};
  }else if(p.endsWith('/naxa_control_loyable_owner_status')){
   assert.equal(req.postDataJSON().p_id,requestId);data={state:'complete',login_id:'LY-0123456789AB'};
  }else if(p.endsWith('/logout'))data={};
  else status=403;
  await route.fulfill({status,headers,body:JSON.stringify(data)});
 });
 await page.goto(origin+'/?workspace=staff');
 await page.getByLabel('Identifiant').fill('admin@example.invalid');
 await page.getByLabel('Mot de passe',{exact:true}).fill('Synthetic-only-123');
 await page.getByRole('button',{name:'Se connecter',exact:true}).click();
 await page.getByRole('button',{name:'Créer un compte client',exact:true}).click();
 const panel=page.getByRole('region',{name:'Création unifiée de comptes clients',exact:true});
 await panel.getByRole('heading',{name:'Création de comptes clients',exact:true}).waitFor();
 const selector=panel.getByLabel('Application',{exact:true});
 await selector.locator('option[value=loyable]').waitFor({state:'attached'});
 assert.equal(await selector.locator('option[value=zipple]').count(),0,'LOYABLE must resolve before the unrelated adapter');
 nativeDelay=false;releaseNative();
 await selector.locator('option[value=zipple]').waitFor({state:'attached'});
 assert.equal(await selector.locator('option[value=grillad]').count(),1);
 await selector.selectOption('loyable');
 await panel.getByLabel('Nom du bailleur').fill('Bailleur synthétique');
 await panel.getByLabel('Organisation',{exact:true}).fill('Organisation synthétique');
 assert.equal(await panel.getByLabel('Premier site').count(),0);
 await panel.getByLabel('Identité vérifiée',{exact:true}).check();
 await panel.getByLabel('Accord du client obtenu',{exact:true}).check();
 await panel.getByRole('button',{name:'Créer le compte bailleur'}).click();
 await panel.getByRole('heading',{name:'Compte LOYABLE créé'}).waitFor();
 assert.equal(created,1);assert.equal(nativeCreates,0);assert.equal(await selector.isDisabled(),true);
 await panel.getByRole('button',{name:'Fermer le reçu',exact:true}).click();
 await panel.getByText('Vérifier une création précédente',{exact:true}).click();
 await panel.getByRole('button',{name:'Vérifier',exact:true}).click();
 await panel.getByText('Création confirmée. Aucun mot de passe déjà émis ne peut être récupéré ici.').waitFor();
 authorized=false;
 const deniedCapability=page.waitForResponse(r=>r.url().endsWith('/naxa_control_loyable_password_allowed')&&r.request().method()==='POST');
 await page.reload();
 await page.getByRole('button',{name:'Créer un compte client',exact:true}).click();
 await deniedCapability;
 await panel.getByLabel('Application',{exact:true}).locator('option[value=zipple]').waitFor({state:'attached'});
 assert.equal(await panel.getByLabel('Application',{exact:true}).locator('option[value=loyable]').count(),0);
 assert.equal(created,1);console.log('MY_NAXA_LOYABLE_UNIFIED_CREATION_PASS');
}finally{await browser.close()}
