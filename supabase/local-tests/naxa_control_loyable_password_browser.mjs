import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const ctx=await browser.newContext({viewport,serviceWorkers:'block'}),page=await ctx.newPage();const origin='http://127.0.0.1:4177';let calls=0,reference='',lookups=0;let loginMode='invalid',logouts=0;
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://idupfjbkwjcavyisxteo.supabase.co/**',async route=>{
   const req=route.request(),p=new URL(req.url()).pathname;
   const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type','content-type':'application/json'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   let data,status=200;const b=req.method()==='POST'?req.postDataJSON():null;
   if(p.endsWith('/token')){
    if(loginMode==='invalid'){status=400;data={error_code:'invalid_credentials',msg:'Internal details'};}
    else if(loginMode==='limited'){status=429;data={};}
    else data={access_token:'fixture-aal1'};
   }
   else if(p.endsWith('/naxa_control_loyable_password_allowed')){
    if(loginMode==='unavailable'){status=503;data={};}
    else data=loginMode!=='forbidden';
   }
   else if(p.endsWith('/naxa-control-loyable-owner')){assert.equal(req.headers().authorization,'Bearer fixture-aal1');assert.equal(b.app,'loyable');assert.equal(b.identity_verified,true);assert.equal(b.customer_consent,true);assert.ok(b.identity_note.length>=15&&b.identity_note.length<=500);calls++;reference=b.request_id;data={ok:true,login_id:'LY-ABCDEF123456',temporary_password:'Fixture-only-Temporary-Ly7!',require_password_change:true,request_id:reference};}
   else if(p.endsWith('/naxa_control_loyable_owner_status')){lookups++;assert.equal(b.p_id,reference);data={state:'complete',login_id:'LY-ABCDEF123456'};}
   else if(p.endsWith('/logout')){logouts++;data={};}
   else{errors.push('Unexpected request '+p);status=403;data={};}
   await route.fulfill({status,headers,body:JSON.stringify(data)});
  });
  await page.goto(origin+(process.env.CONTROL_STAFF_DEFAULT==='true'?'/?workspace=loyable':'/'));
  if(process.env.CONTROL_DUAL_WORKSPACE==='true'){const staff=page.getByRole('link',{name:'Espace STAFF',exact:true});await staff.waitFor();assert.equal(await staff.getAttribute('href'),'?workspace=staff');}
  await page.getByLabel('Identifiant').fill('admin@example.invalid');
  const signIn=async()=>{await page.getByLabel('Mot de passe',{exact:true}).fill('Fixture-password');await page.getByRole('button',{name:'Se connecter',exact:true}).click();};
  for(const [mode,message] of [
   ['invalid','Adresse professionnelle ou mot de passe incorrect.'],
   ['limited',/Trop de tentatives/],
   ['forbidden',/Cette session ne permet pas de créer des comptes LOYABLE/],
   ['unavailable',/Le service de connexion est indisponible/],
  ]){
   loginMode=mode;
   await signIn();
   await page.getByRole('status').filter({hasText:message}).waitFor();
   assert.equal(await page.getByText('Internal details',{exact:true}).count(),0);
  }
  assert.equal(logouts,2);
  loginMode='allowed';
  await signIn();
  await page.getByRole('heading',{name:'Création de comptes clients',exact:true}).waitFor();assert.equal(await page.getByText('Code de sécurité',{exact:true}).count(),0);
  const create=page.getByRole('button',{name:'Créer le compte bailleur'});await create.click();await page.getByRole('alert').filter({hasText:'nom du bailleur'}).waitFor();
  await page.getByLabel('Nom du bailleur').fill('Bailleur test');await page.getByLabel("Nom de l'organisation").fill('Organisation test');
  await page.getByLabel('Identité vérifiée',{exact:true}).check();await page.getByLabel('Consentement du client obtenu').check();
  await create.click();await page.getByText('Fixture-only-Temporary-Ly7!',{exact:true}).waitFor();assert.equal(calls,1);
  await page.getByRole('button',{name:"J'ai remis les identifiants — fermer"}).click();
  await page.getByText('Vérifier une création précédente',{exact:true}).click();await page.getByLabel('Référence à rapprocher').fill('KKKKK');await page.getByRole('button',{name:'Vérifier la création'}).click();await page.getByRole('alert').filter({hasText:'36 caractères'}).waitFor();assert.equal(lookups,0);
  await page.getByLabel('Référence à rapprocher').fill(reference);await page.getByRole('button',{name:'Vérifier la création'}).click();await page.getByText(/Mot de passe non récupérable/).waitFor();assert.equal(lookups,1);
  assert.deepEqual(errors,[]);await ctx.close();
 }
 console.log('LOYABLE_PASSWORD_BROWSER_PASS: desktop/mobile, login diagnostics, no MFA, empty validation, optional note, creation, invalid reference and reconciliation');
}finally{await browser.close();}
