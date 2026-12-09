import {test} from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:https';import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';import {randomUUID,randomBytes,createHash} from 'node:crypto';import pg from 'pg';import {chromium} from 'playwright';
import {createBootikService,verifier} from './service.mjs';import{captureCredit,reconcilePending}from './payment-worker.mjs';
test('Chromium real API, session, trial, persistent offline queue, payment and support', {timeout:240000},async()=>{
 const admin=new pg.Pool({connectionString:process.env.BOOTIK_TEST_ADMIN_URL});
 const db=new pg.Pool({connectionString:process.env.BOOTIK_DATABASE_URL});
 const paymentDb=new pg.Pool({connectionString:process.env.BOOTIK_TEST_PAYMENT_URL});
 const one=async(q,p=[]) => (await admin.query(q,p)).rows[0];
 const securityDb=new pg.Pool({connectionString:process.env.BOOTIK_SECURITY_DATABASE_URL});const handle=createBootikService(db,{securityDb});
 const srv=createServer({key:readFileSync('/tmp/bootik-test-key.pem'),cert:readFileSync('/tmp/bootik-test-cert.pem')},async(req,res)=>{
  const h={'Access-Control-Allow-Origin':'http://127.0.0.1:4173','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Content-Type':'application/json'};
  if(req.method==='OPTIONS'){res.writeHead(204,h).end();return}
  try{let raw='';for await(const c of req)raw+=c;const x=await handle(req.url.slice(1),JSON.parse(raw),String(req.headers.authorization||'').replace(/^Bearer /,''));res.writeHead(x.status,h).end(x.status===204?'':JSON.stringify(x.body))}catch{res.writeHead(400,h).end('{}')}
 });
 let browser;
 try{
 const {app_id:a}=await one('select app_id from bootik.bk_app_registration');
 const u=randomUUID(),o=randomUUID(),s=randomUUID(),other=randomUUID(),v=randomUUID(),i=randomUUID(),b=randomUUID(),identifier='browser-'+u;
 await one('insert into auth.users(id) values($1)',[u]);await one('insert into bootik.bk_organizations(organization_id,app_id,display_name) values($1,$2,$3)',[o,a,'Browser test']);
 await one('insert into bootik.bk_locations(id,organization_id,app_id,display_name) values($1,$2,$3,$4),($5,$2,$3,$6)',[s,o,a,'Site autorisé',other,'Site interdit']);
 await one('insert into bootik.bk_members values($1,$2,$3,$4,true)',[o,a,u,'manager']);await one('insert into bootik.bk_member_sites values($1,$2,$3,$4)',[o,a,u,s]);
 const salt=randomBytes(16).toString('hex');await one('insert into bootik.bk_credentials values($1,$2,$3,$4,$5,$6)',[o,a,u,identifier,salt,await verifier('browser-test-only',salt)]);
 await one('insert into bootik.bk_activities(id,app_id,organization_id,universe_code,profile_code,display_name,status) values($1,$2,$3,$4,$5,$6,$7)',[v,a,o,'retailer','boutique','Activity','active']);
 await one('insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values($1,$2,$3,$4)',[a,o,v,s]);
 await one('insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,display_name,base_unit_code) values($1,$2,$3,$4,$5,$6,$7)',[i,a,o,v,'SKU','Produit test','unit']);
 await one('insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values($1,$2,$3,$4,$5,$6,1)',[a,o,v,i,'unit','base']);
 await one('insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,quantity_on_hand) values($1,$2,$3,$4,$5,$6,10)',[b,a,o,v,s,i]);
 await one('insert into bootik.bk_sale_prices values($1,$2,$3,$4,500)',[i,o,v,a]);
 const dest='BROWSER-TEST-MERCHANT',device=randomBytes(32).toString('hex');
 await one("insert into bootik.bk_payment_destinations(channel,reference,beneficiary,instructions) values('orange_money',$1,'Marchand test','Test uniquement')",[dest]);
 await one("insert into bootik.bk_merchant_devices(token_hash,channel,destination) values($1,'orange_money',$2)",[createHash('sha256').update(device).digest('hex'),dest]);
 await new Promise(resolve=>srv.listen(8787,'127.0.0.1',resolve));
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
 const page=await context.newPage();page.setDefaultTimeout(20000);const errors=[];page.on('pageerror',e=>errors.push(e.message));const visibleText=(text,options)=>page.getByText(text,options).and(page.locator(':visible'));
 const visualDir=process.env.BOOTIK_VISUAL_DIR;
 const capture=async(label)=>{if(!visualDir)return;mkdirSync(visualDir,{recursive:true});for(const [width,height] of [[390,844],[768,1024],[1440,900]]){await page.setViewportSize({width,height});await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.complete&&i.naturalWidth>0).map(i=>i.decode().catch(()=>{})))});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Visual overflow '+label+' '+width);await page.screenshot({path:visualDir+'/'+label+'-'+width+'x'+height+'.png',animations:'disabled',mask:[page.getByLabel('Mot de passe',{exact:true}),page.getByLabel('Identifiant',{exact:true})]});}await page.setViewportSize({width:390,height:844})};
 await page.goto('http://127.0.0.1:4173');
 await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();assert.equal(await page.getByRole('heading',{name:'Modules en construction',exact:true}).count(),0);assert.equal(await page.getByRole('heading',{name:'Offres BOOTIK',exact:true}).count(),0);assert.equal(await page.getByLabel('Site actif').count(),0);await page.locator('.bootik-home-photo').evaluate(img=>img.decode());assert.ok(await page.locator('.bootik-home-photo').evaluate(img=>img.naturalWidth>0));
 await page.getByRole('heading',{name:'Prenez la main sur votre activité.',exact:true}).waitFor();const logo=page.locator('.bootik-access-brand img');assert.equal(await logo.getAttribute('src'),'/bootik-logo.png');assert.ok(await logo.evaluate(async img=>{await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return ctx.getImageData(0,0,1,1).data[3]===0}));await capture('connexion');const languages=page.locator('.bootik-language select');await languages.selectOption('ar');await page.getByRole('heading',{name:'تولَّ زمام إدارة نشاطك التجاري.',exact:true}).waitFor();assert.equal(await page.locator('.bootik-public').getAttribute('dir'),'rtl');await page.getByRole('button',{name:'استكشف الباقات',exact:true}).click();await page.getByRole('heading',{name:'باقات BOOTIK',exact:true}).waitFor();await page.getByRole('button',{name:'العودة إلى تسجيل الدخول',exact:true}).click();await languages.selectOption('en');await page.getByRole('heading',{name:'Take control of your business.',exact:true}).waitFor();await languages.selectOption('ff-CM');await page.getByRole('heading',{name:'Toppito golle maa e juuɗe maa.',exact:true}).waitFor();await languages.selectOption('fr');assert.equal(await page.locator('.bootik-public').getAttribute('dir'),'ltr');const theme=page.getByRole('button',{name:'Thème',exact:true});const initialTheme=await theme.getAttribute('aria-pressed');await theme.click();assert.notEqual(await theme.getAttribute('aria-pressed'),initialTheme);await theme.click();assert.equal(await theme.getAttribute('aria-pressed'),initialTheme);await page.getByRole('button',{name:'Afficher',exact:true}).click();assert.equal(await page.getByLabel('Mot de passe',{exact:true}).getAttribute('type'),'text');await page.getByRole('button',{name:'Masquer',exact:true}).click();assert.equal(await page.getByLabel('Mot de passe',{exact:true}).getAttribute('type'),'password');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.getByRole('button',{name:'Découvrir les offres',exact:true}).click();await page.getByRole('heading',{name:'Offres BOOTIK',exact:true}).waitFor();assert.equal(await page.getByLabel('Mot de passe',{exact:true}).count(),0);await page.getByRole('button',{name:'Retour à la connexion',exact:true}).click();await page.getByRole('button',{name:'Mot de passe oublié',exact:true}).click();await page.getByRole('heading',{name:'Récupérer votre accès',exact:true}).waitFor();assert.equal(await page.getByLabel('Mot de passe',{exact:true}).count(),0);await page.getByRole('button',{name:'Retour à la connexion',exact:true}).click();
 async function login(expected=1){await page.getByLabel('Identifiant',{exact:true}).and(page.locator(':visible')).fill(identifier);await page.getByLabel('Mot de passe',{exact:true}).and(page.locator(':visible')).fill('browser-test-only');await page.getByRole('button',{name:'Se connecter',exact:true}).click();const discovery=page.getByRole('button',{name:'Passer la découverte',exact:true});await Promise.race([discovery.waitFor(),page.getByLabel('Site actif').and(page.locator(':visible')).waitFor()]);if(await discovery.isVisible()){for(let j=0;j<3;j++)await page.getByRole('button',{name:'Suivant',exact:true}).click();await page.getByRole('button',{name:'Commencer',exact:true}).click();await page.getByRole('button',{name:'Passer le tutoriel',exact:true}).waitFor();for(const title of ['Caisse et ventes','Stock et achats','Sécurité et abonnement','Assistance']){await page.getByRole('button',{name:'J’ai compris',exact:true}).click();await page.getByRole('heading',{name:title,exact:true}).waitFor()}await page.getByRole('button',{name:'Terminer',exact:true}).click();}await page.getByLabel('Site actif').and(page.locator(':visible')).waitFor();assert.equal(await page.getByLabel('Site actif').and(page.locator(':visible')).locator('option').count(),expected)}
 await login();assert.ok((await one('select discovery_at,tour_at from bootik.bk_onboarding where organization_id=$1 and user_id=$2',[o,u])).tour_at);const nav=page.getByRole('navigation',{name:'Rubriques principales'});const go=async(id)=>{await nav.locator('a[href="#'+id+'"]').click();await page.waitForFunction(id=>location.hash==='#'+id,id);await nav.locator('a[aria-current="page"][href="#'+id+'"]').waitFor();assert.equal(await nav.locator('a[aria-current="page"]').getAttribute('href'),'#'+id)};assert.equal(await nav.getByRole('link').count(),12);const mobileRoute=page.getByLabel('Accéder à une rubrique',{exact:true});assert.equal(await mobileRoute.isVisible(),true);assert.equal(await mobileRoute.locator('option').count(),12);await mobileRoute.selectOption('security');await page.waitForFunction(()=>location.hash==='#security');assert.equal(await nav.locator('a[aria-current="page"]').getAttribute('href'),'#security');const skip=page.getByRole('link',{name:'Aller au contenu principal',exact:true});await skip.focus();await skip.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.id),'bootik-workspace-title');assert.equal(await page.evaluate(()=>location.hash),'#security');await go('overview');await capture('tableau-de-bord');for(const width of [320,390,768,1024,1440]){await page.setViewportSize({width,height:900});assert.equal(await mobileRoute.isVisible(),width<=800);for(const route of ['overview','cash','stock','catalog','purchases','customers','finance','team','billing','security','assistance','profile']){await go(route);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Workspace overflow ${route} at ${width}px`);assert.equal(await nav.locator('a[aria-current="page"]').count(),1,`Unique selected destination ${route} at ${width}px`);assert.equal(await page.locator('#bootik-workspace-title').count(),1,`Unique workspace title ${route} at ${width}px`);assert.ok(await page.locator('#bootik-workspace-title').isVisible(),`Visible workspace title ${route} at ${width}px`);if(width<=800)assert.equal(await mobileRoute.inputValue(),route,`Mobile and desktop navigation agree ${route} at ${width}px`);}}await page.setViewportSize({width:390,height:844});for(const id of ['overview','cash','stock','catalog','purchases','customers','finance','team','billing','security','assistance','profile'])assert.equal(await nav.locator('a[href="#'+id+'"]').count(),1);assert.equal(await page.getByRole('heading',{name:'Caisse connectée et panier',exact:true}).isVisible(),false);await page.evaluate(()=>{location.hash='invalid-workspace-route'});await page.waitForFunction(()=>location.hash==='#overview');await go('security');assert.equal(await page.getByRole('heading',{name:'Sessions et délégations',exact:true}).isVisible(),true);assert.equal(await page.getByRole('heading',{name:'Caisse connectée et panier',exact:true}).count(),0);await page.getByRole('button',{name:'Actualiser la sécurité',exact:true}).click();await visibleText(/Session actuelle ·/).waitFor();
 await go('billing');await page.getByRole('button',{name:'Activer l’essai',exact:true}).click();await visibleText(/Fin d’essai :/).waitFor();
 // D13: card selection uses the authenticated activity selector; no wrong-site card or cash action in overview.
 await go('overview');await page.getByRole('button',{name:'Charger les activités autorisées',exact:true}).click();const activityCard=page.locator('.bootik-activity-select').filter({hasText:'Activity'});await activityCard.waitFor();assert.equal(await activityCard.count(),1);await activityCard.click();assert.equal(await activityCard.getAttribute('aria-pressed'),'true');assert.equal(await page.getByLabel('Activité',{exact:true}).and(page.locator(':visible')).inputValue(),v);await page.getByRole('button',{name:'Actualiser le pilotage métier',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Mettre la vente en file',exact:true}).isVisible(),false);assert.equal(await page.locator('.bootik-active-context').filter({hasText:'Activité sélectionnée'}).count(),1);for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Activity card overflow at ${width}px`)}await page.setViewportSize({width:390,height:844});
 await go('security');await page.getByRole('button',{name:'Charger les notifications',exact:true}).click();await visibleText(/Nouvel appareil connecté .*Non lu/).waitFor();await page.getByRole('button',{name:'Marquer comme lu',exact:true}).click();await visibleText(/Nouvel appareil connecté .* · Lu$/).waitFor();assert.equal(Number((await one('select count(*) from bootik.bk_notification_reads where organization_id=$1 and user_id=$2',[o,u])).count),1);
 await page.getByLabel("Notifications d'approbation",{exact:true}).and(page.locator(':visible')).click();await page.waitForFunction(()=>{const x=[...document.querySelectorAll('label')].find(l=>l.textContent?.includes("Notifications d'approbation"));return x?.querySelector('input')?.checked===false});assert.equal((await one('select approval_enabled from bootik.bk_notification_preferences where organization_id=$1 and user_id=$2',[o,u])).approval_enabled,false);
 await go('stock');assert.equal(await page.getByRole('button',{name:'Mettre la vente en file',exact:true}).isVisible(),false);await go('cash');assert.equal(await page.getByRole('button',{name:'Mettre le mouvement en file',exact:true}).isVisible(),false);await page.getByRole('button',{name:'Actualiser le catalogue',exact:true}).click();await visibleText('Catalogue actualisé',{exact:true}).waitFor();
 await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(b);await page.getByLabel('Quantité',{exact:true}).and(page.locator(':visible')).fill('2');
 await context.setOffline(true);await page.getByText(/Hors connexion : catalogue et opérations locales autorisées/).waitFor();await page.getByRole('button',{name:'Mettre la vente en file'}).click();await visibleText(/1 en attente ·/).waitFor();await context.setOffline(false);
 await page.reload();await login();await go('cash');await visibleText(/1 en attente ·/).waitFor();await go('security');await page.getByRole('button',{name:'Charger les notifications',exact:true}).click();await visibleText(/Nouvel appareil connecté .* · Lu$/).waitFor();await page.waitForFunction(()=>{const x=[...document.querySelectorAll('label')].find(l=>l.textContent?.includes("Notifications d'approbation"));return x?.querySelector('input')?.checked===false});
 await go('cash');await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await visibleText(/ — Confirmée/).waitFor();assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),8);
 await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(b);await page.getByLabel('Quantité',{exact:true}).and(page.locator(':visible')).fill('999');await page.getByRole('button',{name:'Mettre la vente en file'}).click();await visibleText(/1 en attente ·/).waitFor();await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await visibleText(/Conflit \/ refus/).waitFor();await page.getByRole('button',{name:'Abandonner',exact:true}).click();await visibleText(/ — Abandonnée/).waitFor();
 await page.getByLabel('Synchroniser automatiquement au retour du réseau').and(page.locator(':visible')).check();await context.setOffline(true);
 await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(b);await page.getByLabel('Quantité',{exact:true}).and(page.locator(':visible')).fill('1');await page.getByRole('button',{name:'Mettre la vente en file'}).click();await visibleText(/1 en attente ·/).waitFor();
 await context.setOffline(false);await visibleText(/0 en attente ·/).waitFor();assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),7);
 await page.getByLabel('Synchroniser automatiquement au retour du réseau').and(page.locator(':visible')).uncheck();await go('stock');
 await page.getByRole('button',{name:'Actualiser le catalogue'}).click();await visibleText('Catalogue actualisé',{exact:true}).waitFor();
 await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(b);await page.getByLabel('Quantité',{exact:true}).and(page.locator(':visible')).fill('2');
 await page.getByLabel('Type de mouvement',{exact:true}).and(page.locator(':visible')).selectOption('receipt');await page.getByLabel('Motif / référence de stock',{exact:true}).and(page.locator(':visible')).fill('Réception physique test');
 await context.setOffline(true);await page.getByRole('button',{name:'Mettre le mouvement en file'}).click();await visibleText(/1 en attente ·/).waitFor();
 await context.setOffline(false);await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await visibleText(/0 en attente ·/).waitFor();assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),9);
 // New stock paths are exercised through the rendered UI, not only service contracts.
 await page.getByRole('button',{name:'Charger les activités autorisées',exact:true}).click();await page.getByLabel('Activité',{exact:true}).and(page.locator(':visible')).selectOption(v);
 await page.getByLabel('Contenu CSV',{exact:true}).and(page.locator(':visible')).fill('nom;sku;unite;prix_fcfa;code_barres;lot;peremption;quantite_initiale;categorie\nTest périssable;BROWSER-LOT;unit;250;000987;FIRST;2098-01-01;4;Epicerie');
 await page.getByRole('button',{name:'Analyser le fichier',exact:true}).click();await visibleText('Ligne 2 — BROWSER-LOT : création, stock 4',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Confirmer l’import',exact:true}).click();await visibleText('1 article(s) créé(s) avec reçu serveur. Actualisez le catalogue.',{exact:true}).waitFor();

 // F02/P1: actual rendered multi-lot CSV flow against the existing scoped API.
 const segmentedCsv=['nom;sku;unite;prix_fcfa;quantite_initiale',...Array.from({length:31},(_,i)=>'Import navigateur '+i+';BROWSER-F02-'+i+';unit;100;1')].join('\n');
 await page.getByLabel('Contenu CSV',{exact:true}).and(page.locator(':visible')).fill(segmentedCsv);
 await page.getByRole('button',{name:'Analyser le fichier',exact:true}).click();
 await visibleText('Ligne 32 — BROWSER-F02-30 : création, stock 1',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Confirmer l’import',exact:true}).click();
 await visibleText('31 article(s) créé(s) avec reçu serveur. Actualisez le catalogue.',{exact:true}).waitFor();
 assert.equal(Number((await one("select count(*) from bootik.bk_catalog_items where organization_id=$1 and activity_id=$2 and sku like 'BROWSER-F02-%'",[o,v])).count),31);
 const imported=await one("select id from bootik.bk_catalog_items where organization_id=$1 and sku='BROWSER-LOT'",[o]);
 const locate=async(code)=>await one("select b.id,b.quantity_on_hand,b.unit_cost_fcfa from bootik.bk_inventory_balances b join bootik.bk_product_lots l on l.id=b.lot_id where b.item_id=$1 and b.location_id=$2 and l.lot_code=$3",[imported.id,s,code]);
 const firstLot=await locate('FIRST');assert.equal(Number(firstLot.quantity_on_hand),4);
 const refresh=async()=>{await page.getByRole('button',{name:'Actualiser le catalogue',exact:true}).click();await visibleText('Catalogue actualisé',{exact:true}).waitFor()};
 const search=page.getByLabel('Rechercher par nom, SKU, code-barres ou emplacement',{exact:true});
 await refresh();await context.setOffline(true);await search.fill('000987');await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(firstLot.id);await context.setOffline(false);
 await page.getByLabel('Configuration',{exact:true}).and(page.locator(':visible')).selectOption('lot');await page.getByLabel('Code',{exact:true}).and(page.locator(':visible')).fill('SECOND');await page.getByLabel('Date de péremption du lot',{exact:true}).and(page.locator(':visible')).fill('2099-01-01');
 await page.getByRole('button',{name:'Enregistrer la configuration',exact:true}).click();await visibleText('Configuration confirmée. Actualisez le catalogue.',{exact:true}).waitFor();
 const secondLot=await locate('SECOND');assert.ok(secondLot.id);
 await refresh();await search.fill('BROWSER-LOT');await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(secondLot.id);
 await page.getByLabel('Quantité',{exact:true}).and(page.locator(':visible')).fill('2');await page.getByLabel('Type de mouvement',{exact:true}).and(page.locator(':visible')).selectOption('receipt');await page.getByLabel('Coût total rendu FCFA (facultatif)',{exact:true}).and(page.locator(':visible')).fill('200');await page.getByLabel('Motif / référence de stock',{exact:true}).and(page.locator(':visible')).fill('Réception valorisée navigateur');
 await page.getByRole('button',{name:'Mettre le mouvement en file',exact:true}).click();await visibleText(/1 en attente ·/).waitFor();await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await visibleText(/0 en attente ·/).waitFor();assert.equal(Number((await locate('SECOND')).unit_cost_fcfa),100);
 await go('cash');await refresh();await search.fill('BROWSER-LOT');await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(secondLot.id);await visibleText(/Allocation automatique des lots/).waitFor();await page.getByLabel('Quantité',{exact:true}).and(page.locator(':visible')).fill('5');
 await context.setOffline(true);await page.getByRole('button',{name:'Mettre la vente en file',exact:true}).click();await visibleText(/1 en attente ·/).waitFor();await context.setOffline(false);await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await visibleText(/0 en attente ·/).waitFor();
 assert.equal(Number((await locate('FIRST')).quantity_on_hand),0);assert.equal(Number((await locate('SECOND')).quantity_on_hand),1);
 await go('stock');await refresh();await search.fill('BROWSER-LOT');await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(firstLot.id);await page.getByLabel('Quantité',{exact:true}).and(page.locator(':visible')).fill('0');await page.getByRole('button',{name:'Ajouter au comptage groupé',exact:true}).click();
 await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(secondLot.id);await page.getByLabel('Quantité',{exact:true}).and(page.locator(':visible')).fill('1');await page.getByRole('button',{name:'Ajouter au comptage groupé',exact:true}).click();await page.getByLabel('Motif inventaire groupé',{exact:true}).and(page.locator(':visible')).fill('Contrôle inventaire navigateur');
 await page.getByRole('button',{name:'Valider le comptage groupé',exact:true}).click();await visibleText('Inventaire groupé confirmé. Actualisez le catalogue.',{exact:true}).waitFor();
 assert.equal(Number((await one('select count(*) from bootik.bk_count_batches where organization_id=$1',[o])).count),1);
 // Stock health counts distinct articles, not balances/lots. The 31-row segmented import above adds to the two original articles.
 const expectedSkus=['SKU','BROWSER-LOT',...Array.from({length:31},(_,i)=>'BROWSER-F02-'+i)].sort();
 const storedHealth=(await admin.query("select distinct c.id,c.sku from bootik.bk_catalog_items c join bootik.bk_inventory_balances b on (b.item_id,b.organization_id,b.app_id,b.activity_id)=(c.id,c.organization_id,c.app_id,c.activity_id) where c.organization_id=$1 and c.app_id=$2 and c.activity_id=$3 and b.location_id=$4 and c.status='active'",[o,a,v,s])).rows;
 assert.deepEqual(storedHealth.map(x=>x.sku).sort(),expectedSkus,'All 33 expected articles must exist in the scoped stock');
 const healthResponse=page.waitForResponse(response=>{
  const request=response.request();
  if(request.method()!=='POST'||new URL(response.url()).pathname!=='/operation')return false;
  try{return request.postDataJSON()?.action==='stock-health'}catch{return false}
 });
 await page.getByRole('button',{name:'Actualiser les alertes stock',exact:true}).click();
 const healthResult=await healthResponse;
 assert.equal(healthResult.status(),200,'Stock health API must acknowledge the scoped request');
 const healthReceipt=await healthResult.json();
 assert.equal(healthReceipt.organization_id,o);
 assert.equal(healthReceipt.site_id,s);
 assert.equal(healthReceipt.action,'stock-health');
 assert.equal(healthReceipt.state,'acknowledged');
 const healthItems=healthReceipt.result.items;
 assert.ok(Array.isArray(healthItems));
 assert.deepEqual(healthItems.map(x=>x.sku).sort(),expectedSkus,'API must return all 33 distinct articles, not count the second lot as another article');
 assert.deepEqual(healthItems.map(x=>x.item_id).sort(),storedHealth.map(x=>x.id).sort());
 assert.ok(healthItems.every(x=>x.activity_id===v));
 assert.equal(Number(healthItems.find(x=>x.sku==='BROWSER-LOT').quantity_on_hand),1,'Both lots must be aggregated after grouped count');
 await visibleText(/^33 articles contrôlés ·/).waitFor();
 // Purchase UX: create supplier, choose existing ordinary balance, partial receipt and payment.
 await go('catalog');await page.getByLabel('Type de fiche',{exact:false}).and(page.locator(':visible')).selectOption('supplier');
 await page.getByLabel('Nom',{exact:true}).and(page.locator(':visible')).fill('Fournisseur navigateur');
 await page.getByRole('button',{name:'Enregistrer la fiche',exact:true}).click();
 await visibleText('Fiche confirmée par le serveur. Actualisez le catalogue ou les tiers.',{exact:true}).waitFor();
 const supplier=await one("select id from bootik.bk_suppliers where organization_id=$1 and display_name='Fournisseur navigateur'",[o]);
 await go('purchases');await page.getByRole('button',{name:'Charger les achats',exact:true}).click();
 await page.getByLabel('Fournisseur de la commande',{exact:true}).and(page.locator(':visible')).selectOption(supplier.id);
 await page.getByLabel('Article à commander',{exact:true}).and(page.locator(':visible')).selectOption(b);
 await page.getByLabel('Référence d’achat',{exact:true}).and(page.locator(':visible')).fill('ACHAT-BROWSER');
 await page.getByLabel('Quantité commandée',{exact:true}).and(page.locator(':visible')).fill('5');
 await page.getByLabel('Coût unitaire fournisseur FCFA',{exact:true}).and(page.locator(':visible')).fill('100');
 await page.getByRole('button',{name:'Créer la commande fournisseur',exact:true}).click();
 await visibleText('Opération confirmée par le serveur.',{exact:true}).waitFor();
 const order=await one("select id from bootik.bk_purchase_orders where organization_id=$1 and reference='ACHAT-BROWSER'",[o]);
 await page.getByLabel('Commande fournisseur',{exact:true}).and(page.locator(':visible')).selectOption(order.id);
 const original=Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand);
 await page.getByLabel('Quantité réception achat',{exact:true}).and(page.locator(':visible')).fill('3');await page.getByLabel('Frais attribuables FCFA',{exact:true}).and(page.locator(':visible')).fill('20');
 await page.getByRole('button',{name:'Confirmer la réception fournisseur',exact:true}).click();
 await visibleText('Reçu 3.000000/5.000000 · Dette 300 FCFA',{exact:true}).waitFor();
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),original+3);
 await page.getByLabel('Règlement fournisseur FCFA',{exact:true}).and(page.locator(':visible')).fill('120');
 await page.getByLabel('Moyen du règlement',{exact:true}).and(page.locator(':visible')).selectOption('bank');await page.getByLabel('Référence règlement',{exact:true}).and(page.locator(':visible')).fill('BANK-BROWSER');
 await page.getByRole('button',{name:'Enregistrer le règlement effectué',exact:true}).click();
 await visibleText('Reçu 3.000000/5.000000 · Dette 180 FCFA',{exact:true}).waitFor();
 assert.equal(Number((await one('select paid_amount_fcfa from bootik.bk_purchase_orders where id=$1',[order.id])).paid_amount_fcfa),120);

 await go('overview');await page.getByRole('button',{name:'Actualiser le pilotage métier',exact:true}).click();
 await visibleText('Commandes ouvertes : 1 · Dette fournisseurs : 180 FCFA',{exact:true}).waitFor();
 await visibleText('Examiner les échéances fournisseurs et rapprocher les règlements.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Charger le suivi CRM',exact:true}).click();
 await page.getByLabel('Tiers du suivi',{exact:true}).and(page.locator(':visible')).selectOption('supplier:'+supplier.id);
 const due=(await one("select (now() at time zone 'Africa/Douala')::date::text as d")).d;
 await page.getByLabel('Échéance du suivi',{exact:true}).and(page.locator(':visible')).fill(due);
 await page.getByLabel('Objet du suivi',{exact:true}).and(page.locator(':visible')).fill('Rappeler le fournisseur');
 await page.getByRole('button',{name:'Planifier le suivi CRM',exact:true}).click();
 const taskRow=visibleText(/Fournisseur navigateur · .* · À faire · Rappeler le fournisseur/);
 await taskRow.waitFor();
 const follow=await one("select id from bootik.bk_followup_events where organization_id=$1 and kind='create'",[o]);
 await page.getByLabel('Résultat du suivi '+follow.id,{exact:true}).and(page.locator(':visible')).fill('Appel effectué');
 await page.getByRole('button',{name:'Clôturer le suivi CRM',exact:true}).click();
 await visibleText('Résultat : Appel effectué',{exact:true}).waitFor();
 assert.equal(Number((await one("select count(*) from bootik.bk_followup_events where task_id=$1",[follow.id])).count),2);


 // The multi-line cart uses the existing catalog and creates two independently receivable lines.
 await go('purchases');await page.getByLabel('Référence d’achat',{exact:true}).and(page.locator(':visible')).fill('GROUPE-BROWSER');
 await page.getByLabel('Article à commander',{exact:true}).and(page.locator(':visible')).selectOption(b);
 await page.getByLabel('Quantité commandée',{exact:true}).and(page.locator(':visible')).fill('2');
 await page.getByRole('button',{name:'Ajouter au panier achat',exact:true}).click();
 const secondBalance=await one("select b.id from bootik.bk_inventory_balances b join bootik.bk_catalog_items c on c.id=b.item_id where b.organization_id=$1 and b.activity_id=$2 and b.location_id=$3 and b.id<>$4 and c.is_serialized=false limit 1",[o,v,s,b]);
 assert.ok(secondBalance,'second catalog balance required');
 {
  await page.getByLabel('Article à commander',{exact:true}).and(page.locator(':visible')).selectOption(secondBalance.id);
  await page.getByRole('button',{name:'Ajouter au panier achat',exact:true}).click();
  await page.getByRole('button',{name:'Créer la commande multi-articles',exact:true}).click();
  await visibleText('GROUPE-BROWSER · 0/2 lignes reçues · dette 0 FCFA',{exact:true}).waitFor();
  assert.equal(Number((await one("select count(*) from bootik.bk_purchase_orders where organization_id=$1 and reference like 'GROUPE-BROWSER/%'",[o])).count),2);
 }

 // Accounting pages, actual empty plan and source queue on the authenticated activity.
 await go('finance');await page.getByRole('button',{name:'Charger la comptabilité',exact:true}).click();
 await page.getByRole('button',{name:'Journal et écritures',exact:true}).click();
 await page.getByLabel('Pièce source',{exact:true}).and(page.locator(':visible')).waitFor();
 await page.getByRole('button',{name:'Balance et grand livre',exact:true}).click();
 await visibleText('Débit 0 FCFA · Crédit 0 FCFA',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Consolidation multisite',exact:true}).click();
 await page.getByRole('button',{name:'Consolider les sites sélectionnés',exact:true}).click();
 await page.getByRole('button',{name:'Objectifs commerciaux',exact:true}).click();
 await page.getByRole('button',{name:'Charger les objectifs',exact:true}).click();
 await page.getByLabel('Type de période',{exact:true}).and(page.locator(':visible')).selectOption('daily');
 await page.getByLabel('Début objectif',{exact:true}).and(page.locator(':visible')).fill((await one("select (now() at time zone 'Africa/Douala')::date::text as d")).d);
 await page.getByLabel('Objectif FCFA',{exact:true}).and(page.locator(':visible')).fill('10000');await page.getByLabel('Motif objectif',{exact:true}).and(page.locator(':visible')).fill('Objectif navigateur');
 await page.getByRole('button',{name:'Enregistrer l’objectif',exact:true}).click();
 await visibleText(/Objectif 10000 FCFA · Ventes enregistrées/).waitFor();
 await page.getByRole('button',{name:'Charges et échéances',exact:true}).click();
 await page.getByRole('button',{name:'Charger les charges',exact:true}).click();
 await visibleText('Restant confirmé : 0 FCFA · Prévu non confirmé : 0 FCFA',{exact:true}).waitFor();
 // Chromium with explicit test-only geolocation; no real location collected.
 await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:4.05,longitude:9.7,accuracy:15});
 await go('team');await page.getByRole('button',{name:'Charger les activités de pointage',exact:true}).click();
 await page.getByLabel('Activité de pointage',{exact:true}).and(page.locator(':visible')).selectOption(v);
 await page.getByRole('button',{name:'Charger les présences',exact:true}).click();
 await page.getByRole('button',{name:'Prise de service',exact:true}).click();
 await visibleText('État personnel : En service',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Début de pause',exact:true}).click();
 await page.getByRole('button',{name:'Fin de pause',exact:true}).click();
 await page.getByRole('button',{name:'Fin de service',exact:true}).click();
 await visibleText('État personnel : Hors service',{exact:true}).waitFor();
 await go('customers');await page.getByRole('button',{name:'Charger les dossiers CRM',exact:true}).click();
 await page.getByLabel('Dossier client',{exact:true}).and(page.locator(':visible')).waitFor();
 await page.getByRole('button',{name:'Charger les créances',exact:true}).click();
 await visibleText('Encours 0 FCFA · Échu 0 FCFA',{exact:true}).waitFor();
 // Register lifecycle and cash basket through the real web interface.
 await go('cash');await page.getByRole('button',{name:'Charger les activités caisse',exact:true}).click();await page.getByLabel('Activité caisse',{exact:true}).and(page.locator(':visible')).selectOption(v);
 await page.getByRole('button',{name:'Charger les caisses et articles',exact:true}).click();
 await page.getByLabel('Code caisse',{exact:true}).and(page.locator(':visible')).fill('BROWSER-CAISSE');await page.getByLabel('Nom caisse',{exact:true}).and(page.locator(':visible')).fill('Caisse test');
 await page.getByRole('button',{name:'Créer la caisse',exact:true}).click();await visibleText('Opération caisse confirmée.',{exact:true}).waitFor();
 const register=await one("select id from bootik.bk_registers where organization_id=$1 and code='BROWSER-CAISSE'",[o]);
 await page.getByLabel('Caisse',{exact:true}).and(page.locator(':visible')).selectOption(register.id);await page.getByLabel('Fonds initial FCFA',{exact:true}).and(page.locator(':visible')).fill('1000');
 await page.getByRole('button',{name:'Ouvrir la caisse',exact:true}).click();await visibleText('Solde théorique espèces : 1000 FCFA',{exact:true}).waitFor();
 const cashBefore=Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand);
 await page.getByLabel('Article panier',{exact:true}).and(page.locator(':visible')).selectOption(i);await page.getByLabel('Quantité panier (unité de base)',{exact:true}).and(page.locator(':visible')).fill('1');await page.getByRole('button',{name:'Ajouter au panier caisse',exact:true}).click();
 await go('overview');assert.equal(await page.getByRole('heading',{name:'Caisse connectée et panier',exact:true}).isVisible(),false);await page.goBack();await page.waitForFunction(()=>location.hash==='#cash');await nav.locator('a[aria-current="page"][href="#cash"]').waitFor();await page.getByLabel('Article panier',{exact:true}).and(page.locator(':visible')).selectOption(imported.id);await page.getByLabel('Quantité panier (unité de base)',{exact:true}).and(page.locator(':visible')).fill('1');await page.getByRole('button',{name:'Ajouter au panier caisse',exact:true}).click();
 await page.getByLabel('Espèces remises FCFA',{exact:true}).and(page.locator(':visible')).fill('1000');
 await context.setOffline(true);await page.getByRole('button',{name:'Valider le panier espèces',exact:true}).click();await visibleText(/Brouillon caisse enregistré localement/).waitFor();assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),cashBefore);
 await go('stock');await visibleText(/1 en attente ·/).waitFor();await context.setOffline(false);await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await visibleText(/0 en attente ·/).waitFor();assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),cashBefore-1);
 await go('cash');await page.getByRole('button',{name:'Valider le panier espèces',exact:true}).click();
 await visibleText(/Vente caisse confirmée. Monnaie à rendre : 250 FCFA/).waitFor();assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),cashBefore-1);
 await page.getByRole('button',{name:'Exporter le reçu PDF',exact:true}).waitFor();
 const receiptDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Exporter le reçu PDF',exact:true}).click();assert.match((await receiptDownload).suggestedFilename(),/^BK-.*\.pdf$/);
 await page.getByRole('button',{name:'Charger les reçus',exact:true}).click();
 await page.getByRole('button',{name:'Consulter ce reçu',exact:true}).first().click();
 await page.getByRole('button',{name:'Exporter le reçu PDF',exact:true}).waitFor();
 await page.getByRole('button',{name:'Charger les retours',exact:true}).click();
 await visibleText('Ventes d’origine réglées intégralement en espèces. Les autres moyens et crédits nécessitent un traitement distinct.',{exact:true}).waitFor();
 await go('customers');await page.getByRole('button',{name:'Charger la fidélité',exact:true}).click();
 await page.getByRole('button',{name:'Adhérents et parrainage',exact:true}).click();
 await page.getByRole('button',{name:'Points et récompenses',exact:true}).click();
 await page.getByRole('button',{name:'Charger les campagnes',exact:true}).click();await visibleText(/Brouillons uniquement\. Aucun tirage/).waitFor();assert.equal(await page.getByRole('button',{name:'Enregistrer le brouillon',exact:true}).count(),0);
 // Restore the imported lot with the same real stock receipt path, for the later transfer.
 await go('stock');await refresh();await search.fill('BROWSER-LOT');await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(secondLot.id);
 await page.getByLabel('Quantité',{exact:true}).and(page.locator(':visible')).fill('1');await page.getByLabel('Type de mouvement',{exact:true}).and(page.locator(':visible')).selectOption('receipt');await page.getByLabel('Coût total rendu FCFA (facultatif)',{exact:true}).and(page.locator(':visible')).fill('100');await page.getByLabel('Motif / référence de stock',{exact:true}).and(page.locator(':visible')).fill('Réception suivante');
 await page.getByRole('button',{name:'Mettre le mouvement en file',exact:true}).click();await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await visibleText(/0 en attente ·/).waitFor();assert.equal(Number((await locate('SECOND')).quantity_on_hand),1);
 await go('cash');await page.getByLabel('Type de mouvement caisse',{exact:true}).and(page.locator(':visible')).selectOption('expense');await page.getByLabel('Montant mouvement caisse FCFA',{exact:true}).and(page.locator(':visible')).fill('100');await page.getByLabel('Motif mouvement ou écart caisse',{exact:true}).and(page.locator(':visible')).fill('Nettoyage test');
 await page.getByRole('button',{name:'Enregistrer le mouvement caisse',exact:true}).click();await visibleText('Solde théorique espèces : 1650 FCFA',{exact:true}).waitFor();
 await page.getByLabel('Espèces comptées à la clôture FCFA',{exact:true}).and(page.locator(':visible')).fill('1600');await page.getByLabel('Motif mouvement ou écart caisse',{exact:true}).and(page.locator(':visible')).fill('Écart de test');
 await page.getByRole('button',{name:'Clôturer la caisse',exact:true}).click();await visibleText('Caisse clôturée. Écart : -50 FCFA',{exact:true}).waitFor();
 await go('billing');await page.getByLabel('Canal',{exact:true}).and(page.locator(':visible')).selectOption('orange_money');await page.getByRole('button',{name:'Préparer le paiement',exact:true}).click();await visibleText('Destination : '+dest,{exact:true}).waitFor();
 const ref='BROWSER-'+randomUUID().slice(0,8).toUpperCase(),when=new Date().toISOString();
 const smsField=page.getByLabel('SMS de débit volontairement partagé (sans PIN ni OTP)');
 const pasteSms=async text=>{
  const allowed=await smsField.evaluate((field,value)=>{
   const clipboardData=new DataTransfer();clipboardData.setData('text/plain',value);
   return field.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData}));
  },text);
  assert.equal(allowed,false);
 };
 const notification='SMS de test de paiement '+ref;
 await page.getByLabel('Identifiant de transaction figurant sur le SMS').and(page.locator(':visible')).fill(ref);await page.getByLabel('Montant figurant sur le SMS').and(page.locator(':visible')).fill('4000');await page.getByLabel('Destination figurant sur le SMS').and(page.locator(':visible')).fill(dest);await page.getByLabel('Date et heure du paiement (Douala)').and(page.locator(':visible')).fill(when);
 const submitDebit=page.getByRole('button',{name:'Déclarer la preuve de débit'});
 await pasteSms(notification);await visibleText('SMS préparé pour la déclaration.',{exact:true}).waitFor();
 await pasteSms('Votre code de vérification est 000000');await visibleText(/^SMS refusé\./).waitFor();
 assert.equal(await smsField.inputValue(),'');assert.equal(await submitDebit.isDisabled(),true);
 await pasteSms(notification);await visibleText('SMS préparé pour la déclaration.',{exact:true}).waitFor();
 assert.equal(await smsField.inputValue(),'');
 const sentDebit=page.waitForRequest(request=>request.method()==='POST'&&request.url().endsWith('/operation')&&request.postDataJSON().action==='payment-debit');
 await submitDebit.click();
 const debitRequest=(await sentDebit).postDataJSON().payload;
 assert.deepEqual(Object.keys(debitRequest).sort(),['amount_fcfa','destination','direction','evidence_sha','intent_id','provider_at','reference','success']);
 assert.equal(debitRequest.evidence_sha,createHash('sha256').update(notification).digest('hex'));
 await visibleText('État : En vérification',{exact:true}).waitFor();await go('overview');await go('billing');await visibleText('État : En vérification',{exact:true}).waitFor();
 await captureCredit(paymentDb,device,{channel:'orange_money',direction:'merchant_credit',success:true,sender_origin_id:'OrangeMoney',reference:ref,amount_fcfa:4000,destination:dest,provider_at:when,evidence_sha:createHash('sha256').update('merchant test '+ref).digest('hex')});assert.equal(await reconcilePending(paymentDb),1);
 await page.getByRole('button',{name:'Vérifier le statut',exact:true}).click();await visibleText('État : Confirmé',{exact:true}).waitFor();
 await go('assistance');assert.equal(await page.getByRole('button',{name:'Visioconférence',exact:true}).isDisabled(),true);await page.getByLabel('Je consens à demander une session multimédia').and(page.locator(':visible')).check();await page.getByRole('button',{name:'Visioconférence',exact:true}).click();await visibleText('Demande enregistrée, flux non démarré',{exact:true}).waitFor();await page.getByRole('button',{name:'Annuler la demande',exact:true}).click();await visibleText('Demande annulée',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Assistance',exact:true}).click();await visibleText('Demande enregistrée, flux non démarré',{exact:true}).waitFor();await page.getByRole('button',{name:'Charger mes tickets',exact:true}).click();await page.getByRole('button',{name:'Sélectionner ce ticket',exact:true}).first().click();await page.getByLabel('Message de suivi',{exact:true}).and(page.locator(':visible')).fill('Suivi navigateur du ticket');await page.getByRole('button',{name:'Enregistrer le message',exact:true}).click();await visibleText('Suivi navigateur du ticket',{exact:true}).waitFor();await page.getByRole('button',{name:'Annuler la demande',exact:true}).click();await visibleText('Demande annulée',{exact:true}).waitFor();
 // Two-site receipt is independently confirmed through UI after renewed site list.
 await go('profile');await page.getByRole('button',{name:'Se déconnecter',exact:true}).click();await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();
 await one('insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values($1,$2,$3,$4)',[a,o,v,other]);
 await one('insert into bootik.bk_member_sites(organization_id,app_id,user_id,location_id) values($1,$2,$3,$4)',[o,a,u,other]);
 await login(2);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);await page.getByLabel('Site actif',{exact:true}).and(page.locator(':visible')).selectOption(s);await go('stock');await refresh();await search.fill('BROWSER-LOT');await page.getByLabel('Article',{exact:true}).and(page.locator(':visible')).selectOption(secondLot.id);await page.getByLabel('Quantité',{exact:true}).and(page.locator(':visible')).fill('1');
 await page.getByLabel('Site destinataire',{exact:true}).and(page.locator(':visible')).selectOption(other);await page.getByLabel('Motif transfert',{exact:true}).and(page.locator(':visible')).fill('Transfert navigateur');
 await page.getByRole('button',{name:'Expédier la quantité sélectionnée',exact:true}).click();await visibleText('Expédition confirmée ; marchandise en transit. Actualisez le catalogue.',{exact:true}).waitFor();
 const transfer=await one('select id from bootik.bk_stock_transfers where organization_id=$1',[o]);assert.ok(transfer.id);
 assert.equal(Number((await one('select count(*) from bootik.bk_inventory_balances where item_id=$1 and location_id=$2',[imported.id,other])).count),0);
 await page.getByLabel('Site actif',{exact:true}).and(page.locator(':visible')).selectOption(other);await page.getByRole('button',{name:'Afficher les transferts',exact:true}).click();
 await page.getByLabel('Transfert à réceptionner',{exact:true}).and(page.locator(':visible')).selectOption(transfer.id);await page.getByLabel('Quantité reçue',{exact:true}).and(page.locator(':visible')).fill('1');await page.getByLabel('Motif transfert',{exact:true}).and(page.locator(':visible')).fill('Réception navigateur');await page.getByRole('button',{name:'Confirmer la réception',exact:true}).click();
 await visibleText('Réception confirmée. Actualisez le catalogue et les transferts.',{exact:true}).waitFor();
 const received=await one('select quantity_on_hand,unit_cost_fcfa from bootik.bk_inventory_balances where item_id=$1 and location_id=$2',[imported.id,other]);assert.equal(Number(received.quantity_on_hand),1);assert.equal(Number(received.unit_cost_fcfa),100);
 await go('profile');await page.getByRole('button',{name:'Se déconnecter',exact:true}).click();await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 await page.setViewportSize({width:1280,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 const manifest=await page.evaluate(async()=>await(await fetch('/manifest.webmanifest')).json());assert.equal(manifest.display,'standalone');
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:20000});
 const staticCache=await page.evaluate(async()=>{const key=(await caches.keys()).find(k=>k.startsWith('bootik-shell-'));if(!key)return [];return (await (await caches.open(key)).keys()).map(r=>new URL(r.url).pathname)});
 assert.ok(staticCache.includes('/index.html'));assert.ok(staticCache.some(p=>p.startsWith('/assets/')&&p.endsWith('.js')));assert.ok(staticCache.some(p=>p.startsWith('/assets/')&&p.endsWith('.css')));assert.ok(staticCache.every(p=>!p.includes('/bootik-api/')));
 await context.setOffline(true);await page.reload();await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();assert.equal(await page.getByLabel('Site actif').count(),0);assert.equal(await page.getByLabel('Mot de passe',{exact:true}).inputValue(),'');await context.setOffline(false);
 assert.equal(errors.length,0,errors.join('\n'));if(visualDir)writeFileSync(visualDir+'/provenance.txt','source_sha='+process.env.GITHUB_SHA+'\nrun_id='+process.env.GITHUB_RUN_ID+'\nrun_attempt='+process.env.GITHUB_RUN_ATTEMPT+'\nfixture=synthetic-local-postgresql\n');await context.close();
 }finally{if(browser)await browser.close();if(srv.listening)await new Promise(resolve=>srv.close(resolve));await securityDb.end();await paymentDb.end();await db.end();await admin.end()}
});
