import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch({headless:true});
const origin='http://127.0.0.1:4182';
const appId='30000000-0000-4000-8000-000000000001';
const baseProfile={display_name:'Collaborateur synthétique',email:'fixture@example.invalid',access_free:true,region_code:'CE',territory:null,applications:['ZIPPLE'],phone:null,whatsapp:null,language:'fr',optional_reminders:true};
const expectations={
 administrator:['Demandes STAFF','Accès STAFF','Comptes internes','Objectifs commerciaux','Reporting CRM','Compliance','Profil'],
 commercial:['Mes objectifs','Reporting CRM','Compliance','Portefeuille clients','Profil'],
 technical:['Mes applications','Profil'],
 brand_ambassador:['Mes applications','Profil'],
};
try{
 for(const role of ['administrator','commercial','technical','brand_ambassador','finance','support']){
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
  try{
   const page=await context.newPage();
   let profile={...baseProfile},writes=0,profileReads=0;
   const token='e30.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture';
   await page.route('https://idupfjbkwjcavyisxteo.supabase.co/**',async route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type','content-type':'application/json'};
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    let data={},status=200;
    if(path.endsWith('/token'))data={access_token:token};
    else if(path.endsWith('/naxa_control_password_status'))data={state:'ready',mfa_required:false};
    else if(path.endsWith('/naxa_control_session_allowed'))data=true;
    else if(path.endsWith('/naxa_control_dashboard'))data={role,applications:[{id:appId,display_name:'ZIPPLE',code:'zipple',status:'active'}],accounts:[],organizations:[],decisions:[]};
    else if(path.endsWith('/naxa_control_profile_get')){profileReads++;data=profile;}
    else if(path.endsWith('/naxa_control_profile_update')){writes++;const b=req.postDataJSON();profile={...profile,language:b.p_language,optional_reminders:b.p_reminders??b.p_optional_reminders??true};data=profile;}
    else if(path.endsWith('/logout'))data={};
    else status=403;
    await route.fulfill({status,headers,body:JSON.stringify(data)});
   });
   await page.goto(origin+'/?workspace=staff');
   await page.getByLabel('Identifiant').fill(role+'@example.invalid');
   await page.getByLabel('Mot de passe',{exact:true}).fill('Synthetic-only-123');
   await page.getByRole('button',{name:'Se connecter',exact:true}).click();
   if(!Object.hasOwn(expectations,role)){
    await page.getByText('Accès refusé ou service indisponible.',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Profil',exact:true}).count(),0);
    assert.equal(profileReads,0);
    console.log('MY_NAXA_STAFF_ROLE_BLOCKED_AS_DESIGNED '+role);
    continue;
   }
   await page.getByRole('button',{name:'Déconnexion',exact:true}).waitFor();
   for(const label of expectations[role])await page.getByRole('button',{name:label,exact:true}).waitFor();
   if(role!=='administrator')for(const label of ['Demandes STAFF','Accès STAFF','Comptes internes','Créer un compte client'])assert.equal(await page.getByRole('button',{name:label,exact:true}).count(),0);
   if(role==='technical'||role==='brand_ambassador')for(const label of ['Reporting CRM','Compliance'])assert.equal(await page.getByRole('button',{name:label,exact:true}).count(),0);
   await page.getByRole('button',{name:'Profil',exact:true}).click();
   await page.getByRole('heading',{name:'Mon profil',exact:true}).waitFor();
   await page.getByText('Collaborateur synthétique',{exact:true}).waitFor();
   await page.getByText(/Authentification par identifiant professionnel et mot de passe/).waitFor();
   assert.equal(await page.getByText(/vérification TOTP/).count(),0);
   await page.getByLabel('Langue préférée').selectOption('en');
   await page.getByRole('button',{name:'Enregistrer les préférences',exact:true}).click();
   await page.getByText('Préférences enregistrées.',{exact:true}).waitFor();
   assert.equal(writes,1);
   await page.reload();
   await page.getByRole('button',{name:'Profil',exact:true}).click();
   await page.getByLabel('Langue préférée').waitFor();
   assert.equal(await page.getByLabel('Langue préférée').inputValue(),'en');
   assert.ok(profileReads>=2);
   console.log('MY_NAXA_STAFF_ROLE_PROFILE_PASS '+role);
  }finally{await context.close()}
 }
 console.log('MY_NAXA_STAFF_ROLE_MATRIX_UI_PASS');
}finally{await browser.close()}
