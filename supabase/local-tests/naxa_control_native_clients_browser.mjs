import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch({headless:true,...(process.env.CONTROL_TEST_CHROMIUM?{executablePath:process.env.CONTROL_TEST_CHROMIUM}:{})});
const origin='http://127.0.0.1:4178';
const factor='30000000-0000-4000-8000-000000000099';
try{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const page=await context.newPage();
 const events=[];
 let loseZippleReply=false;
 await page.route('https://idupfjbkwjcavyisxteo.supabase.co/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS',
   'access-control-allow-headers':'authorization,apikey,content-type','content-type':'application/json'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  const body=req.method()==='POST'?req.postDataJSON():null;
  let data,status=200;
  if(path.endsWith('/token'))data={access_token:'fixture-aal1'};
  else if(path.endsWith('/user'))data={factors:[{id:factor,factor_type:'totp',status:'verified'}]};
  else if(path.endsWith('/naxa_control_mfa_enrollment_allowed'))data=true;
  else if(path.endsWith('/challenge'))data={id:factor};
  else if(path.endsWith('/verify'))data={access_token:'fixture-aal2'};
  else if(path.endsWith('/naxa_control_dashboard'))data={role:'administrator',applications:[],accounts:[],organizations:[],decisions:[]};
  else if(path.endsWith('/naxa_control_loyable_password_allowed')){assert.equal(req.headers().authorization,'Bearer fixture-aal2');data=false;}
  else if(path.endsWith('/naxa-control-client-provision')){
   assert.equal(req.headers().authorization,'Bearer fixture-aal2');
   events.push(body);
   if(body.action==='capabilities')data={ok:true,applications:[{code:'naxa-services'},{code:'bootik'},{code:'zipple'},{code:'grillad',identity:'alias'}]};
   else if(body.action==='create'&&body.app==='naxa-services')data={ok:true,status:'onboarding_required',
    login_id:'NS-ABCD1234EF01',temporary_password:'Fixture-only-password!',require_password_change:true,request_id:body.request_id};
   else if(body.action==='create'&&body.app==='bootik'){
    assert.equal(body.owner,'Gérant de recette');
    assert.equal(body.universe,'retailer');
    assert.equal(body.profile,'boutique');
    data={ok:true,status:'onboarding_required',login_id:'bk-fixture',temporary_password:'Fixture-bootik-provisional!',require_password_change:true,request_id:body.request_id};
   }
   else if(body.action==='create'&&body.app==='zipple'){
    if(loseZippleReply){loseZippleReply=false;status=403;data={ok:false};}
    else data={ok:true,status:'staged',login_id:'zp-fixture',temporary_password:'Fixture-zipple-provisional!',require_password_change:true,request_id:body.request_id};
   }
   else if(body.action==='create'&&body.app==='grillad'){
    assert.equal(Object.hasOwn(body,'password'),false);
    data={ok:true,status:'billing_only',login_id:'gr-fixture',temporary_password:'Fixture-grillad-provisional!',require_password_change:true,request_id:body.request_id};
   }
   else data={ok:true,status:'reserved'};
  }else if(path.endsWith('/logout'))data={};
  else assert.fail('Unexpected application route '+path);
  await route.fulfill({status,headers,body:JSON.stringify(data)});
 });
 await page.goto(origin+'/?workspace=clients');
 await page.getByLabel('Identifiant').fill('fixture@example.invalid');
 await page.getByLabel('Mot de passe',{exact:true}).fill('fixture-password');
 await page.getByRole('button',{name:'Se connecter',exact:true}).click();
 await page.getByRole('heading',{name:'Vérification de sécurité',exact:true}).waitFor();
 assert.equal(events.length,0);
 await page.getByLabel('Code de sécurité',{exact:true}).fill('123456');
 await page.getByRole('button',{name:'Vérifier',exact:true}).click();
 await page.getByRole('heading',{name:'Création de comptes clients'}).waitFor();
 await page.getByLabel('Application').waitFor();
 assert.deepEqual(await page.getByLabel('Application').locator('option').allTextContents(),['NAXA Services','BOOTIK','ZIPPLE','GrillaD']);
 const completeForm=async()=>{
  await page.getByLabel('Identité vérifiée').check();
  await page.getByLabel('Accord du client obtenu').check();
  await page.getByRole('button',{name:'Créer le compte client',exact:true}).click();
 };
 await page.getByLabel('Nom du promoteur').fill('Promoteur de recette');
 await page.getByLabel('Organisation',{exact:true}).fill('Organisation de recette');
 await completeForm();
 await page.getByRole('heading',{name:'Compte NAXA Services créé'}).waitFor();
 await page.getByText('Fixture-only-password!',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Fermer le reçu'}).click();
 assert.equal(await page.getByText('Fixture-only-password!',{exact:true}).count(),0);
 await page.getByLabel('Application').selectOption('bootik');
 await page.getByLabel('Nom du promoteur').fill('Gérant de recette');
 await page.getByLabel('Organisation',{exact:true}).fill('Commerce de recette');
 await page.getByLabel('Premier site').fill('Boutique de recette');
 await page.getByLabel('Première activité').fill('Distribution alimentaire');
 await completeForm();
 await page.getByRole('heading',{name:'Compte BOOTIK créé'}).waitFor();
 await page.getByText('bk-fixture',{exact:true}).waitFor();
 await page.getByText('Fixture-bootik-provisional!',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Fermer le reçu'}).click();
 assert.equal(await page.getByText('Fixture-bootik-provisional!',{exact:true}).count(),0);
 await page.getByLabel('Application').selectOption('zipple');
 await page.getByLabel('Organisation',{exact:true}).fill('Restaurant positif de recette');
 await page.getByLabel('Premier site').fill('Site positif de recette');
 await completeForm();
 await page.getByRole('heading',{name:'Compte ZIPPLE créé'}).waitFor();
 await page.getByText('zp-fixture',{exact:true}).waitFor();
 await page.getByText('Fixture-zipple-provisional!',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Fermer le reçu'}).click();
 assert.equal(await page.getByText('Fixture-zipple-provisional!',{exact:true}).count(),0);
 loseZippleReply=true;
 await page.getByLabel('Organisation',{exact:true}).fill('Autre restaurant de recette');
 await page.getByLabel('Premier site').fill('Site de recette');
 await completeForm();
 await page.getByRole('alert').filter({hasText:'Création non confirmée'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Créer le compte client',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Vérifier',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Demande enregistrée'}).waitFor();
 const zippleCreates=events.filter(value=>value.action==='create'&&value.app==='zipple');
 assert.equal(zippleCreates.length,2);
 assert.notEqual(zippleCreates[0].request_id,zippleCreates[1].request_id);
 assert.equal(events.filter(value=>value.action==='status'&&value.request_id===zippleCreates[1].request_id).length,1);
 await page.getByLabel('Application').selectOption('grillad');
 await page.getByLabel('Organisation',{exact:true}).fill('GrillaD de recette');
 await page.getByLabel('Premier site').fill('Site de recette');
 await page.getByLabel('Téléphone international').fill('+237600000000');
 assert.equal(await page.getByLabel('Mot de passe initial',{exact:true}).count(),0);
 assert.equal(await page.getByLabel('Confirmer le mot de passe',{exact:true}).count(),0);
 await completeForm();
 await page.getByRole('heading',{name:'Compte GrillaD créé'}).waitFor();
 await page.getByText('Fixture-grillad-provisional!',{exact:true}).waitFor();
 await page.getByText('gr-fixture',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Fermer le reçu'}).click();
 assert.equal(await page.getByText('Fixture-grillad-provisional!',{exact:true}).count(),0);
 console.log('CONTROL_NATIVE_CLIENT_BROWSER_PASS: AAL2, available products, one-time handoff, reconciliation without replay, server-generated GrillaD alias password');
}finally{await browser.close();}
