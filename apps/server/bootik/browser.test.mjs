import {test} from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:https';import {readFileSync} from 'node:fs';import {randomUUID,randomBytes,createHash} from 'node:crypto';import pg from 'pg';import {chromium} from 'playwright';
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
 const page=await context.newPage();page.setDefaultTimeout(20000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173');
 async function login(expected=1){await page.getByLabel('Identifiant',{exact:true}).fill(identifier);await page.getByLabel('Mot de passe',{exact:true}).fill('browser-test-only');await page.getByRole('button',{name:'Se connecter',exact:true}).click();const discovery=page.getByRole('button',{name:'Passer la découverte',exact:true});await Promise.race([discovery.waitFor(),page.getByLabel('Site actif').waitFor()]);if(await discovery.isVisible()){for(let j=0;j<3;j++)await page.getByRole('button',{name:'Suivant',exact:true}).click();await page.getByRole('button',{name:'Commencer',exact:true}).click();await page.getByRole('button',{name:'Passer le tutoriel',exact:true}).waitFor();for(const title of ['Caisse et ventes','Stock et achats','Sécurité et abonnement','Assistance']){await page.getByRole('button',{name:'J’ai compris',exact:true}).click();await page.getByRole('heading',{name:title,exact:true}).waitFor()}await page.getByRole('button',{name:'Terminer',exact:true}).click();}await page.getByLabel('Site actif').waitFor();assert.equal(await page.getByLabel('Site actif').locator('option').count(),expected)}
 await login();assert.ok((await one('select discovery_at,tour_at from bootik.bk_onboarding where organization_id=$1 and user_id=$2',[o,u])).tour_at);const nav=page.getByRole('navigation',{name:'Rubriques principales'});assert.equal(await nav.getByRole('link').count(),5);for(const href of ['#overview','#cash','#stock','#security','#assistance'])assert.equal(await page.locator(href).count(),1);await page.getByRole('button',{name:'Actualiser la sécurité',exact:true}).click();await page.getByText(/Session actuelle ·/).waitFor();
 await page.getByRole('button',{name:'Activer l’essai',exact:true}).click();await page.getByText(/Fin d’essai :/).waitFor();
 await page.getByRole('button',{name:'Charger les notifications',exact:true}).click();await page.getByText(/Nouvel appareil connecté .*Non lu/).waitFor();await page.getByRole('button',{name:'Marquer comme lu',exact:true}).click();await page.getByText(/Nouvel appareil connecté .* · Lu$/).waitFor();assert.equal(Number((await one('select count(*) from bootik.bk_notification_reads where organization_id=$1 and user_id=$2',[o,u])).count),1);
 await page.getByLabel("Notifications d'approbation",{exact:true}).click();await page.waitForFunction(()=>{const x=[...document.querySelectorAll('label')].find(l=>l.textContent?.includes("Notifications d'approbation"));return x?.querySelector('input')?.checked===false});assert.equal((await one('select approval_enabled from bootik.bk_notification_preferences where organization_id=$1 and user_id=$2',[o,u])).approval_enabled,false);
 await page.getByRole('button',{name:'Actualiser le catalogue'}).click();await page.getByText('Catalogue actualisé',{exact:true}).waitFor();
 await page.getByLabel('Article',{exact:true}).selectOption(b);await page.getByLabel('Quantité',{exact:true}).fill('2');
 await context.setOffline(true);await page.getByRole('button',{name:'Mettre la vente en file'}).click();await page.getByText(/1 en attente ·/).waitFor();await context.setOffline(false);
 await page.reload();await login();await page.getByText(/1 en attente ·/).waitFor();await page.getByRole('button',{name:'Charger les notifications',exact:true}).click();await page.getByText(/Nouvel appareil connecté .* · Lu$/).waitFor();await page.waitForFunction(()=>{const x=[...document.querySelectorAll('label')].find(l=>l.textContent?.includes("Notifications d'approbation"));return x?.querySelector('input')?.checked===false});
 await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await page.getByText(/ — Confirmée/).waitFor();assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),8);
 await page.getByLabel('Article',{exact:true}).selectOption(b);await page.getByLabel('Quantité',{exact:true}).fill('999');await page.getByRole('button',{name:'Mettre la vente en file'}).click();await page.getByText(/1 en attente ·/).waitFor();await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await page.getByText(/Conflit \/ refus/).waitFor();await page.getByRole('button',{name:'Abandonner',exact:true}).click();await page.getByText(/ — Abandonnée/).waitFor();
 await page.getByLabel('Synchroniser automatiquement au retour du réseau').check();await context.setOffline(true);
 await page.getByLabel('Article',{exact:true}).selectOption(b);await page.getByLabel('Quantité',{exact:true}).fill('1');await page.getByRole('button',{name:'Mettre la vente en file'}).click();await page.getByText(/1 en attente ·/).waitFor();
 await context.setOffline(false);await page.getByText(/0 en attente ·/).waitFor();assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),7);
 await page.getByLabel('Synchroniser automatiquement au retour du réseau').uncheck();
 await page.getByRole('button',{name:'Actualiser le catalogue'}).click();await page.getByText('Catalogue actualisé',{exact:true}).waitFor();
 await page.getByLabel('Article',{exact:true}).selectOption(b);await page.getByLabel('Quantité',{exact:true}).fill('2');
 await page.getByLabel('Type de mouvement',{exact:true}).selectOption('receipt');await page.getByLabel('Motif / référence de stock',{exact:true}).fill('Réception physique test');
 await context.setOffline(true);await page.getByRole('button',{name:'Mettre le mouvement en file'}).click();await page.getByText(/1 en attente ·/).waitFor();
 await context.setOffline(false);await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await page.getByText(/0 en attente ·/).waitFor();assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),9);
 // New stock paths are exercised through the rendered UI, not only service contracts.
 await page.getByRole('button',{name:'Charger les activités autorisées',exact:true}).click();await page.getByLabel('Activité',{exact:true}).selectOption(v);
 await page.getByLabel('Contenu CSV',{exact:true}).fill('nom;sku;unite;prix_fcfa;code_barres;lot;peremption;quantite_initiale;categorie\nTest périssable;BROWSER-LOT;unit;250;000987;FIRST;2098-01-01;4;Epicerie');
 await page.getByRole('button',{name:'Analyser le fichier',exact:true}).click();await page.getByText('Ligne 2 — BROWSER-LOT : création, stock 4',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Confirmer l’import',exact:true}).click();await page.getByText('1 article(s) créé(s) avec reçu serveur. Actualisez le catalogue.',{exact:true}).waitFor();
 const imported=await one("select id from bootik.bk_catalog_items where organization_id=$1 and sku='BROWSER-LOT'",[o]);
 const locate=async(code)=>await one("select b.id,b.quantity_on_hand,b.unit_cost_fcfa from bootik.bk_inventory_balances b join bootik.bk_product_lots l on l.id=b.lot_id where b.item_id=$1 and b.location_id=$2 and l.lot_code=$3",[imported.id,s,code]);
 const firstLot=await locate('FIRST');assert.equal(Number(firstLot.quantity_on_hand),4);
 const refresh=async()=>{await page.getByRole('button',{name:'Actualiser le catalogue',exact:true}).click();await page.getByText('Catalogue actualisé',{exact:true}).waitFor()};
 const search=page.getByLabel('Rechercher par nom, SKU, code-barres ou emplacement',{exact:true});
 await refresh();await context.setOffline(true);await search.fill('000987');await page.getByLabel('Article',{exact:true}).selectOption(firstLot.id);await context.setOffline(false);
 await page.getByLabel('Configuration',{exact:true}).selectOption('lot');await page.getByLabel('Code',{exact:true}).fill('SECOND');await page.getByLabel('Date de péremption du lot',{exact:true}).fill('2099-01-01');
 await page.getByRole('button',{name:'Enregistrer la configuration',exact:true}).click();await page.getByText('Configuration confirmée. Actualisez le catalogue.',{exact:true}).waitFor();
 const secondLot=await locate('SECOND');assert.ok(secondLot.id);
 await refresh();await search.fill('BROWSER-LOT');await page.getByLabel('Article',{exact:true}).selectOption(secondLot.id);
 await page.getByLabel('Quantité',{exact:true}).fill('2');await page.getByLabel('Type de mouvement',{exact:true}).selectOption('receipt');await page.getByLabel('Coût total rendu FCFA (facultatif)',{exact:true}).fill('200');await page.getByLabel('Motif / référence de stock',{exact:true}).fill('Réception valorisée navigateur');
 await page.getByRole('button',{name:'Mettre le mouvement en file',exact:true}).click();await page.getByText(/1 en attente ·/).waitFor();await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await page.getByText(/0 en attente ·/).waitFor();assert.equal(Number((await locate('SECOND')).unit_cost_fcfa),100);
 await refresh();await search.fill('BROWSER-LOT');await page.getByLabel('Article',{exact:true}).selectOption(secondLot.id);await page.getByText(/Allocation automatique des lots/).waitFor();await page.getByLabel('Quantité',{exact:true}).fill('5');
 await context.setOffline(true);await page.getByRole('button',{name:'Mettre la vente en file',exact:true}).click();await page.getByText(/1 en attente ·/).waitFor();await context.setOffline(false);await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await page.getByText(/0 en attente ·/).waitFor();
 assert.equal(Number((await locate('FIRST')).quantity_on_hand),0);assert.equal(Number((await locate('SECOND')).quantity_on_hand),1);
 await refresh();await search.fill('BROWSER-LOT');await page.getByLabel('Article',{exact:true}).selectOption(firstLot.id);await page.getByLabel('Quantité',{exact:true}).fill('0');await page.getByRole('button',{name:'Ajouter au comptage groupé',exact:true}).click();
 await page.getByLabel('Article',{exact:true}).selectOption(secondLot.id);await page.getByLabel('Quantité',{exact:true}).fill('1');await page.getByRole('button',{name:'Ajouter au comptage groupé',exact:true}).click();await page.getByLabel('Motif inventaire groupé',{exact:true}).fill('Contrôle inventaire navigateur');
 await page.getByRole('button',{name:'Valider le comptage groupé',exact:true}).click();await page.getByText('Inventaire groupé confirmé. Actualisez le catalogue.',{exact:true}).waitFor();
 assert.equal(Number((await one('select count(*) from bootik.bk_count_batches where organization_id=$1',[o])).count),1);
 await page.getByRole('button',{name:'Actualiser les alertes stock',exact:true}).click();await page.getByText(/2 articles contrôlés ·/).waitFor();
 // Purchase UX: create supplier, choose existing ordinary balance, partial receipt and payment.
 await page.getByLabel('Type de fiche',{exact:false}).selectOption('supplier');
 await page.getByLabel('Nom',{exact:true}).fill('Fournisseur navigateur');
 await page.getByRole('button',{name:'Enregistrer la fiche',exact:true}).click();
 await page.getByText('Fiche confirmée par le serveur. Actualisez le catalogue ou les tiers.',{exact:true}).waitFor();
 const supplier=await one("select id from bootik.bk_suppliers where organization_id=$1 and display_name='Fournisseur navigateur'",[o]);
 await page.getByRole('button',{name:'Charger les achats',exact:true}).click();
 await page.getByLabel('Fournisseur de la commande',{exact:true}).selectOption(supplier.id);
 await page.getByLabel('Article à commander',{exact:true}).selectOption(b);
 await page.getByLabel('Référence d’achat',{exact:true}).fill('ACHAT-BROWSER');
 await page.getByLabel('Quantité commandée',{exact:true}).fill('5');
 await page.getByLabel('Coût unitaire fournisseur FCFA',{exact:true}).fill('100');
 await page.getByRole('button',{name:'Créer la commande fournisseur',exact:true}).click();
 await page.getByText('Opération confirmée par le serveur.',{exact:true}).waitFor();
 const order=await one("select id from bootik.bk_purchase_orders where organization_id=$1 and reference='ACHAT-BROWSER'",[o]);
 await page.getByLabel('Commande fournisseur',{exact:true}).selectOption(order.id);
 const original=Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand);
 await page.getByLabel('Quantité réception achat',{exact:true}).fill('3');await page.getByLabel('Frais attribuables FCFA',{exact:true}).fill('20');
 await page.getByRole('button',{name:'Confirmer la réception fournisseur',exact:true}).click();
 await page.getByText('Reçu 3.000000/5.000000 · Dette 300 FCFA',{exact:true}).waitFor();
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),original+3);
 await page.getByLabel('Règlement fournisseur FCFA',{exact:true}).fill('120');
 await page.getByLabel('Moyen du règlement',{exact:true}).selectOption('bank');await page.getByLabel('Référence règlement',{exact:true}).fill('BANK-BROWSER');
 await page.getByRole('button',{name:'Enregistrer le règlement effectué',exact:true}).click();
 await page.getByText('Reçu 3.000000/5.000000 · Dette 180 FCFA',{exact:true}).waitFor();
 assert.equal(Number((await one('select paid_amount_fcfa from bootik.bk_purchase_orders where id=$1',[order.id])).paid_amount_fcfa),120);

 await page.getByRole('button',{name:'Actualiser le pilotage métier',exact:true}).click();
 await page.getByText('Commandes ouvertes : 1 · Dette fournisseurs : 180 FCFA',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Charger le suivi CRM',exact:true}).click();
 await page.getByLabel('Tiers du suivi',{exact:true}).selectOption('supplier:'+supplier.id);
 const due=(await one("select (now() at time zone 'Africa/Douala')::date::text as d")).d;
 await page.getByLabel('Échéance du suivi',{exact:true}).fill(due);
 await page.getByLabel('Objet du suivi',{exact:true}).fill('Rappeler le fournisseur');
 await page.getByRole('button',{name:'Planifier le suivi CRM',exact:true}).click();
 const taskRow=page.getByText(/Fournisseur navigateur · .* · À faire · Rappeler le fournisseur/);
 await taskRow.waitFor();
 const follow=await one("select id from bootik.bk_followup_events where organization_id=$1 and kind='create'",[o]);
 await page.getByLabel('Résultat du suivi '+follow.id,{exact:true}).fill('Appel effectué');
 await page.getByRole('button',{name:'Clôturer le suivi CRM',exact:true}).click();
 await page.getByText('Résultat : Appel effectué',{exact:true}).waitFor();
 assert.equal(Number((await one("select count(*) from bootik.bk_followup_events where task_id=$1",[follow.id])).count),2);


 // The multi-line cart uses the existing catalog and creates two independently receivable lines.
 await page.getByLabel('Référence d’achat',{exact:true}).fill('GROUPE-BROWSER');
 await page.getByLabel('Article à commander',{exact:true}).selectOption(b);
 await page.getByLabel('Quantité commandée',{exact:true}).fill('2');
 await page.getByRole('button',{name:'Ajouter au panier achat',exact:true}).click();
 const secondBalance=await one("select b.id from bootik.bk_inventory_balances b join bootik.bk_catalog_items c on c.id=b.item_id where b.organization_id=$1 and b.activity_id=$2 and b.location_id=$3 and b.id<>$4 and c.is_serialized=false limit 1",[o,v,s,b]);
 assert.ok(secondBalance,'second catalog balance required');
 {
  await page.getByLabel('Article à commander',{exact:true}).selectOption(secondBalance.id);
  await page.getByRole('button',{name:'Ajouter au panier achat',exact:true}).click();
  await page.getByRole('button',{name:'Créer la commande multi-articles',exact:true}).click();
  await page.getByText('GROUPE-BROWSER · 0/2 lignes reçues · dette 0 FCFA',{exact:true}).waitFor();
  assert.equal(Number((await one("select count(*) from bootik.bk_purchase_orders where organization_id=$1 and reference like 'GROUPE-BROWSER/%'",[o])).count),2);
 }

 // Accounting pages, actual empty plan and source queue on the authenticated activity.
 await page.getByRole('button',{name:'Charger la comptabilité',exact:true}).click();
 await page.getByRole('button',{name:'Journal et écritures',exact:true}).click();
 await page.getByLabel('Pièce source',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Balance et grand livre',exact:true}).click();
 await page.getByText('Débit 0 FCFA · Crédit 0 FCFA',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Consolidation multisite',exact:true}).click();
 await page.getByRole('button',{name:'Consolider les sites sélectionnés',exact:true}).click();
 await page.getByRole('button',{name:'Objectifs commerciaux',exact:true}).click();
 await page.getByRole('button',{name:'Charger les objectifs',exact:true}).click();
 await page.getByLabel('Type de période',{exact:true}).selectOption('daily');
 await page.getByLabel('Début objectif',{exact:true}).fill((await one("select (now() at time zone 'Africa/Douala')::date::text as d")).d);
 await page.getByLabel('Objectif FCFA',{exact:true}).fill('10000');await page.getByLabel('Motif objectif',{exact:true}).fill('Objectif navigateur');
 await page.getByRole('button',{name:'Enregistrer l’objectif',exact:true}).click();
 await page.getByText(/Objectif 10000 FCFA · Ventes enregistrées/).waitFor();
 await page.getByRole('button',{name:'Charges et échéances',exact:true}).click();
 await page.getByRole('button',{name:'Charger les charges',exact:true}).click();
 await page.getByText('Restant confirmé : 0 FCFA · Prévu non confirmé : 0 FCFA',{exact:true}).waitFor();
 // Chromium with explicit test-only geolocation; no real location collected.
 await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:4.05,longitude:9.7,accuracy:15});
 await page.getByRole('button',{name:'Charger les activités de pointage',exact:true}).click();
 await page.getByLabel('Activité de pointage',{exact:true}).selectOption(v);
 await page.getByRole('button',{name:'Charger les présences',exact:true}).click();
 await page.getByRole('button',{name:'Prise de service',exact:true}).click();
 await page.getByText('État personnel : En service',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Début de pause',exact:true}).click();
 await page.getByRole('button',{name:'Fin de pause',exact:true}).click();
 await page.getByRole('button',{name:'Fin de service',exact:true}).click();
 await page.getByText('État personnel : Hors service',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Charger les dossiers CRM',exact:true}).click();
 await page.getByLabel('Dossier client',{exact:true}).waitFor();
 // Register lifecycle and cash basket through the real web interface.
 await page.getByRole('button',{name:'Charger les activités caisse',exact:true}).click();await page.getByLabel('Activité caisse',{exact:true}).selectOption(v);
 await page.getByRole('button',{name:'Charger les caisses et articles',exact:true}).click();
 await page.getByLabel('Code caisse',{exact:true}).fill('BROWSER-CAISSE');await page.getByLabel('Nom caisse',{exact:true}).fill('Caisse test');
 await page.getByRole('button',{name:'Créer la caisse',exact:true}).click();await page.getByText('Opération caisse confirmée.',{exact:true}).waitFor();
 const register=await one("select id from bootik.bk_registers where organization_id=$1 and code='BROWSER-CAISSE'",[o]);
 await page.getByLabel('Caisse',{exact:true}).selectOption(register.id);await page.getByLabel('Fonds initial FCFA',{exact:true}).fill('1000');
 await page.getByRole('button',{name:'Ouvrir la caisse',exact:true}).click();await page.getByText('Solde théorique espèces : 1000 FCFA',{exact:true}).waitFor();
 const cashBefore=Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand);
 await page.getByLabel('Article panier',{exact:true}).selectOption(i);await page.getByLabel('Quantité panier (unité de base)',{exact:true}).fill('1');await page.getByRole('button',{name:'Ajouter au panier caisse',exact:true}).click();
 await page.getByLabel('Article panier',{exact:true}).selectOption(imported.id);await page.getByLabel('Quantité panier (unité de base)',{exact:true}).fill('1');await page.getByRole('button',{name:'Ajouter au panier caisse',exact:true}).click();
 await page.getByLabel('Espèces remises FCFA',{exact:true}).fill('1000');await page.getByRole('button',{name:'Valider le panier espèces',exact:true}).click();
 await page.getByText(/Vente caisse confirmée. Monnaie à rendre : 250 FCFA/).waitFor();assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),cashBefore-1);
 // Restore the imported lot with the same real stock receipt path, for the later transfer.
 await refresh();await search.fill('BROWSER-LOT');await page.getByLabel('Article',{exact:true}).selectOption(secondLot.id);
 await page.getByLabel('Quantité',{exact:true}).fill('1');await page.getByLabel('Type de mouvement',{exact:true}).selectOption('receipt');await page.getByLabel('Coût total rendu FCFA (facultatif)',{exact:true}).fill('100');await page.getByLabel('Motif / référence de stock',{exact:true}).fill('Réception suivante');
 await page.getByRole('button',{name:'Mettre le mouvement en file',exact:true}).click();await page.getByRole('button',{name:'Synchroniser',exact:true}).click();await page.getByText(/0 en attente ·/).waitFor();assert.equal(Number((await locate('SECOND')).quantity_on_hand),1);
 await page.getByLabel('Type de mouvement caisse',{exact:true}).selectOption('expense');await page.getByLabel('Montant mouvement caisse FCFA',{exact:true}).fill('100');await page.getByLabel('Motif mouvement ou écart caisse',{exact:true}).fill('Nettoyage test');
 await page.getByRole('button',{name:'Enregistrer le mouvement caisse',exact:true}).click();await page.getByText('Solde théorique espèces : 1650 FCFA',{exact:true}).waitFor();
 await page.getByLabel('Espèces comptées à la clôture FCFA',{exact:true}).fill('1600');await page.getByLabel('Motif mouvement ou écart caisse',{exact:true}).fill('Écart de test');
 await page.getByRole('button',{name:'Clôturer la caisse',exact:true}).click();await page.getByText('Caisse clôturée. Écart : -50 FCFA',{exact:true}).waitFor();
 await page.getByLabel('Canal',{exact:true}).selectOption('orange_money');await page.getByRole('button',{name:'Préparer le paiement',exact:true}).click();await page.getByText('Destination : '+dest,{exact:true}).waitFor();
 const ref='BROWSER-'+randomUUID().slice(0,8).toUpperCase(),when=new Date().toISOString();
 await page.getByLabel('SMS de débit volontairement partagé (sans PIN ni OTP)').fill('SMS de test de paiement '+ref);
 await page.getByLabel('Identifiant de transaction figurant sur le SMS').fill(ref);await page.getByLabel('Montant figurant sur le SMS').fill('4000');await page.getByLabel('Destination figurant sur le SMS').fill(dest);await page.getByLabel('Date et heure du paiement (Douala)').fill(when);
 await page.getByRole('button',{name:'Déclarer la preuve de débit'}).click();await page.getByText('État : En vérification',{exact:true}).waitFor();
 await captureCredit(paymentDb,device,{channel:'orange_money',direction:'merchant_credit',success:true,sender_origin_id:'OrangeMoney',reference:ref,amount_fcfa:4000,destination:dest,provider_at:when,evidence_sha:createHash('sha256').update('merchant test '+ref).digest('hex')});assert.equal(await reconcilePending(paymentDb),1);
 await page.getByRole('button',{name:'Vérifier le statut',exact:true}).click();await page.getByText('État : Confirmé',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Visioconférence',exact:true}).isDisabled(),true);await page.getByLabel('Je consens à demander une session multimédia').check();await page.getByRole('button',{name:'Visioconférence',exact:true}).click();await page.getByText('Demande enregistrée, flux non démarré',{exact:true}).waitFor();await page.getByRole('button',{name:'Annuler la demande',exact:true}).click();await page.getByText('Demande annulée',{exact:true}).waitFor();
 // Two-site receipt is independently confirmed through UI after renewed site list.
 await page.getByRole('button',{name:'Se déconnecter',exact:true}).click();await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();
 await one('insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values($1,$2,$3,$4)',[a,o,v,other]);
 await one('insert into bootik.bk_member_sites(organization_id,app_id,user_id,location_id) values($1,$2,$3,$4)',[o,a,u,other]);
 await login(2);await page.getByLabel('Site actif',{exact:true}).selectOption(s);await refresh();await search.fill('BROWSER-LOT');await page.getByLabel('Article',{exact:true}).selectOption(secondLot.id);await page.getByLabel('Quantité',{exact:true}).fill('1');
 await page.getByLabel('Site destinataire',{exact:true}).selectOption(other);await page.getByLabel('Motif transfert',{exact:true}).fill('Transfert navigateur');
 await page.getByRole('button',{name:'Expédier la quantité sélectionnée',exact:true}).click();await page.getByText('Expédition confirmée ; marchandise en transit. Actualisez le catalogue.',{exact:true}).waitFor();
 const transfer=await one('select id from bootik.bk_stock_transfers where organization_id=$1',[o]);assert.ok(transfer.id);
 assert.equal(Number((await one('select count(*) from bootik.bk_inventory_balances where item_id=$1 and location_id=$2',[imported.id,other])).count),0);
 await page.getByLabel('Site actif',{exact:true}).selectOption(other);await page.getByRole('button',{name:'Afficher les transferts',exact:true}).click();
 await page.getByLabel('Transfert à réceptionner',{exact:true}).selectOption(transfer.id);await page.getByLabel('Quantité reçue',{exact:true}).fill('1');await page.getByLabel('Motif transfert',{exact:true}).fill('Réception navigateur');await page.getByRole('button',{name:'Confirmer la réception',exact:true}).click();
 await page.getByText('Réception confirmée. Actualisez le catalogue et les transferts.',{exact:true}).waitFor();
 const received=await one('select quantity_on_hand,unit_cost_fcfa from bootik.bk_inventory_balances where item_id=$1 and location_id=$2',[imported.id,other]);assert.equal(Number(received.quantity_on_hand),1);assert.equal(Number(received.unit_cost_fcfa),100);
 await page.getByRole('button',{name:'Se déconnecter',exact:true}).click();await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 await page.setViewportSize({width:1280,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 const manifest=await page.evaluate(async()=>await(await fetch('/manifest.webmanifest')).json());assert.equal(manifest.display,'standalone');assert.equal(errors.length,0,errors.join('\n'));await context.close();
 }finally{if(browser)await browser.close();if(srv.listening)await new Promise(resolve=>srv.close(resolve));await securityDb.end();await paymentDb.end();await db.end();await admin.end()}
});
