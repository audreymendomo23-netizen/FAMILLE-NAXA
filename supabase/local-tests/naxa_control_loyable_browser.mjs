// Existing qualification campaign: isolated HTTP fixtures, never production credentials.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch({headless:true});
try {
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),page=await ctx.newPage();
 const origin='http://127.0.0.1:4176',factor='50000000-0000-4000-8000-000000000001';
 const loginId='LY-ABCDEF123456',secret='Fixture-only-Temporary-Ly7!',app='30000000-0000-4000-8000-000000000001';
 let verified=false,enrolled=false,attempts=0,reference='',deny=false,lookups=0;
 const setupKey='JBSWY3DPEHPK3PXP';
 await page.route('https://idupfjbkwjcavyisxteo.supabase.co/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname,b=req.method()==='POST'?req.postDataJSON():null;
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type','content-type':'application/json'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
  let status=200,data={};
  if(p.endsWith('/token')){verified=false;data={access_token:'fixture-aal1'};}
  else if(p.endsWith('/user'))data={factors:enrolled?[{id:factor,status:'verified',factor_type:'totp'}]:[]};
  else if(p.endsWith('/factors')&&req.method()==='POST'){assert.equal(b.factor_type,'totp');data={id:factor,totp:{secret:setupKey,uri:'otpauth://totp/NAXA%20CONTROL:Fixture?secret='+setupKey+'&issuer=NAXA%20CONTROL'}};}
  else if(p.endsWith('/naxa_control_mfa_enrollment_allowed'))data=true;
  else if(p.endsWith('/challenge'))data={id:factor};
  else if(p.endsWith('/verify')){verified=true;enrolled=true;data={access_token:'fixture-aal2'};}
  else if(p.endsWith('/logout'))data={};
  else if(p.endsWith('/naxa_control_dashboard')){assert.equal(verified,true);data={role:'administrator',applications:[{id:app,display_name:'LOYABLE',code:'loyable',status:'planned'}],accounts:[],organizations:[],decisions:[]};}
  else if(p.endsWith('/naxa-control-loyable-owner')){
   assert.equal(req.headers().authorization,'Bearer fixture-aal2');assert.equal(b.app,'loyable');assert.equal(b.kind,'owner');assert.equal(b.identity_verified,true);assert.equal(b.customer_consent,true);assert.ok(b.identity_note.length>=15);attempts++;reference=b.request_id;
   if(deny)status=403;else data={ok:true,login_id:loginId,temporary_password:secret,require_password_change:true,request_id:reference};
  }else if(p.endsWith('/naxa_control_loyable_owner_status')){assert.equal(req.headers().authorization,'Bearer fixture-aal2');assert.equal(b.p_id,reference);lookups++;data={state:'complete',login_id:loginId};}
  else status=403;
  await route.fulfill({status,headers,body:JSON.stringify(data)});
 });
 async function signIn(){await page.getByLabel('Identifiant').fill('admin@example.invalid');await page.getByLabel('Mot de passe',{exact:true}).fill('Fixture-only-password');await page.getByRole('button',{name:'Se connecter',exact:true}).click();if(!enrolled){await page.getByRole('heading',{name:'Configurer Google Authenticator'}).waitFor();await page.getByText(/Ouvrez Google Authenticator/).waitFor();assert.equal(await page.getByRole('img',{name:'QR code confidentiel de configuration My NAXA'}).isVisible(),true);assert.equal(await page.getByText(/Microsoft Authenticator/).count(),0);}await page.getByLabel('Code de sécurité').fill('123456');assert.equal(await page.getByRole('button',{name:'Créer un compte client',exact:true}).count(),0);await page.getByRole('button',{name:'Vérifier'}).click();await page.getByRole('button',{name:'Créer un compte client',exact:true}).click();assert.equal(await page.getByText(setupKey,{exact:true}).count(),0);}
 async function fill(){await page.getByLabel('Nom du bailleur').fill('Bailleur fixture');await page.getByLabel('Nom de l’organisation').count().then(async n=>{if(n)await page.getByLabel('Nom de l’organisation').fill('Organisation fixture');else await page.getByLabel("Nom de l'organisation").fill('Organisation fixture');});await page.getByLabel('Note de vérification').fill('BITSEKI');await page.getByRole('button',{name:'Créer le compte bailleur'}).click();await page.getByRole('alert').filter({hasText:'Confirmez que vous avez vérifié'}).waitFor();await page.getByLabel('Identité vérifiée',{exact:true}).check();await page.getByRole('button',{name:'Créer le compte bailleur'}).click();await page.getByRole('alert').filter({hasText:'consentement'}).waitFor();await page.getByLabel('Consentement du client obtenu').check();}
 await page.goto(origin+'/');await signIn();
 for(const name of ['Comptes internes','Demandes STAFF','Reporting CRM','Diagnostic abonnements'])assert.equal(await page.getByRole('button',{name,exact:true}).count(),0);
 await fill();await page.getByRole('button',{name:'Créer le compte bailleur'}).click();await page.getByText(secret,{exact:true}).waitFor();assert.equal(attempts,1);
 await page.getByRole('button',{name:"J'ai remis les identifiants — fermer"}).click();assert.equal(await page.getByText(secret,{exact:true}).count(),0);
 deny=true;await fill();await page.getByRole('button',{name:'Créer le compte bailleur'}).click();await page.getByText(/Création non confirmée/).waitFor();await page.getByRole('button',{name:'Créer le compte bailleur'}).click();await page.getByRole('alert').filter({hasText:'précédente doit être vérifiée'}).waitFor();assert.equal(attempts,2);
 await page.getByRole('button',{name:'Vérifier la création'}).click();await page.getByText(/Mot de passe non récupérable/).waitFor();assert.equal(lookups,1);
 await page.getByRole('button',{name:'Déconnexion',exact:true}).click();await signIn();await page.getByText('Vérifier une création précédente',{exact:true}).click();await page.getByLabel('Référence à rapprocher').fill(reference);await page.getByRole('button',{name:'Vérifier la création'}).click();await page.getByText(/Mot de passe non récupérable/).waitFor();assert.equal(lookups,2);assert.equal(await page.getByText(secret,{exact:true}).count(),0);
 console.log('LOYABLE_ADMIN_BROWSER_PASS: MFA gate, limited release, consent, secret handoff, failure reconciliation');
} finally {await browser.close();}
