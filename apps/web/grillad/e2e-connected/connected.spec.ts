import {test,expect} from '@playwright/test';
const org='12345678-1234-1234-1234-123456789abc',site='12345678-1234-1234-1234-123456789abd',item='12345678-1234-1234-1234-123456789abe';
test('connected client uses server scope and retries identical event after ambiguous response',async({page})=>{
 let sale=false,attempts:string[]=[];
 await page.route('https://grillad-fixture.supabase.co/functions/v1/grillad',async route=>{
  const req=route.request();const headers={'Access-Control-Allow-Origin':'http://127.0.0.1:4181','Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  const b=req.postDataJSON();let result:any;
  if(b.action==='identity_v2_capability'){expect(b).toEqual({action:'identity_v2_capability'});expect(req.headers().authorization).toBeUndefined();result={enabled:false};}
  else if(b.action==='login'){expect(b.platform).toBe('web');result={user_id:org,access:'fixture-access',refresh:'fixture-refresh',sites:[{org,site,name:'Point test',organization:'Test',role:'owner'}]}}
  else {expect(req.headers()['authorization']).toBe('Bearer fixture-access');if(b.action==='snapshot'){expect(b.org).toBe(org);expect(b.site).toBe(site);result={role:'owner',items:[{id:item,name:'Poulet test',family:'Poulet',price:1000,remaining:sale?3:5}],sales:sale?[{id:'fixture-sale',item,qty:2,total:2000,cancelled:false}]:[],finance:{ca:sale?2000:0,sales_count:sale?1:0,cost:sale?800:0,charges:0},cash:{id:'cash',expected:sale?2000:0},generated_at:'test',from:b.from,to:b.to}}
  else if(b.action==='organization_preference_get'){expect(b).toEqual({action:'organization_preference_get',org,site});result={mode:null,revision:0};}
  else if(b.action==='attendance_status')result={enabled:false,history:[]};else if(b.action==='notice_feed')result={items:[],preferences:{}};else if(b.action==='daily_list')result=[];else if(b.action==='connect_list')result={available:false,orders:[]};else if(b.action==='security_list')result={available:false,cameras:[],incidents:[]};else if(b.action==='pilotage_status')result={network_allowed:false,team:[]};else if(b.action==='prediction')result={items:[],ca_estimate:null};
  else if(b.action==='mutate'){expect(b.operation).toBe('sell');expect(b.org).toBe(org);expect(b.site).toBe(site);expect(b.payload).toEqual({item,qty:2,price:1000,received:2000});attempts.push(b.event);if(attempts.length===1){sale=true;await route.fulfill({status:503,headers,json:{error:'SERVICE_UNAVAILABLE'}});return}expect(attempts[1]).toBe(attempts[0]);result={id:'fixture-sale',total:2000};}
  else if(b.action==='logout')result=true;else throw Error('Unexpected action '+b.action)}
  await route.fulfill({status:200,headers,json:{result}});
 });
 await page.goto('/');await page.getByLabel('Identifiant ou téléphone').fill('+237699000001');await page.getByLabel('Mot de passe',{exact:true}).fill('fixture-password');await page.getByRole('button',{name:'Se connecter'}).click();await expect(page.getByText('CA net')).toBeVisible();await page.getByRole('button',{name:'Nouvelle vente'}).click();await page.getByLabel('Article',{exact:true}).selectOption(item);await page.getByLabel('Quantité',{exact:true}).fill('2');await page.getByLabel('Montant net déclaré (FCFA)').fill('2000');await page.getByRole('button',{name:'Enregistrer la vente'}).click();await expect(page.getByText(/Confirmation incertaine/)).toBeVisible();await expect(page.getByRole('button',{name:'Déconnexion'})).toBeDisabled();await page.reload();await page.getByLabel('Identifiant ou téléphone').fill('+237699000001');await page.getByLabel('Mot de passe',{exact:true}).fill('fixture-password');await page.getByRole('button',{name:'Se connecter'}).click();await expect(page.getByText(/Confirmation incertaine/)).toBeVisible();await page.getByRole('button',{name:'Vérifier / réessayer la même requête'}).click();await expect(page.getByText('Opération confirmée')).toBeVisible();await expect(page.getByRole('button',{name:'Déconnexion'})).toBeEnabled();expect(attempts).toHaveLength(2);await page.getByRole('button',{name:'Nouvelle vente'}).click();await expect(page.getByText(/Poulet test × 2/)).toBeVisible();await page.getByRole('button',{name:'Déconnexion'}).click();await expect(page.getByRole('heading',{name:'Connexion'})).toBeVisible();
});

test('QR grillades public: distinct basket and replay of same order',async({page})=>{
 const qr='fixture_grillad_qr_token_12345678901234567890';let orderId='',attempts=0;
 await page.context().route('https://grillad-fixture.supabase.co/functions/v1/grillad',async route=>{const req=route.request();const headers={'Access-Control-Allow-Origin':'http://127.0.0.1:4181','Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'};if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}const b=req.postDataJSON();expect(b.qr).toBe(qr);let result:any;if(b.action==='connect_catalog')result={items:[{id:item,name:'Poulet test',family:'Poulet',price:1000,available:true}]};else if(b.action==='connect_submit'){expect(b.lines).toEqual([{item,qty:2}]);attempts++;if(attempts===1){orderId=b.order;await route.fulfill({status:503,headers,json:{error:'SERVICE_UNAVAILABLE'}});return}expect(b.order).toBe(orderId);result={id:orderId,status:'submitted',total:2000}}else if(b.action==='connect_status'){expect(b.order).toBe(orderId);result={id:orderId,status:'ready',total:2000}}else throw Error('Unexpected action');await route.fulfill({status:200,headers,json:{result}})});
 await page.goto('/#connect='+qr);await expect(page.getByRole('heading',{name:'Grillades'})).toBeVisible();await page.getByRole('button',{name:'Ajouter Poulet test'}).click();await page.getByRole('button',{name:'Ajouter Poulet test'}).click();await page.getByRole('button',{name:'Envoyer la commande'}).click();await expect(page.getByText(/Confirmation incertaine. Ne créez/)).toBeVisible();await page.reload();await expect(page.getByText(/Confirmation incertaine. Ne créez/)).toBeVisible();const reopened=await page.context().newPage();await page.close();await reopened.goto('/#connect='+qr);await expect(reopened.getByText(/Confirmation incertaine. Ne créez/)).toBeVisible();await reopened.getByRole('button',{name:'Vérifier la même commande'}).click();await expect(reopened.getByRole('heading',{name:'Commande transmise'})).toBeVisible();await reopened.getByRole('button',{name:'Actualiser le statut'}).click();await expect(reopened.getByRole('heading',{name:'Prête'})).toBeVisible();expect(attempts).toBe(2);
});

