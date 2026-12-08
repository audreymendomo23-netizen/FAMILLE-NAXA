import {test,expect} from '@playwright/test';
test('central first-use form rejects mismatch, sends exact request without authorization, and returns to login',async({page})=>{
 const calls:any[]=[];const capabilities:any[]=[];
 const endpoint='https://fixture-grillad.supabase.co/functions/v1/grillad';
 await page.route(endpoint,async route=>{
  const req=route.request();
  const cors={'access-control-allow-origin':'*','access-control-allow-headers':'apikey,content-type,authorization','access-control-allow-methods':'POST,OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers:cors});return;}
  const body=req.postDataJSON(),auth=req.headers()['authorization']??null;
  if(body.action==='identity_v2_capability'){
   capabilities.push({body,auth});
   await route.fulfill({status:200,headers:cors,json:{result:{enabled:false}}});return;
  }
  calls.push({body,auth});
  await route.fulfill({status:200,headers:cors,json:{result:{state:'complete'}}});
 });
 await page.goto('/');
 await page.getByRole('combobox',{name:'Langue'}).selectOption('fr');
 await page.getByRole('button',{name:'Première connexion — compte My NAXA',exact:true}).click();
 const form=page.locator('form[data-auth-stage="first_use"]');
 await expect(form).toBeVisible();
 const fill=async(confirm:string)=>{
  await form.locator('[name=phone]').fill('gr-20000000000040008000');
  await form.locator('[name=password]').fill('FixtureTemp-12345!');
  await form.locator('[name=new_password]').fill('Naxa2027');
  await form.locator('[name=confirm]').fill(confirm);
 };
 await fill('WrongConfirm-123!');
 await form.getByRole('button',{name:'Enregistrer le nouveau mot de passe'}).click();
 await expect(page.getByRole('status')).toContainText('Les mots de passe ne correspondent pas.');
 expect(calls).toHaveLength(0);
 await expect.poll(()=>capabilities).toEqual([{body:{action:'identity_v2_capability'},auth:null}]);
 await fill('Naxa2027');
 await form.getByRole('button',{name:'Enregistrer le nouveau mot de passe'}).click();
 await expect(page.locator('form[data-auth-stage="login"]')).toBeVisible();
 expect(calls).toEqual([{body:{action:'first_use',phone:'gr-20000000000040008000',password:'FixtureTemp-12345!',new_password:'Naxa2027'},auth:null}]);
 await expect(page.locator('form[data-auth-stage="login"] [name=password]')).toHaveValue('');
 await expect(page.getByRole('button',{name:'Première connexion avec invitation'})).toBeVisible();
});

test('sign-in with server-confirmed provisional credentials opens setup and keeps only identifier',async({page})=>{
 const endpoint='https://fixture-grillad.supabase.co/functions/v1/grillad';
 await page.route(endpoint,async route=>{
  const req=route.request(),cors={'access-control-allow-origin':'*','access-control-allow-headers':'apikey,content-type,authorization','access-control-allow-methods':'POST,OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers:cors});return}
  const body=req.postDataJSON();
  if(body.action==='identity_v2_capability'){
   expect(body).toEqual({action:'identity_v2_capability'});expect(req.headers()['authorization']).toBeUndefined();
   await route.fulfill({status:200,headers:cors,json:{result:{enabled:false}}});return;
  }
  if(body.action==='login'){await route.fulfill({status:403,headers:cors,json:{error:'ACCOUNT_SETUP_REQUIRED'}});return}
  await route.fulfill({status:503,headers:cors,json:{error:'SERVICE_UNAVAILABLE'}});
 });
 await page.goto('/');
 await page.getByRole('combobox',{name:'Langue'}).selectOption('fr');
 const login=page.locator('form[data-auth-stage="login"]');
 await login.locator('[name=phone]').fill('gr-20000000000040008000');
 await login.locator('[name=password]').fill('FixtureTemp-12345!');
 await login.getByRole('button',{name:'Se connecter',exact:true}).click();
 const setup=page.locator('form[data-auth-stage="first_use"]');
 await expect(setup).toBeVisible();
 await expect(setup.locator('[name=phone]')).toHaveValue('gr-20000000000040008000');
 await expect(setup.locator('[name=password]')).toHaveValue('');
 await setup.locator('[name=password]').fill('FixtureTemp-12345!');
 await setup.locator('[name=new_password]').fill('Naxa2027');
 await setup.locator('[name=confirm]').fill('Naxa2027');
 await setup.getByRole('button',{name:'Enregistrer le nouveau mot de passe'}).click();
 await expect(page.getByRole('status')).toContainText('Service de connexion indisponible');
 await expect(setup.locator('[name=password]')).toHaveValue('');
 await expect(setup).toBeVisible();
});

test('readable alias first-use is gated and preserves legacy behavior',async({page})=>{
 const calls:any[]=[];const capabilities:any[]=[];const endpoint='https://fixture-grillad.supabase.co/functions/v1/grillad';
 const enabled=process.env.VITE_GRILLAD_READABLE_LOGIN==='true';
 await page.route(endpoint,async route=>{
  const req=route.request(),cors={'access-control-allow-origin':'*','access-control-allow-headers':'apikey,content-type,authorization','access-control-allow-methods':'POST,OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers:cors});return}
  const body=req.postDataJSON();
  if(body.action==='identity_v2_capability'){
   capabilities.push({body,auth:req.headers()['authorization']??null});
   await route.fulfill({status:200,headers:cors,json:{result:{enabled:false}}});return;
  }
  calls.push(body);
  if(body.action==='login'){await route.fulfill({status:403,headers:cors,json:{error:'ACCOUNT_SETUP_REQUIRED'}});return}
  await route.fulfill({status:200,headers:cors,json:{result:{state:'complete'}}});
 });
 await page.goto('/');await page.getByRole('combobox',{name:'Langue'}).selectOption('fr');
 await expect.poll(()=>capabilities).toEqual([{body:{action:'identity_v2_capability'},auth:null}]);
 if(enabled){
  const login=page.locator('form[data-auth-stage="login"]');
  await login.locator('[name=phone]').fill('gr-mendomo-2');await login.locator('[name=password]').fill('FixtureTemp-12345!');await login.getByRole('button',{name:'Se connecter',exact:true}).click();
  await expect(page.locator('form[data-auth-stage="first_use"]')).toBeVisible();
 }else await page.getByRole('button',{name:'Première connexion — compte My NAXA',exact:true}).click();
 const setup=page.locator('form[data-auth-stage="first_use"]');
 await setup.locator('[name=phone]').fill(' gr-mendomo-2 ');await setup.locator('[name=password]').fill('FixtureTemp-12345!');await setup.locator('[name=new_password]').fill('Naxa2027');await setup.locator('[name=confirm]').fill('Naxa2027');await setup.getByRole('button',{name:'Enregistrer le nouveau mot de passe'}).click();
 if(enabled){await expect(page.locator('form[data-auth-stage="login"]')).toBeVisible();expect(calls.filter(x=>x.action==='first_use')).toEqual([{action:'first_use',phone:'GR-MENDOMO-2',password:'FixtureTemp-12345!',new_password:'Naxa2027'}]);}
 else{await expect(page.getByRole('status')).toContainText('Vérifiez votre identifiant My NAXA.');expect(calls).toHaveLength(0)}
});