test('configured public fish composition retains exact SKU and revision after an unrelated receipt and reload',async({page})=>{
 const qr='fixture_grillad_variant_token_12345678901234567890',attributes={type:'Tilapia',portion:'Entier',cuisson:'Braisé',assaisonnement:'Doux'};
 const expected=[{item,qty:1,variant_revision:3,attributes}];let order='',attempts=0;
 await page.context().route('https://grillad-fixture.supabase.co/functions/v1/grillad',async route=>{
  const req=route.request(),headers={'Access-Control-Allow-Origin':'http://127.0.0.1:4181','Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  const b=req.postDataJSON();expect(b.qr).toBe(qr);let result:any;
  if(b.action==='connect_catalog')result={items:[{id:item,name:'Tilapia entier braisé',family:'Poisson',price:3500,available:true,variant_revision:3,attributes}]};
  else if(b.action==='connect_submit'){
   expect(b.lines).toEqual(expected);attempts++;
   if(attempts===1){order=b.order;result={id:org,status:'submitted',total:3500}}
   else{expect(b.order).toBe(order);result={id:order,status:'submitted',total:3500}}
  }else if(b.action==='connect_status'){expect(b.order).toBe(order);result={id:order,status:'ready',total:3500}}
  else throw Error('Unexpected action '+b.action);
  await route.fulfill({status:200,headers,json:{result}});
 });
 await page.goto('/#connect='+qr);
 await page.getByRole('button',{name:'Composer avec le Grill Builder'}).click();
 const composer=page.getByRole('region',{name:'Composer une grillade'});
 for(const width of [320,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  await expect(composer).toBeVisible();
  expect(await composer.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
  const choice=composer.getByRole('button',{name:'Tilapia',exact:true});
  expect((await choice.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await choice.focus();await expect(choice).toBeFocused();
 }
 await page.setViewportSize({width:390,height:900});
 await page.getByRole('button',{name:'Tilapia',exact:true}).click();
 await page.getByRole('button',{name:/Tilapia entier braisé/}).filter({hasText:'FCFA'}).click();
 await page.getByRole('button',{name:'Ajouter cette composition au panier'}).click();
 await page.getByRole('button',{name:'Envoyer la commande'}).click();
 await expect(page.getByText(/Confirmation incertaine. Ne créez/)).toBeVisible();
 await expect(page.getByRole('heading',{name:'Commande transmise'})).toHaveCount(0);
 await page.reload();
 await expect(page.getByText(/Confirmation incertaine. Ne créez/)).toBeVisible();
 await page.getByRole('button',{name:'Vérifier la même commande'}).click();
 await expect(page.getByRole('heading',{name:'Commande transmise'})).toBeVisible();
 await page.getByRole('button',{name:'Actualiser le statut'}).click();
 await expect(page.getByRole('heading',{name:'Prête'})).toBeVisible();
 expect(attempts).toBe(2);
});
