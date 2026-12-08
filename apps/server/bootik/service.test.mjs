import {test} from 'node:test';import assert from 'node:assert/strict';import pg from 'pg';import {randomUUID,randomBytes,createHash} from 'node:crypto';import{captureCredit,reconcilePending,confirmRefund}from './payment-worker.mjs';import{createBootikService,verifier}from './service.mjs';
test('real PostgreSQL scoped API: login, trial, catalog, sale, consent, revoke, logout',async()=>{
 const admin=new pg.Pool({connectionString:process.env.BOOTIK_TEST_ADMIN_URL});const db=new pg.Pool({connectionString:process.env.BOOTIK_DATABASE_URL});const securityDb=new pg.Pool({connectionString:process.env.BOOTIK_SECURITY_DATABASE_URL});const provisionDb=new pg.Pool({connectionString:process.env.BOOTIK_PROVISION_DATABASE_URL});const provisionToken=randomBytes(32).toString('hex');const activationKey=randomBytes(32).toString('hex');const handle=createBootikService(db,{securityDb,provisionDb,provisionToken,activationKey});const paymentDb=new pg.Pool({connectionString:process.env.BOOTIK_TEST_PAYMENT_URL});const refundDb=new pg.Pool({connectionString:process.env.BOOTIK_TEST_REFUND_URL});
 const one=async(q,p=[]) => (await admin.query(q,p)).rows[0];
 try{
 const {app_id:a}=await one('select app_id from bootik.bk_app_registration');
 const u=randomUUID(),o=randomUUID(),s=randomUUID(),foreign=randomUUID(),v=randomUUID(),i=randomUUID(),b=randomUUID(),key=randomUUID(),identifier='test-'+u;
 await one('insert into auth.users(id) values($1)',[u]);await one('insert into bootik.bk_organizations(organization_id,app_id,display_name) values($1,$2,$3)',[o,a,'Test']);
 await one('insert into bootik.bk_locations(id,organization_id,app_id,display_name) values($1,$2,$3,$4),($5,$2,$3,$6)',[s,o,a,'Site',foreign,'Other']);
 await one('insert into bootik.bk_members values($1,$2,$3,$4,true)',[o,a,u,'manager']);await one('insert into bootik.bk_member_sites values($1,$2,$3,$4)',[o,a,u,s]);
 const salt=randomBytes(16).toString('hex');await one('insert into bootik.bk_credentials values($1,$2,$3,$4,$5,$6)',[o,a,u,identifier,salt,await verifier('test-only-password',salt)]);
 await one('insert into bootik.bk_activities(id,app_id,organization_id,universe_code,profile_code,display_name,status) values($1,$2,$3,$4,$5,$6,$7)',[v,a,o,'retailer','boutique','Activity','active']);
 await one('insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values($1,$2,$3,$4)',[a,o,v,s]);
 await one('insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,display_name,base_unit_code) values($1,$2,$3,$4,$5,$6,$7)',[i,a,o,v,'SKU','Produit','unit']);
 await one('insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values($1,$2,$3,$4,$5,$6,1)',[a,o,v,i,'unit','base']);
 await one('insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,quantity_on_hand) values($1,$2,$3,$4,$5,$6,10)',[b,a,o,v,s,i]);
 await one('insert into bootik.bk_sale_prices values($1,$2,$3,$4,500)',[i,o,v,a]);
 const installation=randomUUID();const login=await handle('login',{app_id:'BOOTIK',installation_id:installation,platform:'test',identifier,password:'test-only-password',remember_device:true},null);assert.equal(login.status,200);assert.equal(login.body.sites.length,1);assert.equal(login.body.function_code??null,null);assert.match(login.body.scope_stamp,/^[0-9a-f]{32}$/);assert.ok(login.body.offline_until<=login.body.expires_at);assert.ok(login.body.offline_until>login.body.server_now);assert.ok(login.body.refresh_token);
 assert.equal((await handle('refresh',{app_id:'BOOTIK',refresh_token:login.body.refresh_token,installation_id:randomUUID()},null)).status,401);
 const refreshed=await handle('refresh',{app_id:'BOOTIK',refresh_token:login.body.refresh_token,installation_id:installation},null);assert.equal(refreshed.status,200);
 assert.equal((await handle('refresh',{app_id:'BOOTIK',refresh_token:login.body.refresh_token,installation_id:installation},null)).status,401);
 assert.equal((await handle('operation',{app_id:'BOOTIK',site_id:s,action:'catalog',payload:{}},login.body.access_token)).status,401);
 const token=refreshed.body.access_token;
 const call=(action,payload,site=s)=>handle('operation',{app_id:'BOOTIK',site_id:site,action,payload,organization_id:'forged'},token);
 assert.equal((await handle('login',{app_id:'BOOTIK',installation_id:installation,platform:'test',identifier,password:'wrong'},null)).status,401);
 assert.equal((await call('catalog',{},foreign)).status,403);
 assert.equal((await call('entitlement',{universe:'retailer'})).body.result.active,false);
 const sale={balance_id:b,quantity:2,unit_price_fcfa:500,idempotency_key:key};assert.equal((await call('sale',sale)).status,400);
 assert.equal((await call('trial',{universe:'retailer',plan:'access'})).status,200);
 assert.equal((await call('entitlement',{universe:'retailer'})).body.result.plan,'access');const matrix=(await call('entitlement',{universe:'retailer'})).body.result;assert.equal(matrix.matrix_version,'BOOTIK-V1.1-20261126');assert.equal(matrix.capabilities.sales,true);assert.equal(matrix.capabilities.advanced_analytics,false);assert.equal(Object.keys(matrix.capabilities).length,16);
 assert.equal((await call('entitlement',{universe:'retailer'})).body.result.consolidation,false);
 assert.equal((await call('trial',{universe:'distributor',plan:'premium'})).status,400);
 assert.equal((await call('trial',{universe:'retailer',plan:'premium'})).status,200);
 assert.equal((await call('entitlement',{universe:'retailer'})).body.result.plan,'access');
 const secondLogin=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier,password:'test-only-password'},null,'device-test');assert.equal(secondLogin.status,200);
 assert.equal((await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier,password:'test-only-password'},null,'device-test')).status,400);
 const sec=await call('security-state',{});assert.equal(sec.status,200);assert.equal(sec.body.result.sessions.length,2);assert.equal(sec.body.result.sessions.filter(x=>x.current).length,1);
 const revoke={kind:'session-revoke',request_id:randomUUID(),device_session_id:secondLogin.body.device_session_id,reason:'Test révocation'};
 assert.equal((await call('admin-action',revoke)).status,200);assert.equal((await call('admin-action',revoke)).body.result.revoked,true);
 assert.equal((await handle('operation',{app_id:'BOOTIK',site_id:s,action:'catalog',payload:{}},secondLogin.body.access_token)).status,401);
 assert.equal((await call('admin-action',{kind:'session-limit',request_id:randomUUID(),limit:5,reason:'Test interdit'})).status,403);
 assert.equal((await call('admin-action',{...revoke,request_id:randomUUID(),device_session_id:randomUUID()})).status,403);
 const catalog=await call('catalog',{});assert.equal(catalog.status,200);assert.equal(catalog.body.result.items[0].balance_id,b);
 const sold=await call('sale',sale);assert.equal(sold.status,200);assert.equal((await call('sale',sale)).body.result.sale_id,sold.body.result.sale_id);assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),8);
 const sync=await call('sync-sale',sale);assert.equal(sync.status,200);assert.equal(sync.body.state,'acknowledged');assert.equal(sync.body.event_id,key);assert.equal(sync.body.member_id,u);assert.equal(sync.body.result.sale_id,sold.body.result.sale_id);
 const conflict=await call('sync-sale',{...sale,idempotency_key:randomUUID(),quantity:999});assert.equal(conflict.status,200);assert.equal(conflict.body.state,'conflict');
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),8);
 assert.equal((await call('team',{})).body.result.members.length,1);
 const snapshot=async()=> (await call('catalog',{})).body.result.items[0];
 const stock={balance_id:b,stock_kind:'receipt',quantity:3,expected_version:(await snapshot()).stock_version,reason:'Réception test',idempotency_key:randomUUID()};
 const received=await call('sync-stock',stock);assert.equal(received.status,200);assert.equal(received.body.state,'acknowledged');
 assert.equal((await call('sync-stock',stock)).body.result.stock_event_id,received.body.result.stock_event_id);
 assert.equal((await call('sync-stock',{...stock,quantity:4})).body.state,'conflict');
 assert.equal(Number((await snapshot()).quantity_on_hand),11);
 assert.equal((await call('sync-stock',{...stock,idempotency_key:randomUUID()})).body.result.reason,'BOOTIK_STOCK_VERSION_CONFLICT');
 assert.equal((await call('sync-stock',{...stock,idempotency_key:randomUUID()},foreign)).status,403);
 const loss={...stock,stock_kind:'loss',quantity:2,expected_version:(await snapshot()).stock_version,reason:'Perte test',idempotency_key:randomUUID()};
 assert.equal((await call('sync-stock',loss)).body.state,'acknowledged');assert.equal(Number((await snapshot()).quantity_on_hand),9);
 const count={...stock,stock_kind:'count',quantity:6,expected_version:(await snapshot()).stock_version,reason:'Comptage test',idempotency_key:randomUUID()};
 assert.equal((await call('sync-stock',count)).body.state,'acknowledged');assert.equal(Number((await snapshot()).quantity_on_hand),6);
 assert.equal((await call('sync-stock',{...count,idempotency_key:randomUUID(),quantity:0,expected_version:'obsolete'})).body.state,'conflict');
 assert.equal(Number((await one('select count(*) from bootik.bk_stock_event_receipts where organization_id=$1',[o])).count),3);
 await one("update bootik.bk_members set role='staff' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 const denied=await call('sync-stock',{...stock,idempotency_key:randomUUID(),expected_version:(await snapshot()).stock_version});
 assert.equal(denied.body.state,'rejected');assert.equal(denied.body.result.reason,'BOOTIK_SCOPE_DENIED');
 assert.equal(Number((await snapshot()).quantity_on_hand),6);
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 // NAXA Services strict-scope pattern: site membership must not widen an activity restriction.
 await one('update bootik.bk_member_sites set activity_restricted=true where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',[o,a,u,s]);
 assert.deepEqual((await call('catalog',{})).body.result.items,[]);
 assert.equal((await call('sale',sale)).status,403);
 assert.equal((await call('sync-sale',sale)).body.state,'rejected');
 assert.equal((await call('sync-stock',stock)).body.state,'rejected');
 await assert.rejects(db.query('insert into bootik.bk_member_activity_scopes values($1,$2,$3,$4,$5)',[o,a,u,s,v]));
 await one('insert into bootik.bk_member_activity_scopes values($1,$2,$3,$4,$5)',[o,a,u,s,v]);
 assert.equal((await snapshot()).balance_id,b);
 assert.equal((await call('sync-sale',sale)).body.result.sale_id,sold.body.result.sale_id);
 assert.equal((await call('sync-stock',stock)).body.result.stock_event_id,received.body.result.stock_event_id);
 await one('delete from bootik.bk_member_activity_scopes where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4 and activity_id=$5',[o,a,u,s,v]);
 assert.equal((await call('sync-stock',stock)).body.state,'rejected');
 assert.deepEqual((await call('catalog',{})).body.result.items,[]);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),6);
 await one('update bootik.bk_member_sites set activity_restricted=false where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',[o,a,u,s]);
 assert.equal((await call('support',{kind:'screen',consent:false})).status,400);
 const req=await call('support',{kind:'video',consent:true});assert.equal(req.status,200);
 assert.equal((await call('support-cancel',{request_id:req.body.result.request_id})).body.result.cancelled,true);
 // Master-data recipe; previous sales and stock fixtures remain unchanged.
 const newItem={activity_id:v,request_id:randomUUID(),kind:'item',name:' Savon ',sku:' soap-1 ',unit:'unit',price_fcfa:250,barcode:'12345'};
 const created=await call('master-create',newItem);assert.equal(created.status,200);
 assert.equal((await call('master-create',newItem)).body.result.entity_id,created.body.result.entity_id);
 assert.equal((await call('master-create',{...newItem,price_fcfa:999})).status,400);
 assert.equal((await call('master-create',{...newItem,request_id:randomUUID()})).status,400);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where item_id=$1',[created.body.result.entity_id])).quantity_on_hand),0);
 assert.equal((await call('catalog',{})).body.result.items.length,2);
 assert.equal((await call('activities',{})).body.result.activities[0].id,v);
 const partner={activity_id:v,request_id:randomUUID(),kind:'supplier',name:'Fournisseur',phone:'690000000',whatsapp:'+237 690 00 00 00',email:'',terms_days:30};
 assert.equal((await call('master-create',partner)).status,200);
 assert.equal((await call('master-create',{...partner,request_id:randomUUID(),kind:'customer',name:'Client'})).status,200);
 assert.equal((await call('partners',{activity_id:v})).body.result.suppliers[0].whatsapp_phone,'237690000000');
 assert.equal((await call('partners',{activity_id:v})).body.result.customers.length,1);
 assert.equal((await call('dashboard',{})).body.result.revenue_fcfa,'1000');
 await one('update bootik.bk_member_sites set activity_restricted=true where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',[o,a,u,s]);
 assert.equal((await call('master-create',newItem)).status,403);assert.equal((await call('partners',{activity_id:v})).status,403);assert.equal((await call('dashboard',{})).body.result.sales_count,'0');
 await one('update bootik.bk_member_sites set activity_restricted=false where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',[o,a,u,s]);
 await one("update bootik.bk_members set role='staff' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 assert.equal((await call('master-create',{...newItem,request_id:randomUUID()})).status,403);
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 const lotInput={...newItem,request_id:randomUUID(),sku:'LOT-1',barcode:'56789',lot_code:'L-01',expiry:'2099-12-31',location:'Rayon A',minimum_quantity:2,target_quantity:8};
 const lotResult=await call('master-create',lotInput);assert.equal(lotResult.status,200);
 const lotRow=(await call('catalog',{})).body.result.items.find(x=>x.item_id===lotResult.body.result.entity_id);
 assert.equal(lotRow.lot_code,'L-01');assert.equal(lotRow.storage_label,'Rayon A');assert.equal(Number(lotRow.minimum_quantity),2);assert.equal(Number(lotRow.quantity_on_hand),0);
 assert.equal((await call('master-create',{...lotInput,request_id:randomUUID(),sku:'BAD-LOT',barcode:'',expiry:'2020-01-01'})).status,400);
 assert.equal((await call('sync-stock',{...stock,idempotency_key:randomUUID(),quantity:0.5,expected_version:(await call('catalog',{})).body.result.items.find(x=>x.balance_id===b).stock_version})).body.state,'conflict');
 assert.equal((await call('sync-sale',{...sale,idempotency_key:randomUUID(),quantity:0.5})).body.state,'conflict');
 // Build real 5,100-item catalogue in one SQL statement, then walk pages without loss.
 await one("with new_items as (insert into bootik.bk_catalog_items(app_id,organization_id,activity_id,sku,display_name,base_unit_code) select $1,$2,$3,'BULK-'||n,'Reference '||n,'unit' from generate_series(1,5100) n returning id,app_id,organization_id,activity_id), units as (insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) select app_id,organization_id,activity_id,id,'unit','base',1 from new_items), prices as (insert into bootik.bk_sale_prices(item_id,organization_id,activity_id,app_id,unit_price_fcfa) select id,organization_id,activity_id,app_id,100 from new_items) insert into bootik.bk_inventory_balances(app_id,organization_id,activity_id,location_id,item_id) select app_id,organization_id,activity_id,$4,id from new_items",[a,o,v,s]);
 let cursor=null,seen=new Set();do{const page=await call('catalog',cursor?{cursor}:{});assert.equal(page.status,200);assert.ok(page.body.result.items.length<=500);for(const row of page.body.result.items){assert.ok(!seen.has(row.balance_id));seen.add(row.balance_id)}cursor=page.body.result.next_cursor}while(cursor);
 assert.equal(seen.size,5103);
 assert.equal((await call('catalog',{cursor:'forged'})).status,400);
 // Multi-line count rollback and separate transfer shipment/receipt.
 const currentB=await one('select updated_at::text as stock_version from bootik.bk_inventory_balances where id=$1',[b]);
 const batch={batch_id:randomUUID(),activity_id:v,reason:'Inventaire collectif',lines:[{balance_id:b,event_id:randomUUID(),quantity:7,expected_version:currentB.stock_version},{balance_id:lotRow.balance_id,event_id:randomUUID(),quantity:2,expected_version:'stale'}]};
 assert.equal((await call('count-batch',batch)).status,400);assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),6);
 const good={...batch,lines:[batch.lines[0],{...batch.lines[1],expected_version:lotRow.stock_version}]};
 assert.equal((await call('count-batch',good)).status,200);assert.equal((await call('count-batch',good)).body.result.batch_id,batch.batch_id);
 assert.equal((await call('count-batch',{...good,reason:'Different'})).status,400);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),7);
 await one('insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values($1,$2,$3,$4)',[a,o,v,foreign]);
 const shipped={destination_site:foreign,balance_id:b,transfer_id:randomUUID(),quantity:3,expected_version:(await one('select updated_at::text as version from bootik.bk_inventory_balances where id=$1',[b])).version,reason:'Transfert test'};
 assert.equal((await call('transfer-ship',shipped)).status,200);assert.equal((await call('transfer-ship',shipped)).body.result.transfer_id,shipped.transfer_id);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),4);
 assert.equal(Number((await one('select count(*) from bootik.bk_inventory_balances where location_id=$1 and item_id=$2',[foreign,i])).count),0);
 const receivedPart={transfer_id:shipped.transfer_id,receipt_id:randomUUID(),quantity:2,reason:'Réception partielle'};
 assert.equal((await call('transfer-receive',receivedPart,foreign)).status,403);
 await one('insert into bootik.bk_member_sites(organization_id,app_id,user_id,location_id) values($1,$2,$3,$4)',[o,a,u,foreign]);
 assert.equal((await call('transfer-receive',receivedPart,foreign)).status,200);assert.equal((await call('transfer-receive',receivedPart,foreign)).body.result.receipt_id,receivedPart.receipt_id);
 assert.equal((await call('transfer-receive',{...receivedPart,receipt_id:randomUUID(),quantity:2},foreign)).status,400);
 assert.equal((await call('transfer-receive',{...receivedPart,receipt_id:randomUUID(),quantity:1},foreign)).status,200);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where location_id=$1 and item_id=$2',[foreign,i])).quantity_on_hand),3);
 assert.equal(Number((await call('transfers',{},foreign)).body.result.transfers[0].received),3);
 await one('delete from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',[o,a,u,foreign]);
 // Import uses explicit preview, preserves leading zeros, creates an opening movement only.
 const csv='nom;sku;unite;prix_fcfa;code_barres;quantite_initiale;categorie\nProduit import;IMP-1;unit;500;000123;4;Epicerie';
 const tmpl=await call('stock-template',{activity_id:v});assert.equal(tmpl.status,200);assert.ok(tmpl.body.result.csv.includes('quantite_initiale'));
 const preview=await call('stock-import-preview',{activity_id:v,csv});assert.equal(preview.body.result.rows[0].status,'create');assert.equal(preview.body.result.rows[0].data.barcode,'000123');
 const imported={activity_id:v,csv,batch_id:randomUUID()};const ir=await call('stock-import-apply',imported);assert.equal(ir.status,200);assert.equal((await call('stock-import-apply',imported)).body.result.report[0].item_id,ir.body.result.report[0].item_id);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where item_id=$1',[ir.body.result.report[0].item_id])).quantity_on_hand),4);
 assert.equal((await one('select movement_code from bootik.bk_inventory_movements where item_id=$1',[ir.body.result.report[0].item_id])).movement_code,'opening');
 assert.equal((await call('stock-import-preview',{activity_id:v,csv})).body.result.rows[0].reason,'REFERENCE_EXISTANTE');
 assert.equal((await call('stock-import-apply',{...imported,batch_id:randomUUID()})).status,400);
 const mixed=csv+'\nProduit nouveau;IMP-2;unit;500;000124;2;Epicerie';
 assert.equal((await call('stock-import-apply',{activity_id:v,csv:mixed,batch_id:randomUUID()})).status,400);
 assert.equal(Number((await one("select count(*) from bootik.bk_catalog_items where organization_id=$1 and sku='IMP-2'",[o])).count),0);

 // C04/P3: explicit historical opening value, not a new purchase or sale.
 const openingCsv='nom;sku;unite;prix_fcfa;quantite_initiale;valeur_stock_ouverture_fcfa\nStock historique;IMP-OPEN;unit;500;4;600';
 const openingRequest={activity_id:v,csv:openingCsv,batch_id:randomUUID()};
 const openingPreview=await call('stock-import-preview',{activity_id:v,csv:openingCsv});
 assert.equal(openingPreview.body.result.rows[0].opening_value_fcfa,600);
 const openingResult=await call('stock-import-apply',openingRequest);assert.equal(openingResult.status,200);
 const openingItem=openingResult.body.result.report[0].item_id;
 const openingBalance=await one('select id,quantity_on_hand,unit_cost_fcfa from bootik.bk_inventory_balances where item_id=$1',[openingItem]);
 assert.equal(Number(openingBalance.quantity_on_hand),4);assert.equal(Number(openingBalance.unit_cost_fcfa),150);
 const openingReceipt=await one('select kind,landed_cost_fcfa from bootik.bk_stock_event_receipts where balance_id=$1',[openingBalance.id]);
 assert.equal(openingReceipt.kind,'opening');assert.equal(Number(openingReceipt.landed_cost_fcfa),600);
 const openingReplay=await call('stock-import-apply',openingRequest);assert.equal(openingReplay.status,200);assert.deepEqual(openingReplay.body.result,openingResult.body.result);
 assert.equal(Number((await one('select count(*) from bootik.bk_inventory_movements where item_id=$1',[openingItem])).count),1);
 assert.equal((await call('stock-import-apply',{...openingRequest,csv:openingCsv.replace(';600',';601')})).status,400);
 const legacyBalance=await one('select unit_cost_fcfa from bootik.bk_inventory_balances where item_id=$1',[ir.body.result.report[0].item_id]);assert.equal(legacyBalance.unit_cost_fcfa,null);
 for(const value of ['-1','1.5','9007199254740992']){
  const bad=await call('stock-import-preview',{activity_id:v,csv:openingCsv.replace(';600',';'+value)});
  assert.equal(bad.body.result.rows[0].reason,'VALEUR_OUVERTURE_INVALIDE');
 }
 const zero=await call('stock-import-preview',{activity_id:v,csv:openingCsv.replace(';4;600',';0;600')});
 assert.equal(zero.body.result.rows[0].reason,'VALEUR_OUVERTURE_INVALIDE');

 // C04/P4: actual atomic API segments, durable receipts and rollback on a late conflict.
 const {planStockCsv}=await import('./stock-import.mjs');
 const migrationHeader='nom;sku;unite;prix_fcfa;quantite_initiale;valeur_stock_ouverture_fcfa';
 const migrationRows=Array.from({length:61},(_,n)=>'Migration '+n+';MIG-P4-'+n+';unit;500;2;300');
 const migrationPlan=planStockCsv('boutique',[migrationHeader,...migrationRows].join('\n'),(kind,data)=>data,{site_id:s,activity_id:v});
 assert.deepEqual(migrationPlan.issues,[]);assert.equal(migrationPlan.segments.length,3);
 const migratedIds=new Set();
 for(const segment of migrationPlan.segments){
  const req={activity_id:v,csv:segment.csv,batch_id:randomUUID()};
  const denied=await call('stock-import-apply',req,foreign);assert.equal(denied.status,403);
  const accepted=await call('stock-import-apply',req);assert.equal(accepted.status,200);
  assert.equal(accepted.body.result.report.length,segment.last_record-segment.first_record+1);
  const replay=await call('stock-import-apply',req);assert.equal(replay.status,200);assert.deepEqual(replay.body.result,accepted.body.result);
  for(const item of accepted.body.result.report){assert.ok(!migratedIds.has(item.item_id));migratedIds.add(item.item_id)}
 }
 assert.equal(migratedIds.size,61);
 const migrated=await one("select count(*) as items,sum(b.quantity_on_hand) as quantity,sum(b.quantity_on_hand*b.unit_cost_fcfa) as value from bootik.bk_catalog_items c join bootik.bk_inventory_balances b on b.item_id=c.id where c.organization_id=$1 and c.activity_id=$2 and b.location_id=$3 and c.sku like 'MIG-P4-%'",[o,v,s]);
 assert.equal(Number(migrated.items),61);assert.equal(Number(migrated.quantity),122);assert.equal(Number(migrated.value),18300);
 const movementCount=await one("select count(*) as total,count(*) filter(where m.movement_code='opening') as openings from bootik.bk_inventory_movements m join bootik.bk_catalog_items c on c.id=m.item_id where c.organization_id=$1 and c.activity_id=$2 and m.location_id=$3 and c.sku like 'MIG-P4-%'",[o,v,s]);
 assert.equal(Number(movementCount.total),61);assert.equal(Number(movementCount.openings),61);
 const rollbackReq={activity_id:v,batch_id:randomUUID(),csv:[migrationHeader,'Doit annuler;MIG-ROLLBACK;unit;500;2;300',migrationRows[0]].join('\n')};
 assert.equal((await call('stock-import-apply',rollbackReq)).status,400);
 assert.equal(Number((await one("select count(*) from bootik.bk_catalog_items where organization_id=$1 and activity_id=$2 and sku='MIG-ROLLBACK'",[o,v])).count),0);
 assert.equal(Number((await one('select count(*) from bootik.bk_stock_imports where id=$1',[rollbackReq.batch_id])).count),0);
 // FEFO over multiple lots: early first, later second, no partial sale on insufficient stock.
 const fresh=await call('master-create',{...newItem,request_id:randomUUID(),sku:'FEFO-1',barcode:'',lot_code:'FIRST',expiry:'2098-01-01'});assert.equal(fresh.status,200);
 const product=fresh.body.result.entity_id;
 const locate=async(code)=>await one('select b.id,b.updated_at::text as version,b.quantity_on_hand from bootik.bk_inventory_balances b join bootik.bk_product_lots l on l.id=b.lot_id where b.item_id=$1 and b.location_id=$2 and l.lot_code=$3',[product,s,code]);
 const extra={item_id:product,request_id:randomUUID(),kind:'lot',lot_code:'SECOND',expiry:'2099-01-01',origin:''};
 const setup=await call('stock-setup',extra);assert.equal(setup.status,200);assert.equal((await call('stock-setup',extra)).body.result.setup_id,setup.body.result.setup_id);
 for(const code of ['FIRST','SECOND']){const x=await locate(code);assert.equal((await call('sync-stock',{balance_id:x.id,stock_kind:'receipt',quantity:4,expected_version:x.version,reason:'Réception FEFO',idempotency_key:randomUUID()})).body.state,'acknowledged')}
 const firstLot=await locate('FIRST'),secondLot=await locate('SECOND');
 assert.equal((await call('sync-sale',{balance_id:secondLot.id,idempotency_key:randomUUID(),quantity:1,unit_price_fcfa:250})).body.result.reason,'BOOTIK_FEFO_REQUIRED');
 const group={item_id:product,idempotency_key:randomUUID(),unit_code:'unit',quantity:5,unit_price_fcfa:250};
 assert.equal((await call('sync-item-sale',group)).body.state,'acknowledged');assert.equal((await call('sync-item-sale',group)).body.result.sale_group_id,group.idempotency_key);
 assert.equal(Number((await locate('FIRST')).quantity_on_hand),0);assert.equal(Number((await locate('SECOND')).quantity_on_hand),3);
 assert.equal((await call('sync-item-sale',{...group,idempotency_key:randomUUID(),quantity:10})).body.state,'conflict');assert.equal(Number((await locate('SECOND')).quantity_on_hand),3);
 // Multi-site units require full activity scope.
 const unitReq={item_id:product,request_id:randomUUID(),kind:'unit',unit_code:'pack',factor:2};
 assert.equal((await call('stock-setup',unitReq)).status,403);
 await one('insert into bootik.bk_member_sites(organization_id,app_id,user_id,location_id) values($1,$2,$3,$4)',[o,a,u,foreign]);
 assert.equal((await call('stock-setup',unitReq)).status,200);
 const converted={...group,idempotency_key:randomUUID(),unit_code:'pack',quantity:1};assert.equal((await call('sync-item-sale',converted)).body.state,'acknowledged');assert.equal(Number((await locate('SECOND')).quantity_on_hand),1);
 await one('delete from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',[o,a,u,foreign]);
 // Weighted cost remains unknown for historical uncosted stock; cost snapshots are immutable.
 const costedItem=await call('master-create',{...newItem,request_id:randomUUID(),sku:'COST-1',barcode:'',minimum_quantity:2,target_quantity:10});assert.equal(costedItem.status,200);
 const costBalance=async()=>await one('select id,quantity_on_hand,unit_cost_fcfa,updated_at::text as version from bootik.bk_inventory_balances where item_id=$1 and location_id=$2',[costedItem.body.result.entity_id,s]);
 const costReceipt=async(q,cost)=>{const x=await costBalance();return {balance_id:x.id,stock_kind:'receipt',quantity:q,landed_cost_fcfa:cost,expected_version:x.version,reason:'Réception valorisée',idempotency_key:randomUUID()}};
 const c1=await costReceipt(10,1000);assert.equal((await call('sync-stock',c1)).body.state,'acknowledged');assert.equal((await call('sync-stock',c1)).body.state,'acknowledged');
 assert.equal(Number((await costBalance()).unit_cost_fcfa),100);
 const c2=await costReceipt(10,2000);assert.equal((await call('sync-stock',c2)).body.state,'acknowledged');assert.equal(Number((await costBalance()).unit_cost_fcfa),150);
 assert.equal((await call('sync-stock',{...c2,landed_cost_fcfa:1})).body.state,'conflict');
 const cb=await costBalance();const cv=await call('sync-sale',{balance_id:cb.id,quantity:2,unit_price_fcfa:250,idempotency_key:randomUUID()});assert.equal(cv.body.state,'acknowledged');
 const costs=await one('select unit_cost_snapshot_fcfa,cost_of_goods_fcfa,gross_margin_fcfa from bootik.bk_sales where id=$1',[cv.body.result.sale_id]);assert.equal(Number(costs.cost_of_goods_fcfa),300);assert.equal(Number(costs.gross_margin_fcfa),200);
 const health=await call('stock-health',{});assert.equal(health.status,200);assert.equal(Number(health.body.result.items.find(x=>x.sku==='COST-1').valuation_fcfa),2700);
 const c3=await costReceipt(1,null);assert.equal((await call('sync-stock',c3)).body.state,'acknowledged');assert.equal((await costBalance()).unit_cost_fcfa,null);assert.equal(Number((await one('select cost_of_goods_fcfa from bootik.bk_sales where id=$1',[cv.body.result.sale_id])).cost_of_goods_fcfa),300);
 await one("update bootik.bk_members set role='staff' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);assert.equal((await call('stock-health',{})).status,400);
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 // NAXA Services purchase adaptation: no stock or debt until receipt; cost and payment independent.
 const supplier=(await call('partners',{activity_id:v})).body.result.suppliers[0].id;
 const purchase={order_id:randomUUID(),supplier_id:supplier,balance_id:cb.id,reference:'ACHAT-TEST',quantity:10,unit_cost_fcfa:100};
 const before=Number((await costBalance()).quantity_on_hand);
 assert.equal((await call('purchase-create',purchase)).status,200);assert.equal((await call('purchase-create',purchase)).body.result.order_id,purchase.order_id);
 assert.equal((await call('purchase-create',{...purchase,quantity:11})).status,400);
 assert.equal(Number((await costBalance()).quantity_on_hand),before);
 const pay={order_id:purchase.order_id,payment_id:randomUUID(),amount_fcfa:250,method:'bank',reference:'BANK-TEST'};
 assert.equal((await call('purchase-pay',pay)).status,400);
 const receiptP={order_id:purchase.order_id,receipt_id:randomUUID(),quantity:4,freight_fcfa:50};
 assert.equal((await call('purchase-receive',receiptP,foreign)).status,403);
 assert.equal((await call('purchase-receive',receiptP)).status,200);
 assert.equal((await call('purchase-receive',receiptP)).body.result.receipt_id,receiptP.receipt_id);
 assert.equal(Number((await costBalance()).quantity_on_hand),before+4);
 assert.equal((await call('purchase-receive',{...receiptP,receipt_id:randomUUID(),quantity:7})).status,400);
 assert.equal((await call('purchase-pay',pay)).status,200);assert.equal((await call('purchase-pay',pay)).body.result.payment_id,pay.payment_id);
 assert.equal((await call('purchase-pay',{...pay,payment_id:randomUUID(),reference:'OVERPAY',amount_fcfa:151})).status,400);

 // Shared business operations: retailer and distributor have isolated records and separate entitlements.
 const today=(await one("select (now() at time zone 'Africa/Douala')::date::text as d")).d;
 const overview=await call('business-overview',{activity_id:v,days:7});assert.equal(overview.status,200);
 assert.equal(overview.body.result.universe,'retailer');assert.equal(Number(overview.body.result.supplier_payable_fcfa),150);
 assert.equal(Number(overview.body.result.open_purchase_orders),1);
 assert.equal((await call('business-overview',{activity_id:v,days:2})).status,400);
 const prediction=await call('stock-forecast',{activity_id:v,days:7,lead_days:3});assert.equal(prediction.status,200);assert.equal(prediction.body.result.inbound_included,false);assert.equal(prediction.body.result.open_purchase_timing,'unknown');assert.equal(Number(prediction.body.result.items.find(x=>x.item_id===costedItem.body.result.entity_id).open_purchase_quantity),6);assert.equal(prediction.body.result.requires_human_approval,true);assert.equal((await call('stock-forecast',{activity_id:v,days:7,lead_days:0})).status,400);assert.equal((await call('stock-forecast',{activity_id:randomUUID(),days:7,lead_days:3})).status,403);assert.notEqual((await call('site-summary',{universe:'retailer',days:7})).status,200);
 assert.equal((await call('business-overview',{activity_id:randomUUID(),days:7})).status,403);
 assert.equal((await call('business-overview',{activity_id:v,days:7},foreign)).status,403);
 const task={activity_id:v,request_id:randomUUID(),kind:'create',partner_kind:'supplier',partner_id:supplier,due_date:today,note:'Relancer la livraison'};
 assert.equal((await call('followup-action',task)).body.result.event_id,task.request_id);
 assert.equal((await call('followup-action',task)).body.result.event_id,task.request_id);
 assert.equal((await call('followup-action',{...task,note:'Autre objet'})).status,400);
 assert.equal((await call('followup-action',{...task,request_id:randomUUID(),partner_id:randomUUID()})).status,403);
 const listed=await call('followup-list',{activity_id:v});assert.equal(listed.status,200);assert.equal(listed.body.result.items.find(x=>x.id===task.request_id).state,'open');
 const done={activity_id:v,request_id:randomUUID(),kind:'complete',task_id:task.request_id,note:'Livraison confirmée par téléphone'};
 assert.equal((await call('followup-action',done)).body.result.event_id,done.request_id);
 assert.equal((await call('followup-action',done)).body.result.event_id,done.request_id);
 assert.equal((await call('followup-action',{...done,request_id:randomUUID()})).status,400);
 assert.equal((await call('followup-list',{activity_id:v})).body.result.items.find(x=>x.id===task.request_id).state,'completed');
 await assert.rejects(db.query('delete from bootik.bk_followup_events where id=$1',[task.request_id]));
 const dist=randomUUID(),distSupplier=randomUUID(),distItem=randomUUID(),distBal=randomUUID();
 await one("insert into bootik.bk_activities(id,app_id,organization_id,universe_code,profile_code,display_name,status) values($1,$2,$3,'distributor','alimentaire_fmcg','Distribution test','active')",[dist,a,o]);
 await one('insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values($1,$2,$3,$4)',[a,o,dist,s]);
 assert.equal((await call('business-overview',{activity_id:dist,days:7})).status,403);
 await one("insert into bootik.bk_paid_periods(organization_id,app_id,universe,plan,months,amount_fcfa,provider_reference,starts_at,ends_at) values($1,$2,'distributor','access',1,10000,$3,now()-interval '1 minute',now()+interval '1 month')",[o,a,'TEST-DIST-'+dist]);
 await one("insert into bootik.bk_suppliers(id,app_id,organization_id,activity_id,display_name) values($1,$2,$3,$4,'Fournisseur distribution')",[distSupplier,a,o,dist]);
 await one("insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,display_name,base_unit_code) values($1,$2,$3,$4,'DIST-TEST','Article distribution','unit')",[distItem,a,o,dist]);
 await one("insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values($1,$2,$3,$4,'unit','base',1)",[a,o,dist,distItem]);
 await one('insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,quantity_on_hand) values($1,$2,$3,$4,$5,$6,2)',[distBal,a,o,dist,s,distItem]);
 await one("insert into bootik.bk_reorder_policies(app_id,organization_id,activity_id,location_id,item_id,minimum_quantity,target_quantity) values($1,$2,$3,$4,$5,3,10)",[a,o,dist,s,distItem]);
 const distOrder={order_id:randomUUID(),supplier_id:distSupplier,balance_id:distBal,reference:'DIST-ACHAT',quantity:5,unit_cost_fcfa:100};
 assert.equal((await call('purchase-create',distOrder)).status,200);
 const dview=await call('business-overview',{activity_id:dist,days:7});assert.equal(dview.status,200);assert.equal(dview.body.result.universe,'distributor');
 assert.equal(Number(dview.body.result.supplier_payable_fcfa),0);assert.equal(Number(dview.body.result.replenishment[0].suggested_quantity),3);
 assert.equal(Number(dview.body.result.replenishment[0].open_purchase_quantity),5);
 assert.equal((await call('followup-list',{activity_id:dist})).body.result.total,0);
 assert.equal((await call('followup-action',{...task,activity_id:dist,request_id:randomUUID()})).status,403);
 const dTask={...task,activity_id:dist,request_id:randomUUID(),partner_id:distSupplier};
 assert.equal((await call('followup-action',dTask)).status,200);
 assert.equal((await call('followup-list',{activity_id:dist})).body.result.total,1);
 assert.equal((await call('followup-action',{...done,activity_id:dist,request_id:randomUUID()})).status,403);
 assert.equal((await call('followup-list',{activity_id:v})).body.result.total,1);
 await one("update bootik.bk_members set role='staff' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 assert.equal((await call('business-overview',{activity_id:v,days:7})).status,403);assert.equal((await call('followup-list',{activity_id:v})).status,403);
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);


 assert.equal((await call('purchase-receive',{...receiptP,receipt_id:randomUUID(),quantity:6,freight_fcfa:0})).status,200);
 const po=(await call('purchases',{activity_id:v})).body.result.orders.find(x=>x.id===purchase.order_id);assert.equal(po.state,'received');assert.equal(Number(po.payable_fcfa),750);
 await one("update bootik.bk_members set role='staff' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);assert.equal((await call('purchase-receive',receiptP)).status,403);
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);

 // Multi-line header: rollback for invalid second line, stable receipts, no phantom inventory/debt.
 const groupId=randomUUID(),groupLines=[{balance_id:b,quantity:2,unit_cost_fcfa:50},{balance_id:cb.id,quantity:3,unit_cost_fcfa:100}];
 const purchaseGroupPayload={activity_id:v,group_id:groupId,supplier_id:supplier,reference:'TEST-GROUP',lines:groupLines};
 const groupStockBefore=Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand);
 assert.equal((await call('purchase-group-create',{...purchaseGroupPayload,lines:[groupLines[0],{...groupLines[1],balance_id:distBal}]})).status,403);
 assert.equal(Number((await one("select count(*) from bootik.bk_purchase_orders where organization_id=$1 and reference like 'TEST-GROUP/%'",[o])).count),0);
 assert.equal((await call('purchase-group-create',purchaseGroupPayload)).body.result.group_id,groupId);
 assert.equal((await call('purchase-group-create',purchaseGroupPayload)).body.result.group_id,groupId);
 assert.equal((await call('purchase-group-create',{...purchaseGroupPayload,lines:[groupLines[0],{...groupLines[1],quantity:4}]})).status,400);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),groupStockBefore);
 const grouped=(await call('purchase-group-list',{activity_id:v})).body.result.items.find(x=>x.id===groupId);
 assert.equal(grouped.line_count,2);assert.equal(Number(grouped.ordered_fcfa),400);assert.equal(Number(grouped.payable_fcfa),0);
 assert.equal((await call('purchase-group-list',{activity_id:dist})).body.result.items.length,0);
 assert.equal((await call('purchase-group-create',{...purchaseGroupPayload,group_id:randomUUID(),reference:'DIST-FAIL',activity_id:dist,supplier_id:distSupplier})).status,403);
 await assert.rejects(db.query('delete from bootik.bk_purchase_groups where id=$1',[groupId]));


 // Finance plan, balanced journal and explicit source posting: scope and exact amounts.
 await one("update bootik.bk_members set role='promoteur' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 const fa1=randomUUID(),fa2=randomUUID();
 const fAccount={activity_id:v,request_id:fa1,code:'TEST-CASH',label:'Caisse test',category:'cash'};
 assert.equal((await call('finance-account-create',fAccount)).body.result.account_id,fa1);
 assert.equal((await call('finance-account-create',fAccount)).body.result.account_id,fa1);
 assert.equal((await call('finance-account-create',{...fAccount,label:'Autre libellé'})).status,400);
 assert.equal((await call('finance-account-create',{...fAccount,request_id:fa2,code:'TEST-REV',label:'Produits test',category:'revenue'})).status,200);
 const fState=await call('finance-state',{activity_id:v,sites:[s],days:30});assert.equal(fState.status,200);assert.equal(fState.body.result.accounts.length,2);
 assert.equal((await call('finance-state',{activity_id:v,sites:[s,foreign],days:30})).status,403);
 const fPost={activity_id:v,request_id:randomUUID(),journal:'general',label:'Écriture test',source_kind:'manual',entry_date:today,lines:[{account_id:fa1,debit_fcfa:'1000',credit_fcfa:'0'},{account_id:fa2,debit_fcfa:'0',credit_fcfa:'1000'}]};
 assert.equal((await call('finance-post',{...fPost,lines:[fPost.lines[0],{...fPost.lines[1],credit_fcfa:'999'}]})).status,400);
 assert.equal((await call('finance-post',{...fPost,lines:[fPost.lines[0],{...fPost.lines[1],account_id:fa1}]})).status,400);
 assert.equal((await call('finance-post',fPost)).body.result.entry_id,fPost.request_id);
 assert.equal((await call('finance-post',fPost)).body.result.entry_id,fPost.request_id);
 const fSource=fState.body.result.pending.find(x=>x.kind==='purchase_receipt'&&x.source_id===receiptP.receipt_id);assert.ok(fSource);
 const fSourcePost={...fPost,request_id:randomUUID(),source_kind:fSource.kind,source_id:fSource.source_id,entry_date:null,lines:[{account_id:fa1,debit_fcfa:fSource.amount_fcfa,credit_fcfa:'0'},{account_id:fa2,debit_fcfa:'0',credit_fcfa:fSource.amount_fcfa}]};
 assert.equal((await call('finance-post',{...fSourcePost,lines:fPost.lines})).status,400);
 assert.equal((await call('finance-post',fSourcePost)).status,200);
 assert.equal((await call('finance-post',{...fSourcePost,request_id:randomUUID()})).status,400);
 const fAfter=await call('finance-state',{activity_id:v,sites:[s],days:30});assert.equal(fAfter.body.result.total_debit_fcfa,'1400');assert.equal(fAfter.body.result.total_credit_fcfa,'1400');assert.equal(fAfter.body.result.entry_count,2);
 assert.ok(!fAfter.body.result.pending.some(x=>x.kind===fSource.kind&&x.source_id===fSource.source_id));
 assert.equal((await call('finance-state',{activity_id:dist,sites:[s],days:30})).body.result.accounts.length,0);
 assert.equal((await call('finance-post',{...fPost,activity_id:dist,request_id:randomUUID()})).status,403);
 await one('insert into bootik.bk_member_sites(organization_id,app_id,user_id,location_id) values($1,$2,$3,$4)',[o,a,u,foreign]);
 const fOther=await call('finance-post',{...fPost,request_id:randomUUID()},foreign);assert.equal(fOther.status,200);
 assert.equal((await call('finance-state',{activity_id:v,sites:[s,foreign],days:30})).status,403); // ACCESS must not consolidate even authorized sites.
 const premiumFixture=randomUUID();
 await one("insert into bootik.bk_paid_periods(id,organization_id,app_id,universe,plan,months,amount_fcfa,provider_reference,starts_at,ends_at) values($1,$2,$3,'retailer','premium',1,10000,$4,now()-interval '1 minute',now()+interval '1 month')",[premiumFixture,o,a,'TEST-CONSOLIDATION-'+premiumFixture]);
 assert.equal((await call('entitlement',{universe:'retailer'})).body.result.plan,'premium');
 const fMulti=await call('finance-state',{activity_id:v,sites:[s,foreign],days:30});assert.equal(fMulti.status,200);assert.equal(fMulti.body.result.site_totals.length,2);assert.equal(fMulti.body.result.total_debit_fcfa,'2400');assert.equal(fMulti.body.result.total_credit_fcfa,'2400');
 await one('delete from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',[o,a,u,foreign]);
 assert.equal((await call('finance-state',{activity_id:v,sites:[s,foreign],days:30})).status,403); // PREMIUM still cannot read an unassigned site.
 await one('delete from bootik.bk_paid_periods where id=$1',[premiumFixture]);
 assert.equal((await call('entitlement',{universe:'retailer'})).body.result.plan,'access');
 await assert.rejects(db.query('delete from bootik.bk_finance_entries where id=$1',[fPost.request_id]));
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 assert.equal((await call('finance-account-create',{...fAccount,request_id:randomUUID(),code:'REFUSED'})).status,403);


 // NAXA SERVICES pattern: versioned goals and recurring expenses, actual amount and linked journal.
 const goalId=randomUUID(),goal={activity_id:v,request_id:goalId,period_type:'daily',period_start:today,target_fcfa:'10000',reason:'Objectif initial'};
 assert.equal((await call('objective-create',goal)).body.result.event_id,goalId);
 assert.equal((await call('objective-create',goal)).body.result.event_id,goalId);
 assert.equal((await call('objective-create',{...goal,target_fcfa:'20000'})).status,400);
 assert.equal((await call('objective-create',{...goal,request_id:randomUUID(),target_fcfa:'12000',reason:'Révision test'})).status,200);
 const goalState=(await call('objective-state',{activity_id:v})).body.result;assert.equal(goalState.items[0].version,2);assert.equal(goalState.items[0].target_fcfa,'12000');assert.equal(goalState.items[0].projection_fcfa,null);
 assert.equal((await call('objective-state',{activity_id:dist})).body.result.items.length,0);
 assert.equal((await call('objective-state',{activity_id:v},foreign)).status,403);
 const chargeId=randomUUID(),charge={activity_id:v,request_id:chargeId,kind:'plan',label:'Loyer test',category:'rent',cadence:'monthly',first_due:today,ends_on:(await one("select ($1::date+interval '3 months')::date::text as d",[today])).d,expected_fcfa:'1000',cost_center:'Boutique'};
 assert.equal((await call('charge-action',charge)).body.result.event_id,chargeId);
 assert.equal((await call('charge-action',charge)).body.result.event_id,chargeId);
 assert.equal((await call('charge-action',{...charge,expected_fcfa:'999'})).status,400);
 const occId=randomUUID(),occ={activity_id:v,request_id:occId,kind:'occurrence',plan_id:chargeId,due_date:today,actual_fcfa:'1200',reference:'FACT-1'};
 assert.equal((await call('charge-action',occ)).body.result.event_id,occId);
 assert.equal((await call('charge-action',occ)).body.result.event_id,occId);
 assert.equal((await call('charge-action',{...occ,request_id:randomUUID()})).status,400);
 const cState=(await call('charge-state',{activity_id:v})).body.result;assert.equal(cState.confirmed_outstanding_fcfa,'1200');assert.ok(cState.items.some(x=>x.occurrence_id===occId&&x.state==='open'));
 assert.ok(Number(cState.planned_unconfirmed_fcfa)>=1000);
 assert.equal((await call('charge-action',{...occ,activity_id:dist,request_id:randomUUID()})).status,403);
 assert.equal((await call('charge-action',{activity_id:v,request_id:randomUUID(),kind:'settle',occurrence_id:occId,entry_id:fPost.request_id})).status,400);
 await one("update bootik.bk_members set role='promoteur' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 const expId=randomUUID();assert.equal((await call('finance-account-create',{activity_id:v,request_id:expId,code:'TEST-EXP',label:'Loyer test',category:'expense'})).status,200);
 const payCharge=async(amount,entryId)=>call('finance-post',{...fPost,request_id:entryId,label:'Règlement charge test',lines:[{account_id:expId,debit_fcfa:amount,credit_fcfa:'0'},{account_id:fa1,debit_fcfa:'0',credit_fcfa:amount}]});
 const cp1=randomUUID(),cp2=randomUUID(),cp3=randomUUID();assert.equal((await payCharge('500',cp1)).status,200);assert.equal((await payCharge('700',cp2)).status,200);assert.equal((await payCharge('1',cp3)).status,200);
 const settle={activity_id:v,request_id:randomUUID(),kind:'settle',occurrence_id:occId,entry_id:cp1};
 assert.equal((await call('charge-action',settle)).status,200);assert.equal((await call('charge-action',settle)).status,200);
 assert.equal((await call('charge-action',{...settle,request_id:randomUUID()})).status,400);
 assert.equal((await call('charge-state',{activity_id:v})).body.result.confirmed_outstanding_fcfa,'700');
 assert.equal((await call('charge-action',{...settle,request_id:randomUUID(),entry_id:cp2})).status,200);
 assert.equal((await call('charge-action',{...settle,request_id:randomUUID(),entry_id:cp3})).status,400);
 const closedCharge=(await call('charge-state',{activity_id:v})).body.result;assert.equal(closedCharge.confirmed_outstanding_fcfa,'0');assert.ok(closedCharge.items.some(x=>x.occurrence_id===occId&&x.state==='settled_recorded'));
 await assert.rejects(db.query('delete from bootik.bk_charge_settlements where occurrence_id=$1',[occId]));
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);


 // Staff self-only attendance, immutable GPS proof and valid transitions.
 const att=(kind,extra={})=>({activity_id:v,request_id:randomUUID(),kind,...extra});
 assert.equal((await call('attendance-record',att('clock_in'))).status,400);
 const gps={latitude:4.05,longitude:9.7,accuracy_m:20,gps_at:new Date().toISOString()};
 assert.equal((await call('attendance-record',att('clock_in',{...gps,gps_at:'2020-01-01T00:00:00Z'}))).status,400);
 const startAtt=att('clock_in',gps);
 assert.equal((await call('attendance-record',startAtt)).body.result.event_id,startAtt.request_id);
 assert.equal((await call('attendance-record',startAtt)).body.result.event_id,startAtt.request_id);
 assert.equal((await call('attendance-record',{...startAtt,latitude:5})).status,400);
 assert.equal((await call('attendance-record',att('clock_in',gps))).status,400);
 assert.equal((await call('attendance-record',att('break_end'))).status,400);
 assert.equal((await call('attendance-record',att('break_start'))).status,200);
 assert.equal((await call('attendance-record',att('clock_out',gps))).status,400);
 assert.equal((await call('attendance-record',att('break_end'))).status,200);
 assert.equal((await call('attendance-record',att('clock_out',gps))).status,200);
 const attState=(await call('attendance-state',{activity_id:v,team:false})).body.result;
 assert.equal(attState.current_state,'off');assert.equal(attState.items.length,4);assert.ok(attState.items.every(x=>x.actor===u&&!('latitude' in x)));
 assert.equal((await call('attendance-state',{activity_id:v,team:true})).status,200);
 assert.equal((await call('attendance-state',{activity_id:v,team:false},foreign)).status,403);
 await assert.rejects(db.query('delete from bootik.bk_attendance_events where id=$1',[startAtt.request_id]));
 // Customer dossier consent, segments, immutable historical change.
 const crmState=await call('crm-profiles',{activity_id:v});assert.equal(crmState.status,200);const crmCustomer=crmState.body.result.items.find(x=>x.display_name==='Client');assert.ok(crmCustomer);
 const crm={activity_id:v,request_id:randomUUID(),customer_id:crmCustomer.id,segment:'loyal',consent:'granted',channel:'whatsapp',note:'Client régulier',reason:'Accord déclaré test'};
 assert.equal((await call('crm-profile-save',crm)).body.result.event_id,crm.request_id);
 assert.equal((await call('crm-profile-save',crm)).body.result.event_id,crm.request_id);
 assert.equal((await call('crm-profile-save',{...crm,request_id:randomUUID(),consent:'withdrawn'})).status,400);
 assert.equal((await call('crm-profile-save',{...crm,request_id:randomUUID(),consent:'withdrawn',channel:'none',reason:'Retrait demandé'})).status,200);
 const crmAfter=(await call('crm-profiles',{activity_id:v})).body.result.items.find(x=>x.id===crmCustomer.id);assert.equal(crmAfter.segment,'loyal');assert.equal(crmAfter.consent,'withdrawn');assert.equal(crmAfter.channel,'none');
 assert.equal((await call('crm-profile-save',{...crm,activity_id:dist,request_id:randomUUID()})).status,403);
 await assert.rejects(db.query('delete from bootik.bk_customer_profile_events where id=$1',[crm.request_id]));

 const cash=async(kind,p,site=s)=>call('cash-action',{kind,activity_id:v,request_id:randomUUID(),...p},site);
 const regId=randomUUID(),reg={request_id:regId,code:'CAISSE-1',name:'Principale'};assert.equal((await cash('register',reg)).status,200);
 assert.equal((await cash('register',reg)).body.result.register_id,regId);
 const sessId=randomUUID();assert.equal((await cash('open',{request_id:sessId,register_id:regId,opening_float_fcfa:1000})).status,200);
 assert.equal((await cash('open',{register_id:regId,opening_float_fcfa:0})).status,400);
 const beforeCash=Number((await costBalance()).quantity_on_hand);
 const lines=[{item_id:costedItem.body.result.entity_id,unit_code:'unit',quantity:2,unit_price_fcfa:250}];
 const otherBefore=Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand);
 const mixedBad=[...lines,{item_id:i,unit_code:'unit',quantity:1,unit_price_fcfa:499}];assert.equal((await cash('checkout',{session_id:sessId,lines:mixedBad,tender_fcfa:2000})).status,400);assert.equal(Number((await costBalance()).quantity_on_hand),beforeCash);assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[b])).quantity_on_hand),otherBefore);
 assert.equal((await cash('checkout',{session_id:sessId,lines:[...lines,...lines],tender_fcfa:2000})).status,400);
 const chk={request_id:randomUUID(),session_id:sessId,lines,tender_fcfa:1000};
 assert.equal((await cash('checkout',{...chk,tender_fcfa:400})).status,400);assert.equal(Number((await costBalance()).quantity_on_hand),beforeCash);
 const ck=await cash('checkout',chk);assert.equal(ck.status,200);assert.equal(ck.body.result.change_fcfa,500);assert.equal((await cash('checkout',chk)).body.result.checkout_id,chk.request_id);assert.equal(Number((await costBalance()).quantity_on_hand),beforeCash-2);
 assert.equal((await cash('movement',{session_id:sessId,movement_kind:'expense',amount_fcfa:100,reason:'Nettoyage caisse'})).status,200);
 const state=await call('cash-state',{activity_id:v});assert.equal(Number(state.body.result.sessions[0].theoretical_fcfa),1400);
 assert.equal((await cash('close',{session_id:sessId,counted_close_fcfa:1300,reason:''})).status,400);
 const close={request_id:randomUUID(),session_id:sessId,counted_close_fcfa:1300,reason:'Écart constaté'};const closed=await cash('close',close);assert.equal(closed.status,200);assert.equal(closed.body.result.variance_fcfa,-100);
 assert.equal((await cash('close',close)).body.result.variance_fcfa,-100);
 assert.equal((await cash('checkout',{...chk,request_id:randomUUID()})).status,400);
 assert.equal((await cash('open',{register_id:regId,opening_float_fcfa:0},foreign)).status,403);

 // A noncash payment remains declared and excluded from physical cash, with a scoped customer and immutable receipt.
 const mixedSession=randomUUID();assert.equal((await cash('open',{request_id:mixedSession,register_id:regId,opening_float_fcfa:100})).status,200);
 const mixedCheckout={request_id:randomUUID(),session_id:mixedSession,lines:[{...lines[0],quantity:1}],tender_fcfa:100,customer_id:crmCustomer.id,payments:[{method:'cash',amount_fcfa:50},{method:'orange_money',amount_fcfa:200,reference:'OM-TEST-1'}]};
 const mixedBefore=Number((await costBalance()).quantity_on_hand);
 assert.equal((await cash('checkout',{...mixedCheckout,payments:[{method:'cash',amount_fcfa:50},{method:'orange_money',amount_fcfa:199,reference:'OM-TEST-1'}]})).status,400);
 assert.equal(Number((await costBalance()).quantity_on_hand),mixedBefore);
 assert.equal((await cash('checkout',{...mixedCheckout,customer_id:randomUUID()})).status,403);
 const mixedSale=await cash('checkout',mixedCheckout);assert.equal(mixedSale.status,200);assert.equal(mixedSale.body.result.change_fcfa,50);
 assert.equal(mixedSale.body.result.receipt.customer,'Client');assert.equal(mixedSale.body.result.receipt.payments[1].state,'declared_unverified');
 assert.deepEqual((await cash('checkout',mixedCheckout)).body.result,mixedSale.body.result);
 assert.equal((await cash('checkout',{...mixedCheckout,request_id:randomUUID()})).status,400);
 assert.equal(Number((await costBalance()).quantity_on_hand),mixedBefore-1);
 const mixedState=(await call('cash-state',{activity_id:v})).body.result.sessions.find(x=>x.id===mixedSession);assert.equal(mixedState.theoretical_fcfa,'150');
 assert.equal((await cash('close',{session_id:mixedSession,counted_close_fcfa:150,reason:''})).body.result.variance_fcfa,0);


 // Credit with explicit site/customer ceiling; no cash recognition; existing journal allocation only.
 const creditSession=randomUUID();assert.equal((await cash('open',{request_id:creditSession,register_id:regId,opening_float_fcfa:0})).status,200);
 const creditSale={request_id:randomUUID(),session_id:creditSession,lines:[{...lines[0],quantity:1}],tender_fcfa:0,customer_id:crmCustomer.id,credit_due_date:today,payments:[{method:'credit',amount_fcfa:250}]};
 const creditBefore=Number((await costBalance()).quantity_on_hand);
 assert.equal((await cash('checkout',creditSale)).status,400);assert.equal(Number((await costBalance()).quantity_on_hand),creditBefore);
 const creditLimit={activity_id:v,request_id:randomUUID(),kind:'limit',customer_id:crmCustomer.id,limit_fcfa:'300',reason:'Plafond test'};
 assert.equal((await call('credit-action',creditLimit)).status,403);
 await one("update bootik.bk_members set role='promoteur' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 assert.equal((await call('credit-action',creditLimit)).status,200);assert.equal((await call('credit-action',creditLimit)).body.result.event_id,creditLimit.request_id);
 const creditAcc=randomUUID();assert.equal((await call('finance-account-create',{activity_id:v,request_id:creditAcc,code:'TEST-CREDIT',label:'Créances test',category:'receivable'})).status,200);
 const creditReceipt=await cash('checkout',creditSale);assert.equal(creditReceipt.status,200);assert.equal(creditReceipt.body.result.receipt.payments[0].state,'credit_outstanding');
 assert.deepEqual((await cash('checkout',creditSale)).body.result,creditReceipt.body.result);
 assert.equal((await cash('checkout',{...creditSale,request_id:randomUUID()})).status,400);
 assert.equal(Number((await costBalance()).quantity_on_hand),creditBefore-1);
 assert.equal((await call('cash-state',{activity_id:v})).body.result.sessions.find(x=>x.id===creditSession).theoretical_fcfa,'0');
 assert.equal((await call('credit-state',{activity_id:v})).body.result.total_outstanding_fcfa,'250');
 assert.equal((await call('credit-action',{...creditLimit,request_id:randomUUID(),limit_fcfa:'100'})).status,400);
 const creditPay=randomUUID();assert.equal((await call('finance-post',{...fPost,request_id:creditPay,label:'Règlement crédit test',lines:[{account_id:fa1,debit_fcfa:'100',credit_fcfa:'0'},{account_id:creditAcc,debit_fcfa:'0',credit_fcfa:'100'}]})).status,200);
 const creditSettle={activity_id:v,request_id:randomUUID(),kind:'settle',checkout_id:creditSale.request_id,entry_id:creditPay};
 assert.equal((await call('credit-action',creditSettle)).status,200);assert.equal((await call('credit-action',creditSettle)).status,200);
 assert.equal((await call('credit-action',{...creditSettle,request_id:randomUUID()})).status,400);
 const creditState=(await call('credit-state',{activity_id:v})).body.result;assert.equal(creditState.total_outstanding_fcfa,'150');assert.equal(creditState.aging.not_due,'150');
 assert.equal((await call('credit-state',{activity_id:dist})).body.result.total_outstanding_fcfa,'0');
 assert.equal((await cash('close',{session_id:creditSession,counted_close_fcfa:0,reason:''})).status,200);
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);

 const receiptList=(await call('cash-receipts',{activity_id:v,days:30})).body.result;
 assert.ok(receiptList.items.some(x=>x.id===creditSale.request_id&&x.receipt.payments[0].state==='credit_outstanding'));
 assert.deepEqual(receiptList.items.find(x=>x.id===mixedCheckout.request_id).receipt,mixedSale.body.result.receipt);
 assert.equal((await call('cash-receipts',{activity_id:v,days:30},foreign)).status,403);
 assert.equal((await call('cash-receipts',{activity_id:v,days:5})).status,400);
 const purchaseHistory=(await call('crm-purchases',{activity_id:v,customer_id:crmCustomer.id})).body.result;
 assert.equal(Number(purchaseHistory.purchase_count),2);assert.equal(purchaseHistory.total_fcfa,'500');assert.equal(purchaseHistory.cash_fcfa,'50');assert.equal(purchaseHistory.noncash_declared_fcfa,'200');assert.equal(purchaseHistory.original_credit_fcfa,'250');
 assert.equal((await call('crm-purchases',{activity_id:dist,customer_id:crmCustomer.id})).status,403);

 // Returns tied to original cash sale; quantity restored but blocked units cannot be sold.
 await one("update bootik.bk_members set role='promoteur' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 const retState=(await call('return-state',{activity_id:v})).body.result;
 const retLine=retState.lines.find(x=>x.checkout_id===chk.request_id);assert.ok(retLine);assert.ok(!retState.lines.some(x=>x.checkout_id===creditSale.request_id||x.checkout_id===mixedCheckout.request_id));
 const returnId=randomUUID(),returnPayload={activity_id:v,request_id:returnId,kind:'receive',checkout_id:chk.request_id,sale_id:retLine.sale_id,quantity:1,disposition:'blocked',reason:'Retour test'};
 const returnBefore=await one('select quantity_on_hand,quantity_damaged from bootik.bk_inventory_balances where id=$1',[cb.id]);
 assert.equal((await call('return-action',{...returnPayload,quantity:3})).status,400);
 assert.equal((await call('return-action',returnPayload)).body.result.event_id,returnId);
 assert.equal((await call('return-action',returnPayload)).body.result.event_id,returnId);
 const returnAfter=await one('select quantity_on_hand,quantity_damaged from bootik.bk_inventory_balances where id=$1',[cb.id]);assert.equal(Number(returnAfter.quantity_on_hand),Number(returnBefore.quantity_on_hand)+1);assert.equal(Number(returnAfter.quantity_damaged),Number(returnBefore.quantity_damaged)+1);
 assert.equal((await call('return-action',{...returnPayload,request_id:randomUUID(),quantity:2})).status,400);
 const noteReturn=(await call('return-state',{activity_id:v})).body.result.items.find(x=>x.id===returnId);assert.equal(noteReturn.due_fcfa,'250');
 assert.ok((await call('finance-state',{activity_id:v,sites:[s],days:30})).body.result.pending.some(x=>x.kind==='sale_return'&&x.source_id===returnId));
 const refundSession=randomUUID();assert.equal((await cash('open',{request_id:refundSession,register_id:regId,opening_float_fcfa:500})).status,200);
 const refundMove=randomUUID();assert.equal((await cash('movement',{request_id:refundMove,session_id:refundSession,movement_kind:'out',amount_fcfa:250,reason:'Remboursement '+noteReturn.number})).status,200);
 const refundPayload={activity_id:v,request_id:randomUUID(),kind:'refund',return_id:returnId,movement_id:refundMove};
 assert.equal((await call('return-action',refundPayload)).status,200);assert.equal((await call('return-action',refundPayload)).status,200);
 assert.equal((await call('return-action',{...refundPayload,request_id:randomUUID()})).status,400);
 assert.equal((await call('return-state',{activity_id:v})).body.result.items.find(x=>x.id===returnId).due_fcfa,'0');
 assert.equal((await cash('close',{session_id:refundSession,counted_close_fcfa:250,reason:''})).status,200);
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);


 // NAXA SERVICES customer referral rules: consent, first paid purchase, exact points, return adjustment.
 await one("update bootik.bk_members set role='promoteur' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 const program={activity_id:v,request_id:randomUUID(),kind:'rule',enabled:true,threshold_fcfa:250,points_per_threshold:10,referral_points:5,expiry_days:30,terms_version:'TEST-1',terms_text:'Conditions test : points non monétaires, retours déduits.'};
 assert.equal((await call('loyalty-action',program)).status,200);
 const referrer={activity_id:v,request_id:randomUUID(),kind:'enroll',customer_id:crmCustomer.id,terms_version:'TEST-1',consent_reference:'Accord test',referral_code:''};
 assert.equal((await call('loyalty-action',referrer)).status,200);
 assert.equal((await call('loyalty-action',{...referrer,request_id:randomUUID(),referral_code:referrer.request_id})).status,400);
 const newCustomer=(await call('master-create',{...partner,request_id:randomUUID(),kind:'customer',name:'Filleul test',phone:'699999991'})).body.result.entity_id;
 const referred={...referrer,request_id:randomUUID(),customer_id:newCustomer,referral_code:referrer.request_id};
 assert.equal((await call('loyalty-action',referred)).status,200);
 assert.equal((await call('loyalty-action',referred)).body.result.event_id,referred.request_id);
 const wheel={activity_id:v,request_id:randomUUID(),name:'Campagne test',terms:'Règlement proposé, à valider avant activation.',prizes:[{label:'Lot A',weight:1},{label:'Sans lot',weight:5}]};
 assert.equal((await call('wheel-draft',wheel)).status,200);
 assert.equal((await call('wheel-draft',wheel)).status,200);
 assert.equal((await call('wheel-draft',{...wheel,request_id:randomUUID(),prizes:[{label:'Lot A',weight:0},{label:'Sans lot',weight:5}]})).status,400);
 assert.equal((await call('wheel-state',{activity_id:v})).body.result.activation_allowed,false);
 const ticket=(await call('support',{kind:'ticket',consent:false})).body.result.request_id;
 const ticketMessage={request_id:randomUUID(),ticket_id:ticket,message:'Suivi de recette BOOTIK'};
 assert.equal((await call('support-message',ticketMessage)).status,200);
 assert.equal((await call('support-message',ticketMessage)).status,200);
 assert.equal((await call('support-message',{...ticketMessage,message:'Autre texte'})).status,400);
 assert.equal((await call('support-state',{})).body.result.tickets.find(x=>x.id===ticket).messages.length,1);
 assert.equal((await call('support-cancel',{request_id:ticket})).status,200);
 assert.equal((await call('support-message',{...ticketMessage,request_id:randomUUID()})).status,400);
 const staffRule={activity_id:v,request_id:randomUUID(),kind:'rule',member_id:u,enabled:true,rate_bps:1000,reason:'Règle test'};
 assert.equal((await call('staff-action',staffRule)).status,200);
 assert.equal((await call('staff-action',staffRule)).status,200);
 const shift={activity_id:v,request_id:randomUUID(),kind:'shift',member_id:u,day:'2026-11-29',start:'08:00',end:'17:00',reason:'Planning test'};
 assert.equal((await call('staff-action',shift)).status,200);
 assert.equal((await call('staff-action',{...shift,request_id:randomUUID(),start:'18:00'})).status,400);
 assert.equal((await call('staff-action',{activity_id:v,request_id:randomUUID(),kind:'bonus',member_id:u,amount_fcfa:1000,reason:'Prime déclarée test'})).status,200);
 const loyaltySession=randomUUID();assert.equal((await cash('open',{request_id:loyaltySession,register_id:regId,opening_float_fcfa:0})).status,200);
 const loyaltySale={request_id:randomUUID(),session_id:loyaltySession,lines:[{...lines[0],quantity:2}],tender_fcfa:500,customer_id:newCustomer};
 assert.equal((await cash('checkout',loyaltySale)).status,200);
 const staffCommission={activity_id:v,request_id:randomUUID(),kind:'commission',member_id:u,checkout_id:loyaltySale.request_id,reason:'Commission validée test'};
 assert.equal((await call('staff-action',staffCommission)).status,200);
 assert.equal((await call('staff-action',staffCommission)).status,200);
 assert.equal((await call('staff-action',{...staffCommission,request_id:randomUUID()})).status,400);
 assert.equal((await call('staff-state',{activity_id:v})).body.result.events.find(x=>x.id===staffCommission.request_id).adjusted_fcfa,'50');
 const award={activity_id:v,request_id:randomUUID(),kind:'award',checkout_id:loyaltySale.request_id,award_kind:'purchase'};
 assert.equal((await call('loyalty-action',award)).status,200);assert.equal((await call('loyalty-action',award)).body.result.event_id,award.request_id);
 assert.equal((await call('loyalty-action',{...award,request_id:randomUUID()})).status,400);
 const referralAward={...award,request_id:randomUUID(),award_kind:'referral'};assert.equal((await call('loyalty-action',referralAward)).status,200);
 const loyaltyState=(await call('loyalty-state',{activity_id:v})).body.result;
 assert.equal(loyaltyState.customers.find(x=>x.id===newCustomer).points_balance,'20');assert.equal(loyaltyState.customers.find(x=>x.id===crmCustomer.id).points_balance,'5');
 const redemption={activity_id:v,request_id:randomUUID(),kind:'redeem',award_id:award.request_id,points:12,reference:'Récompense test'};
 assert.equal((await call('loyalty-action',redemption)).status,200);assert.equal((await call('loyalty-action',redemption)).status,200);
 const loyaltyReturnLine=(await call('return-state',{activity_id:v})).body.result.lines.find(x=>x.checkout_id===loyaltySale.request_id);
 assert.equal((await call('return-action',{...returnPayload,request_id:randomUUID(),checkout_id:loyaltySale.request_id,sale_id:loyaltyReturnLine.sale_id,quantity:1,disposition:'sellable'})).status,200);
 assert.equal((await call('staff-state',{activity_id:v})).body.result.events.find(x=>x.id===staffCommission.request_id).adjusted_fcfa,'25');
 const afterReturnPoints=(await call('loyalty-state',{activity_id:v})).body.result;
 assert.equal(afterReturnPoints.customers.find(x=>x.id===newCustomer).points_balance,'-2');
 assert.equal((await call('loyalty-action',{...redemption,request_id:randomUUID(),points:1})).status,400);
 assert.equal((await cash('close',{session_id:loyaltySession,counted_close_fcfa:500,reason:''})).status,200);
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);

 // Delegation uses central-provisioned identities only, never creates auth.users from runtime.
 const staffId=randomUUID(),staffIdentifier='delegate-'+staffId,staffSalt=randomBytes(16).toString('hex');
 await one('insert into auth.users(id) values($1)',[staffId]);
 await one('insert into bootik.bk_members values($1,$2,$3,$4,true)',[o,a,staffId,'staff']);
 await one('insert into bootik.bk_member_sites values($1,$2,$3,$4)',[o,a,staffId,s]);
 await one('insert into bootik.bk_credentials values($1,$2,$3,$4,$5,$6)',[o,a,staffId,staffIdentifier,staffSalt,await verifier('delegated-test-only',staffSalt)]);
 await one("update bootik.bk_members set role='promoteur' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 const staffLogin=async()=>handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:staffIdentifier,password:'delegated-test-only'},null,'delegated-test');
 const beforeDelegate=await staffLogin();assert.equal(beforeDelegate.status,200);
 const roleReq={kind:'member-role',request_id:randomUUID(),member_id:staffId,function_code:'accountant',reason:'Délégation comptable'};
 assert.equal((await call('admin-action',{kind:'site-device-limit',request_id:randomUUID(),limit:3,reason:'Extension parc site'})).status,200);
 assert.equal((await call('admin-action',roleReq)).status,200);assert.equal((await call('admin-action',roleReq)).body.result.function_code,'accountant');
 const asStaff=(token,action,payload)=>handle('operation',{app_id:'BOOTIK',site_id:s,action,payload},token);
 assert.equal((await asStaff(beforeDelegate.body.access_token,'catalog',{})).status,401);
 const accountant=await staffLogin();assert.equal(accountant.status,200);assert.notEqual(accountant.body.scope_stamp,beforeDelegate.body.scope_stamp);assert.equal((await asStaff(accountant.body.access_token,'dashboard',{})).status,200);
 assert.equal((await call('security-state',{})).body.result.max_site_devices,3);assert.ok((await call('security-state',{})).body.result.site_devices.length>=2);
 assert.equal((await asStaff(accountant.body.access_token,'sale',{...sale,idempotency_key:randomUUID()})).status,403);
 assert.equal((await asStaff(accountant.body.access_token,'admin-action',{kind:'member-role',request_id:randomUUID(),member_id:u,function_code:'accountant',reason:'Tentative'})).status,403);
 const scopeReq={kind:'member-scope',request_id:randomUUID(),member_id:staffId,activities:[],reason:'Retirer accès activité'};
 assert.equal((await call('admin-action',scopeReq)).status,200);assert.equal((await asStaff(accountant.body.access_token,'catalog',{})).status,401);
 const restricted=await staffLogin();assert.notEqual(restricted.body.scope_stamp,accountant.body.scope_stamp);assert.equal((await asStaff(restricted.body.access_token,'catalog',{})).body.result.items.length,0);
 assert.equal((await call('admin-action',{...scopeReq,request_id:randomUUID(),activities:[randomUUID()]})).status,403);
 assert.equal((await call('admin-action',{...scopeReq,request_id:randomUUID(),activities:[v]})).status,200);
 assert.equal((await call('admin-action',{kind:'offline-policy',request_id:randomUUID(),minutes:3,reason:'Politique offline test'})).status,403); // promoter fixture lacks the second site: fail closed
 // Internal recovery: generic response, authorized human verification, one-time temp secret, mandatory rotation.
 assert.equal((await handle('recovery',{app_id:'BOOTIK',identifier:staffIdentifier},null,'recovery-test')).status,204);
 assert.equal((await handle('recovery',{app_id:'BOOTIK',identifier:'unknown-'+randomUUID()},null,'recovery-test')).status,204);
 const requests=await call('recovery-list',{});assert.equal(requests.status,200);assert.equal(requests.body.result.requests.length,1);const recoveryId=requests.body.result.requests[0].id;
 const rc={recovery_id:recoveryId,method:'in_person',note:'Identité vérifiée en personne'};
 const reset=await call('recovery-complete',rc);assert.equal(reset.status,200);assert.equal(reset.body.result.completed,true);const temporary=reset.body.result.temporary_password;assert.ok(temporary.length>=12);
 assert.equal((await call('recovery-complete',rc)).body.result.temporary_password,undefined);
 assert.equal((await staffLogin()).status,401);
 const tempSession=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:staffIdentifier,password:temporary,remember_device:true},null,'temp-test');
 assert.equal(tempSession.status,200);assert.equal(tempSession.body.require_password_change,true);assert.equal(tempSession.body.refresh_token,undefined);assert.equal(tempSession.body.offline_until,tempSession.body.server_now);
 assert.equal((await asStaff(tempSession.body.access_token,'catalog',{})).status,403);
 assert.equal((await handle('change-password',{app_id:'BOOTIK',current_password:'wrong',new_password:'nouveau8'},tempSession.body.access_token)).status,401);
 for(const invalid of ['short','        ','é'.repeat(37),'a'.repeat(65),temporary])assert.equal((await handle('change-password',{app_id:'BOOTIK',current_password:temporary,new_password:invalid},tempSession.body.access_token)).status,400);
 const staffSetup={app_id:'BOOTIK',identifier:'BK-'+staffId.replaceAll('-',''),password:'nouveau8',confirmation:'nouveau8'};
 assert.equal((await handle('change-password',{...staffSetup,current_password:temporary},tempSession.body.access_token)).status,400);
 assert.equal((await handle('change-password',{...staffSetup,confirmation:'different'},tempSession.body.access_token)).status,400);
 assert.equal((await handle('change-password',{...staffSetup,identifier:'LY-WRONG'},tempSession.body.access_token)).status,400);
 assert.equal((await handle('change-password',staffSetup,tempSession.body.access_token)).status,204);
 assert.equal((await handle('change-password',staffSetup,tempSession.body.access_token)).status,401);
 assert.equal((await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:staffIdentifier,password:'nouveau8'},null,'temp-test')).status,401);
 assert.ok((await one('select identifier from bootik.bk_retired_identifiers where identifier=$1',[staffIdentifier])).identifier);
 await assert.rejects(db.query('select * from bootik.bk_retired_identifiers'));

 assert.equal((await handle('change-password',{app_id:'BOOTIK',current_password:temporary,new_password:'autrepass'},tempSession.body.access_token)).status,401);
 assert.equal((await asStaff(tempSession.body.access_token,'catalog',{})).status,401);
 const changed=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:staffSetup.identifier,password:'nouveau8'},null,'temp-test');assert.equal(changed.status,200);assert.equal(changed.body.require_password_change,false);assert.equal((await handle('change-password',staffSetup,changed.body.access_token)).status,403);assert.equal((await asStaff(changed.body.access_token,'catalog',{})).status,200);
 const disable={kind:'member-disable',request_id:randomUUID(),member_id:staffId,reason:'Fin affectation'};
 assert.equal((await call('admin-action',disable)).status,200);assert.equal((await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:staffSetup.identifier,password:'nouveau8'},null,'temp-test')).status,401);
 assert.ok((await call('security-audit',{})).body.result.events.some(x=>x.action==='member-role'));
 assert.equal(Number((await one("select count(*) from bootik.bk_security_audit where organization_id=$1 and action='member-role'",[o])).count),1);
 await assert.rejects(db.query('delete from bootik.bk_security_audit where organization_id=$1',[o]));await assert.rejects(securityDb.query('delete from bootik.bk_security_audit where organization_id=$1',[o]));await assert.rejects(db.query('update bootik.bk_members set role=$1 where organization_id=$2',['promoteur',o]));await assert.rejects(db.query('select bootik.bk_admin_action($1,$2,$3,$4,$5,$6::jsonb)',[o,a,u,s,randomUUID(),'{}']));await assert.rejects(securityDb.query('select * from bootik.bk_credentials'));
 await one("update bootik.bk_members set role='manager' where organization_id=$1 and app_id=$2 and user_id=$3",[o,a,u]);
 // Family adapter: an existing Auth identity is mandatory; client cannot self-provision.
 const centralActor=randomUUID(),centralMember=randomUUID(),centralOrg=randomUUID(),centralSite=randomUUID(),centralAct=randomUUID();
 const orgEvent={app_id:'BOOTIK',kind:'organization',event_id:randomUUID(),central_actor_id:centralActor,central_user_id:centralMember,organization_id:centralOrg,site_id:centralSite,activity_id:centralAct,universe:'retailer',profile:'boutique',organization_name:'Dossier central',site_name:'Premier site',activity_name:'Commerce',display_name:'Promoteur test',identifier:'central-'+centralMember};
 assert.equal((await handle('family-provision',orgEvent,token)).status,401);
 assert.equal((await handle('family-provision',orgEvent,provisionToken)).status,400);
 assert.equal(Number((await one('select count(*) from bootik.bk_organizations where organization_id=$1',[centralOrg])).count),0);
 await one('insert into auth.users(id) values($1)',[centralMember]);
 const central=await handle('family-provision',orgEvent,provisionToken);assert.equal(central.status,200);assert.equal(central.body.member_id,centralMember);assert.ok(central.body.temporary_password);
 assert.equal((await handle('family-provision',orgEvent,provisionToken)).body.temporary_password,undefined);
 assert.equal((await handle('family-provision',{...orgEvent,organization_name:'Tampered'},provisionToken)).status,400);
 const ownerLogin=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:orgEvent.identifier,password:central.body.temporary_password},null,'central-test');assert.equal(ownerLogin.status,200);assert.equal(ownerLogin.body.require_password_change,true);assert.equal(ownerLogin.body.offline_until,ownerLogin.body.server_now);
 assert.equal((await handle('change-password',{app_id:'BOOTIK',current_password:central.body.temporary_password,new_password:'central-owner-password'},ownerLogin.body.access_token)).status,204);
 const owner=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:orgEvent.identifier,password:'central-owner-password'},null,'central-test');assert.equal(owner.status,200);
 const centralCall=(action,payload)=>handle('operation',{app_id:'BOOTIK',site_id:centralSite,action,payload},owner.body.access_token);

 // C04/P4: a separate organization cannot import into or read the first organization's activity.
 const crossTenantImport={activity_id:v,csv:openingCsv,batch_id:randomUUID()};
 assert.equal((await centralCall('stock-import-preview',{activity_id:v,csv:openingCsv})).status,403);
 assert.equal((await centralCall('stock-import-apply',crossTenantImport)).status,403);
 assert.equal((await call('stock-import-apply',{...crossTenantImport,activity_id:centralAct},centralSite)).status,403);
 assert.equal(Number((await one('select count(*) from bootik.bk_stock_imports where id=$1',[crossTenantImport.batch_id])).count),0);

 assert.equal((await centralCall('admin-action',{kind:'offline-policy',request_id:randomUUID(),minutes:3,reason:'Politique offline test'})).status,200);
 const memberReq={request_id:randomUUID(),name:'Caissier test',function_code:'cashier',activities:[centralAct],reason:'Recrutement validé'};
 assert.equal((await centralCall('member-request',memberReq)).status,200);
 assert.equal((await centralCall('member-request',memberReq)).body.result.request_id,memberReq.request_id);
 assert.equal((await centralCall('member-request',{...memberReq,request_id:randomUUID(),activities:[v]})).status,403);
 assert.equal((await handle('family-pending',{app_id:'BOOTIK',organization_id:centralOrg},provisionToken)).body.requests.length,1);
 const employee=randomUUID();await one('insert into auth.users(id) values($1)',[employee]);
 const empEvent={app_id:'BOOTIK',kind:'employee',event_id:randomUUID(),central_actor_id:centralActor,central_user_id:employee,organization_id:centralOrg,request_id:memberReq.request_id,identifier:'employee-'+employee};
 assert.equal((await handle('family-provision',{...empEvent,organization_id:o},provisionToken)).status,400);
 const emp=await handle('family-provision',empEvent,provisionToken);assert.equal(emp.status,200);assert.ok(emp.body.temporary_password);
 const employeeLogin=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:empEvent.identifier,password:emp.body.temporary_password},null,'central-employee');assert.equal(employeeLogin.status,200);assert.equal(employeeLogin.body.offline_until,employeeLogin.body.server_now);assert.equal(employeeLogin.body.refresh_token,undefined);
 assert.equal((await centralCall('member-requests',{})).body.result.requests[0].state,'provisioned');
 assert.equal((await handle('family-provision',empEvent,provisionToken)).body.temporary_password,undefined);
 await assert.rejects(db.query('insert into bootik.bk_organizations(organization_id,app_id,display_name) values($1,$2,$3)',[randomUUID(),a,'forged']));
 await assert.rejects(provisionDb.query('insert into auth.users(id) values($1)',[randomUUID()]));
 // Workstation scopes never widen to whole-site; cashier may open only the assigned register.
 assert.equal((await centralCall('trial',{universe:'retailer',plan:'access'})).status,200);
 const makeRegister=async(code)=>centralCall('cash-action',{kind:'register',activity_id:centralAct,request_id:randomUUID(),code,name:code});
 const registerA=await makeRegister('CAISSE-A'),registerB=await makeRegister('CAISSE-B');assert.equal(registerA.status,200);assert.equal(registerB.status,200);
 const station={kind:'workstation',request_id:randomUUID(),activity_id:centralAct,code:'POSTE-A',label:'Poste A',reason:'Affectation poste'};
 assert.equal((await centralCall('resource-admin',station)).status,200);
 const resources=await centralCall('resource-state',{});assert.equal(resources.status,200);assert.ok(resources.body.result.resources.some(x=>x.id===station.request_id&&x.kind==='workstation'));
 const link={kind:'link-register',request_id:randomUUID(),register_id:registerA.body.result.register_id,workstation_id:station.request_id,reason:'Caisse liée au poste'};
 assert.equal((await centralCall('resource-admin',link)).status,200);
 const assignment={kind:'assign',request_id:randomUUID(),member_id:employee,resource_kind:'workstation',resources:[station.request_id],reason:'Affectation caissier'};
 assert.equal((await centralCall('resource-admin',{...assignment,request_id:randomUUID(),resources:[randomUUID()]})).status,403);
 assert.equal((await centralCall('resource-admin',assignment)).status,200);
 const registerRule={...assignment,request_id:randomUUID(),resource_kind:'register',resources:[registerA.body.result.register_id,registerB.body.result.register_id]};assert.equal((await centralCall('resource-admin',registerRule)).status,200);
 assert.equal(Number((await one('select count(*) from bootik.bk_member_resource_rules where organization_id=$1 and user_id=$2 and location_id=$3',[centralOrg,employee,centralSite])).count),2);
 const zoneAllowed=randomUUID(),zoneDenied=randomUUID(),zoneItem=randomUUID(),lotEarly=randomUUID(),lotLate=randomUUID(),balanceEarly=randomUUID(),balanceLate=randomUUID();
 await one("insert into bootik.bk_storage_locations(id,app_id,organization_id,activity_id,location_id,location_code,location_type,label) values($1,$2,$3,$4,$5,'ZONE-A','zone','Zone A'),($6,$2,$3,$4,$5,'ZONE-B','zone','Zone B')",[zoneAllowed,a,centralOrg,centralAct,centralSite,zoneDenied]);
 await one("insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,display_name,base_unit_code) values($1,$2,$3,$4,'ZONE-ITEM','Article zoné','unit')",[zoneItem,a,centralOrg,centralAct]);
 await one("insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values($1,$2,$3,$4,'unit','base',1)",[a,centralOrg,centralAct,zoneItem]);
 await one("insert into bootik.bk_sale_prices values($1,$2,$3,$4,500)",[zoneItem,centralOrg,centralAct,a]);
 await one("insert into bootik.bk_product_lots(id,app_id,organization_id,activity_id,item_id,lot_code,expires_at) values($1,$2,$3,$4,$5,'EARLY',current_date+1),($6,$2,$3,$4,$5,'LATE',current_date+2)",[lotEarly,a,centralOrg,centralAct,zoneItem,lotLate]);
 await one("insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,lot_id,storage_location_id,quantity_on_hand) values($1,$2,$3,$4,$5,$6,$7,$8,5),($9,$2,$3,$4,$5,$6,$10,$11,2)",[balanceEarly,a,centralOrg,centralAct,centralSite,zoneItem,lotEarly,zoneDenied,balanceLate,lotLate,zoneAllowed]);
 const storageRule={...assignment,request_id:randomUUID(),resource_kind:'storage',resources:[zoneAllowed]};assert.equal((await centralCall('resource-admin',storageRule)).status,200);
 assert.equal(Number((await one('select count(*) from bootik.bk_member_resource_rules where organization_id=$1 and user_id=$2 and location_id=$3',[centralOrg,employee,centralSite])).count),3);
 const empLogin=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:empEvent.identifier,password:emp.body.temporary_password},null,'resource-test');assert.equal(empLogin.status,200);
 assert.equal((await handle('change-password',{app_id:'BOOTIK',current_password:emp.body.temporary_password,new_password:'employee-new-password'},empLogin.body.access_token)).status,204);
 const empActive=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:empEvent.identifier,password:'employee-new-password'},null,'resource-test');assert.equal(empActive.status,200);
 const empCall=(action,payload)=>handle('operation',{app_id:'BOOTIK',site_id:centralSite,action,payload},empActive.body.access_token);
 const registersAllowed=await empCall('cash-state',{activity_id:centralAct});assert.equal(registersAllowed.status,200);assert.equal(registersAllowed.body.result.registers.length,1);
 assert.equal(registersAllowed.body.result.registers[0].id,registerA.body.result.register_id);
 const inbox=await centralCall('notification-list',{});assert.equal(inbox.status,200);const deviceAlert=inbox.body.result.items.find(x=>x.event_code==='new-site-device'&&!x.read_at);assert.ok(deviceAlert);assert.deepEqual(Object.keys(deviceAlert).sort(),['created_at','event_code','id','read_at']);
 assert.equal((await centralCall('notification-read',{event_id:deviceAlert.id})).body.result.read,true);assert.equal((await centralCall('notification-read',{event_id:deviceAlert.id})).body.result.read,true);assert.ok((await centralCall('notification-list',{})).body.result.items.find(x=>x.id===deviceAlert.id).read_at);
 assert.equal((await call('notification-read',{event_id:deviceAlert.id})).status,403);assert.equal((await centralCall('notification-preference',{approval_enabled:false})).body.result.approval_enabled,false);assert.equal((await centralCall('notification-list',{})).body.result.approval_enabled,false);assert.ok((await centralCall('notification-list',{})).body.result.items.some(x=>x.id===deviceAlert.id));
 assert.equal((await empCall('cash-action',{kind:'open',activity_id:centralAct,request_id:randomUUID(),register_id:registerB.body.result.register_id,opening_float_fcfa:0})).status,403);
 const scopedCashId=randomUUID();assert.equal((await empCall('cash-action',{kind:'open',activity_id:centralAct,request_id:scopedCashId,register_id:registerA.body.result.register_id,opening_float_fcfa:0})).status,200);
 const zoned=await empCall('catalog',{});assert.equal(zoned.status,200);assert.deepEqual(zoned.body.result.items.map(x=>x.balance_id),[balanceLate]);
 const zonedCheckout={kind:'checkout',activity_id:centralAct,session_id:scopedCashId,request_id:randomUUID(),lines:[{item_id:zoneItem,unit_code:'unit',quantity:1,unit_price_fcfa:500}],tender_fcfa:500};
 assert.equal((await empCall('cash-action',zonedCheckout)).status,200);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[balanceEarly])).quantity_on_hand),5);assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[balanceLate])).quantity_on_hand),1);
 assert.equal((await empCall('cash-action',{...zonedCheckout,request_id:randomUUID(),lines:[{...zonedCheckout.lines[0],quantity:2}],tender_fcfa:1000})).status,400);
 await assert.rejects(db.query('select bootik.bk_record_sale($1,$2,$3,$4,$5,$6,$7,$8)',[centralOrg,a,employee,centralSite,balanceLate,1,500,'direct-scoped-sale']));
 await assert.rejects(db.query('select bootik.bk_record_sale($1,$2,$3,$4,$5,$6,$7,$8,$9)',[centralOrg,a,employee,centralSite,balanceEarly,1,500,'forbidden-zone-sale',scopedCashId]));
 await assert.rejects(db.query('select bootik.bk_assert_sale_resource($1,$2,$3,$4,$5,$6)',[centralOrg,a,employee,centralSite,scopedCashId,v]));
 assert.equal((await empCall('sale',{...sale,idempotency_key:randomUUID()})).status,403);
 assert.equal((await centralCall('resource-admin',{...assignment,request_id:randomUUID(),resources:[]})).status,200);
 assert.equal((await empCall('cash-state',{activity_id:centralAct})).status,401);
 await assert.rejects(db.query('insert into bootik.bk_member_resource_rules values($1,$2,$3,$4,$5,$6::jsonb)',[centralOrg,a,employee,centralSite,'register','[]']));
 // Delegation threshold: real DB mutation guard and independent approval, no accounting before decision.
 const approver=randomUUID();await one('insert into auth.users(id) values($1)',[approver]);await one("insert into bootik.bk_members(organization_id,app_id,user_id,role,active) values($1,$2,$3,'promoteur',true)",[o,a,approver]);await one('insert into bootik.bk_member_sites(organization_id,app_id,user_id,location_id) values($1,$2,$3,$4)',[o,a,approver,s]);
 const approvalAdmin=async(p)=> (await securityDb.query('select bootik.bk_approval_admin($1,$2,$3,$4,$5,$6::jsonb) as r',[o,a,approver,s,randomUUID(),JSON.stringify(p)])).rows[0].r;
 await approvalAdmin({kind:'policy',activity_id:v,operation_kind:'purchase-pay',threshold_fcfa:100,reason:'Contrôle délégation'});
 const sensitivePay={...pay,payment_id:randomUUID(),amount_fcfa:200,reference:'APPROVAL-TEST'};
 const queued=await call('purchase-pay',sensitivePay);assert.equal(queued.status,200);assert.equal(queued.body.result.approval_state,'pending');assert.equal((await call('purchase-pay',sensitivePay)).body.result.approval_id,sensitivePay.payment_id);
 assert.equal(Number((await one('select count(*) from bootik.bk_supplier_payments where id=$1',[sensitivePay.payment_id])).count),0);
 await assert.rejects(db.query('select bootik.bk_purchase_pay($1,$2,$3,$4,$5,$6,$7,$8,$9)',[o,a,u,s,sensitivePay.order_id,sensitivePay.payment_id,sensitivePay.amount_fcfa,sensitivePay.method,sensitivePay.reference]));
 await assert.rejects(db.query("update bootik.bk_approval_requests set state='approved' where id=$1",[sensitivePay.payment_id]));
 assert.equal((await call('purchase-pay',{...sensitivePay,amount_fcfa:201})).status,400);
 assert.equal((await call('approval-execute',{approval_id:sensitivePay.payment_id})).status,403);assert.equal((await call('approval-own-state',{})).body.result.requests.find(x=>x.id===sensitivePay.payment_id).state,'pending');
 await approvalAdmin({kind:'decide',approval_id:sensitivePay.payment_id,decision:'approved',reason:'Vérifié'});
 assert.equal((await call('approval-own-state',{})).body.result.requests.find(x=>x.id===sensitivePay.payment_id).state,'approved');assert.equal((await call('approval-execute',{approval_id:sensitivePay.payment_id})).body.result.state,'executed');assert.equal((await call('approval-execute',{approval_id:sensitivePay.payment_id})).body.result.state,'executed');assert.equal((await call('approval-own-state',{})).body.result.requests.find(x=>x.id===sensitivePay.payment_id).state,'executed');
 assert.equal((await call('purchase-pay',sensitivePay)).body.result.payment_id,sensitivePay.payment_id);assert.equal((await call('purchase-pay',sensitivePay)).body.result.payment_id,sensitivePay.payment_id);
 // Cash movements and closing variance obey independent monetary approval.
 await approvalAdmin({kind:'policy',activity_id:v,operation_kind:'cash-movement',threshold_fcfa:50,reason:'Sorties surveillées'});
 await approvalAdmin({kind:'policy',activity_id:v,operation_kind:'cash-close',threshold_fcfa:10,reason:'Écarts surveillés'});
 const newCash=randomUUID();assert.equal((await cash('open',{request_id:newCash,register_id:regId,opening_float_fcfa:1000})).status,200);
 const expense={request_id:randomUUID(),session_id:newCash,movement_kind:'expense',amount_fcfa:100,reason:'Dépense contrôlée'};
 assert.equal((await cash('movement',expense)).body.result.approval_state,'pending');
 assert.equal(Number((await one('select count(*) from bootik.bk_cash_movements where id=$1',[expense.request_id])).count),0);
 await approvalAdmin({kind:'decide',approval_id:expense.request_id,decision:'approved',reason:'Dépense vérifiée'});
 assert.equal((await call('approval-execute',{approval_id:expense.request_id})).body.result.state,'executed');
 const pendingClose={request_id:randomUUID(),session_id:newCash,counted_close_fcfa:850,reason:'Écart constaté'};
 assert.equal((await cash('close',pendingClose)).body.result.approval_state,'pending');
 assert.equal((await one('select closed_at from bootik.bk_cash_sessions where id=$1',[newCash])).closed_at,null);
 await approvalAdmin({kind:'decide',approval_id:pendingClose.request_id,decision:'approved',reason:'Écart justifié'});
 assert.equal((await call('approval-execute',{approval_id:pendingClose.request_id})).body.result.state,'executed');
 assert.equal((await call('approval-execute',{approval_id:pendingClose.request_id})).body.result.state,'executed');
 assert.equal(Number((await one('select expected_close_fcfa-counted_close_fcfa as gap from bootik.bk_cash_sessions where id=$1',[newCash])).gap),50);
 // Family central expansion: one organization, one entitlement across two sites, existing member identity.
 const expansionSite=randomUUID(),newAct=randomUUID();
 const expand={app_id:'BOOTIK',kind:'site',event_id:randomUUID(),central_actor_id:centralActor,organization_id:centralOrg,central_user_id:centralMember,site_id:expansionSite,activity_id:centralAct,site_name:'Second site'};
 assert.equal((await handle('family-provision',expand,owner.body.access_token)).status,401);
 const expanded=await handle('family-provision',expand,provisionToken);assert.equal(expanded.status,200);assert.equal(expanded.body.site_id,expansionSite);assert.equal(expanded.body.temporary_password,undefined);
 assert.equal((await handle('family-provision',expand,provisionToken)).body.fresh,false);
 assert.equal((await handle('family-provision',{...expand,event_id:randomUUID(),site_id:randomUUID(),activity_id:v},provisionToken)).status,403);
 const attach={app_id:'BOOTIK',kind:'activity',event_id:randomUUID(),central_actor_id:centralActor,organization_id:centralOrg,central_user_id:centralMember,site_id:expansionSite,activity_id:newAct,universe:'retailer',profile:'superette',activity_name:'Supérette'};
 assert.equal((await handle('family-provision',attach,provisionToken)).status,200);
 const scopeEvent={app_id:'BOOTIK',kind:'member-site',event_id:randomUUID(),central_actor_id:centralActor,organization_id:centralOrg,central_user_id:employee,site_id:expansionSite,activities:[newAct]};
 assert.equal((await handle('family-provision',{...scopeEvent,activities:[v]},provisionToken)).status,403);
 assert.equal((await handle('family-provision',scopeEvent,provisionToken)).status,200);
 assert.equal((await handle('family-provision',scopeEvent,provisionToken)).body.fresh,false);
 const expandedEmp=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:empEvent.identifier,password:'employee-new-password'},null,'expansion-test');assert.equal(expandedEmp.status,200);assert.equal(expandedEmp.body.sites.length,2);
 const expandedCall=(action,payload)=>handle('operation',{app_id:'BOOTIK',site_id:expansionSite,action,payload},expandedEmp.body.access_token);
 assert.deepEqual((await expandedCall('activities',{})).body.result.activities.map(x=>x.id),[newAct]);assert.equal((await expandedCall('entitlement',{universe:'retailer'})).body.result.active,true);
 assert.equal(Number((await one('select count(*) from bootik.bk_trials where organization_id=$1',[centralOrg])).count),1);
  const ownerAtNew=(action,payload)=>handle('operation',{app_id:'BOOTIK',site_id:expansionSite,action,payload},owner.body.access_token);
 const period={kind:'member-period',member_id:employee,request_id:randomUUID(),valid_from:new Date(Date.now()-3600000).toISOString(),valid_until:new Date(Date.now()+60000).toISOString(),reason:'Mission temporaire'};
 assert.equal((await ownerAtNew('admin-action',period)).status,200);assert.equal((await expandedCall('activities',{})).status,401);
 const timedEmp=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:empEvent.identifier,password:'employee-new-password'},null,'timed-emp');assert.equal(timedEmp.status,200);assert.ok(timedEmp.body.offline_until<=Date.parse(period.valid_until));
 assert.equal((await ownerAtNew('admin-action',{...period,request_id:randomUUID(),valid_until:new Date(Date.now()-1000).toISOString()})).status,200);
 const afterPeriod=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:empEvent.identifier,password:'employee-new-password'},null,'expired-emp');assert.equal(afterPeriod.status,200);assert.deepEqual(afterPeriod.body.sites.map(x=>x.id),[centralSite]);assert.equal((await handle('operation',{app_id:'BOOTIK',site_id:expansionSite,action:'activities',payload:{}},afterPeriod.body.access_token)).status,403);

 // F01: a cached site list must not outlive the next scheduled assignment change.
 const futureStart=new Date(Date.now()+120000).toISOString(),futureEnd=new Date(Date.now()+3600000).toISOString();
 assert.equal((await ownerAtNew('admin-action',{...period,request_id:randomUUID(),valid_from:futureStart,valid_until:futureEnd})).status,200);
 const futureEmp=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:empEvent.identifier,password:'employee-new-password'},null,'future-emp');
 assert.equal(futureEmp.status,200);assert.deepEqual(futureEmp.body.sites.map(x=>x.id),[centralSite]);
 assert.ok(futureEmp.body.offline_until<=Date.parse(futureStart));
 assert.equal((await handle('operation',{app_id:'BOOTIK',site_id:expansionSite,action:'activities',payload:{}},futureEmp.body.access_token)).status,403);
 assert.equal((await ownerAtNew('admin-action',{...period,request_id:randomUUID(),valid_until:new Date(Date.now()-1000).toISOString()})).status,200);
 const ownerReset={app_id:'BOOTIK',kind:'promoter-recovery',event_id:randomUUID(),central_actor_id:centralActor,organization_id:centralOrg,central_user_id:centralMember,site_id:centralSite,note:'Identité promoteur vérifiée par administration'};
 const ownerRecovered=await handle('family-provision',ownerReset,provisionToken);assert.equal(ownerRecovered.status,200);assert.ok(ownerRecovered.body.temporary_password);assert.equal((await handle('family-provision',ownerReset,provisionToken)).body.temporary_password,undefined);assert.equal((await centralCall('security-state',{})).status,401);
 const ownerTemp=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:orgEvent.identifier,password:ownerRecovered.body.temporary_password},null,'owner-reset');assert.equal(ownerTemp.status,200);assert.equal(ownerTemp.body.require_password_change,true);assert.equal(ownerTemp.body.sites.length,2);

 // C02/P2 continuation: opt-in V2, independent central identities, collision/expiry/attempt limits across service instances.
 {
 const makeV2=async()=>{const member=randomUUID();await one('insert into auth.users(id) values($1)',[member]);return {...orgEvent,event_id:randomUUID(),central_user_id:member,organization_id:randomUUID(),site_id:randomUUID(),activity_id:randomUUID(),identity_version:2,verified_family_name:'Qualification Identité'}};
 const e1=await makeV2(),e2=await makeV2();
 const noKey=createBootikService(db,{securityDb,provisionDb,provisionToken});
 assert.equal((await noKey('family-provision',e1,provisionToken)).status,503);
 const a1=await handle('family-provision',e1,provisionToken),a2=await handle('family-provision',e2,provisionToken);
 assert.equal(a1.status,200);assert.equal(a2.status,200);assert.equal(a1.body.identifier,'bk-qualification-identite');assert.equal(a2.body.identifier,'bk-qualification-identite2');
 assert.match(a1.body.temporary_password,/^[0-9]{6}$/);assert.match(a2.body.temporary_password,/^[0-9]{6}$/);
 assert.equal((await handle('family-provision',e1,provisionToken)).body.temporary_password,undefined);
 const loginV2=(handler,id,code)=>handler('login',{app_id:'BOOTIK',identifier:id,password:code,installation_id:randomUUID(),platform:'test',remember_device:true},null,randomUUID());
 const wrong=a1.body.temporary_password==='000000'?'000001':'000000';
 const restarted=createBootikService(db,{securityDb,provisionDb,provisionToken,activationKey});
 for(let n=0;n<5;n++)assert.equal((await loginV2(n%2?restarted:handle,a1.body.identifier,wrong)).status,401);
 assert.equal((await loginV2(restarted,a1.body.identifier,a1.body.temporary_password)).status,401);
 await one("update bootik.bk_password_controls set activation_expires_at=clock_timestamp()-interval '1 second' where organization_id=$1 and app_id=$2 and user_id=$3",[e2.organization_id,a,e2.central_user_id]);
 assert.equal((await loginV2(handle,a2.body.identifier,a2.body.temporary_password)).status,401);
 const v2Reset={...ownerReset,event_id:randomUUID(),organization_id:e2.organization_id,site_id:e2.site_id,central_user_id:e2.central_user_id,identity_version:2};
 const issued=await handle('family-provision',v2Reset,provisionToken);assert.equal(issued.status,200);assert.match(issued.body.temporary_password,/^[0-9]{6}$/);
 const activated=await loginV2(handle,a2.body.identifier,issued.body.temporary_password);assert.equal(activated.status,200);assert.equal(activated.body.refresh_token,undefined);assert.equal(activated.body.offline_until,activated.body.server_now);
 assert.equal((await loginV2(restarted,a2.body.identifier,issued.body.temporary_password)).status,401);
 assert.equal((await handle('change-password',{app_id:'BOOTIK',current_password:issued.body.temporary_password,new_password:'nouveau9'},activated.body.access_token)).status,403);
 const collision={app_id:'BOOTIK',identifier:a1.body.identifier,password:'nouveau9',confirmation:'nouveau9'};
 assert.equal((await handle('change-password',collision,activated.body.access_token)).status,409);
 const newAlias={...collision,identifier:'BK-QUALIFICATION-PERSONNEL'};
 assert.equal((await handle('change-password',newAlias,activated.body.access_token)).status,204);
 assert.equal((await loginV2(handle,a2.body.identifier,'nouveau9')).status,401);
 assert.equal((await loginV2(handle,newAlias.identifier,'nouveau9')).status,200);
 }
 // First-use progression: identity scoped, server persisted, no forged legal receipt.
 const firstUse=await handle('onboarding-state',{app_id:'BOOTIK'},token);assert.equal(firstUse.status,200);assert.equal(firstUse.body.discovery_completed,false);
 const unavailableHandler=createBootikService(db,{securityDb,requireLegalDocuments:true});
 const unavailable=await unavailableHandler('onboarding-state',{app_id:'BOOTIK'},token);
 assert.equal(unavailable.status,200);
 assert.equal(unavailable.body.legal_unavailable,true);
 assert.deepEqual(unavailable.body.documents,[]);
 const unavailableError={status:503,body:{error:'BOOTIK_LEGAL_DOCUMENTS_UNAVAILABLE'}};
 assert.deepEqual(await unavailableHandler('onboarding-step',{app_id:'BOOTIK',step:'discovery'},token),unavailableError);
 assert.deepEqual(await unavailableHandler('operation',{app_id:'BOOTIK',site_id:s,action:'catalog',payload:{}},token),unavailableError);
 assert.equal((await unavailableHandler('onboarding-state',{app_id:'BOOTIK'},token)).body.discovery_completed,false);
 assert.equal((await handle('onboarding-step',{app_id:'BOOTIK',step:'tour'},token)).status,400);
 assert.equal((await handle('onboarding-step',{app_id:'BOOTIK',step:'legal',kind:'terms',version:'forged',sha256:'0'.repeat(64),accepted:true,locale:'fr'},token)).status,400);
 assert.equal((await handle('onboarding-step',{app_id:'BOOTIK',step:'discovery'},token)).body.discovery_completed,true);
 assert.equal((await handle('onboarding-step',{app_id:'BOOTIK',step:'tour'},token)).body.tour_completed,true);
 assert.equal((await handle('onboarding-state',{app_id:'BOOTIK'},token)).body.tour_completed,true);
 assert.equal((await unavailableHandler('onboarding-state',{app_id:'BOOTIK'},token)).body.legal_unavailable,false);
 assert.equal((await unavailableHandler('operation',{app_id:'BOOTIK',site_id:s,action:'catalog',payload:{}},token)).status,200);
 const legalDocuments=[{kind:'terms',version:'test-1',locale:'fr',text:'Conditions fictives exclusivement pour la recette automatisée.'},{kind:'privacy',version:'test-1',locale:'fr',text:'Notice fictive exclusivement pour la recette automatisée.'}];
 assert.throws(()=>createBootikService(db,{legalDocuments:[{...legalDocuments[0],text:' '.repeat(25)},legalDocuments[1]]}),{message:'INVALID_LEGAL_CONFIGURATION'});
 const legalHandle=createBootikService(db,{securityDb,requireLegalDocuments:true,legalDocuments});
 const docs=(await legalHandle('onboarding-state',{app_id:'BOOTIK'},token)).body.documents;assert.equal(docs.length,2);assert.ok(docs.every(d=>!d.accepted));
 assert.equal((await legalHandle('operation',{app_id:'BOOTIK',site_id:s,action:'catalog',payload:{}},token)).status,403);
 for(const d of docs){const p={app_id:'BOOTIK',step:'legal',kind:d.kind,version:d.version,locale:d.locale,sha256:d.sha256,accepted:true};assert.equal((await legalHandle('onboarding-step',{...p,sha256:'0'.repeat(64)},token)).status,400);assert.equal((await legalHandle('onboarding-step',p,token)).status,200);assert.equal((await legalHandle('onboarding-step',p,token)).status,200);}
 assert.ok((await legalHandle('onboarding-state',{app_id:'BOOTIK'},token)).body.documents.every(d=>d.accepted));assert.equal(Number((await one('select count(*) from bootik.bk_legal_acceptances where organization_id=$1 and user_id=$2',[o,u])).count),2);
 const merchant='TEST-DESTINATION',deviceToken=randomBytes(32).toString('hex');
 await one("insert into bootik.bk_payment_destinations(channel,reference,beneficiary,instructions) values('mtn_momo',$1,'Test merchant','Test only')",[merchant]);
 await one("insert into bootik.bk_merchant_devices(token_hash,channel,destination) values($1,'mtn_momo',$2)",[createHash('sha256').update(deviceToken).digest('hex'),merchant]);
 const payKey=randomUUID(),payInput={universe:'retailer',plan:'access',months:12,channel:'mtn_momo',request_key:payKey};
 const payment=await call('payment-intent',payInput);assert.equal(payment.status,200);const intent=payment.body.result;assert.equal(Number(intent.amount_fcfa),40000);
 assert.equal((await call('payment-intent',payInput)).body.result.id,intent.id);
 assert.equal((await call('payment-status',{intent_id:intent.id},foreign)).status,403);
 const when=new Date().toISOString(),ref='TEST-'+randomUUID().slice(0,8).toUpperCase();
 const payer={intent_id:intent.id,direction:'payer_debit',success:true,reference:ref,amount_fcfa:40000,destination:merchant,provider_at:when,evidence_sha:'a'.repeat(64)};
 assert.equal((await call('payment-debit',{...payer,amount_fcfa:1})).status,400);
 assert.equal((await call('payment-debit',payer)).status,200);
 assert.equal((await call('payment-debit',payer)).status,200);
 assert.equal((await call('payment-status',{intent_id:intent.id})).body.result.state,'awaiting_verification');
 assert.equal(await reconcilePending(paymentDb),0);
 const credit={channel:'mtn_momo',direction:'merchant_credit',success:true,sender_origin_id:'MobileMoney',reference:ref,amount_fcfa:40000,destination:merchant,provider_at:when,evidence_sha:'b'.repeat(64)};
 await assert.rejects(captureCredit(paymentDb,'c'.repeat(64),credit));
 await assert.rejects(captureCredit(paymentDb,deviceToken,{...credit,destination:'OTHER'}));
 await assert.rejects(db.query('select * from bootik.bk_merchant_proofs'));
 const creditId=await captureCredit(paymentDb,deviceToken,credit);assert.equal(await captureCredit(paymentDb,deviceToken,credit),creditId);
 assert.equal(await reconcilePending(paymentDb),1);assert.equal(await reconcilePending(paymentDb),0);
 const confirmed=await call('payment-status',{intent_id:intent.id});assert.equal(confirmed.body.result.state,'confirmed');assert.ok(confirmed.body.result.paid_period_id);
 assert.equal(Number((await one("select count(*) from bootik.bk_paid_periods where organization_id=$1 and universe='retailer'",[o])).count),1);
 const refund={app_id:'BOOTIK',intent_id:intent.id,direction:'verified_refund',success:true,channel:'mtn_momo',original_reference:ref,refund_reference:'REFUND-'+randomUUID().slice(0,8).toUpperCase(),amount_fcfa:40000,provider_at:new Date().toISOString(),evidence_sha:'e'.repeat(64)};
 await assert.rejects(confirmRefund(db,refund));await assert.rejects(confirmRefund(paymentDb,refund));await assert.rejects(confirmRefund(refundDb,{...refund,amount_fcfa:1}));
 assert.equal(await confirmRefund(refundDb,refund),confirmed.body.result.paid_period_id);assert.equal(await confirmRefund(refundDb,refund),confirmed.body.result.paid_period_id);
 await assert.rejects(confirmRefund(refundDb,{...refund,refund_reference:'OTHER-REF'}));
 assert.equal((await call('payment-status',{intent_id:intent.id})).body.result.state,'refunded');
 assert.ok((await one('select revoked_at from bootik.bk_paid_periods where id=$1',[confirmed.body.result.paid_period_id])).revoked_at);
 assert.equal(Number((await one('select count(*) from bootik.bk_refund_receipts where intent_id=$1',[intent.id])).count),1);
 assert.equal((await handle('recovery',{app_id:'BOOTIK',identifier},null)).status,204);
 assert.equal((await handle('logout',{app_id:'BOOTIK'},token)).status,204);assert.equal((await call('catalog',{})).status,401);assert.equal((await handle('refresh',{app_id:'BOOTIK',refresh_token:refreshed.body.refresh_token,installation_id:installation},null)).status,401);
 await assert.rejects(db.query('select bootik.bk_confirm_paid_period($1,$2,$3,$4,$5,$6,$7)',[o,a,'retailer','access',1,4000,'forged']));
 // Independent seeded organization: exact network totals, history, no-access and cross-universe tests.
 const netOrg=randomUUID(),netOwner=randomUUID(),netA=randomUUID(),netB=randomUUID(),netActivity=randomUUID(),netItem=randomUUID(),netBalA=randomUUID(),netBalB=randomUUID(),netIdentifier='network-test-'+netOwner,netSalt=randomBytes(16).toString('hex');
 await one('insert into auth.users(id) values($1)',[netOwner]);
 await one('insert into bootik.bk_organizations(organization_id,app_id,display_name) values($1,$2,$3)',[netOrg,a,'Network test']);
 await one('insert into bootik.bk_locations(id,organization_id,app_id,display_name) values($1,$2,$3,$4),($5,$2,$3,$6)',[netA,netOrg,a,'Network A',netB,'Network B']);
 await one('insert into bootik.bk_members(organization_id,app_id,user_id,role,active) values($1,$2,$3,$4,true)',[netOrg,a,netOwner,'promoteur']);
 await one('insert into bootik.bk_member_sites(organization_id,app_id,user_id,location_id) values($1,$2,$3,$4),($1,$2,$3,$5)',[netOrg,a,netOwner,netA,netB]);
 await one('insert into bootik.bk_credentials values($1,$2,$3,$4,$5,$6)',[netOrg,a,netOwner,netIdentifier,netSalt,await verifier('network-test-only',netSalt)]);
 await one("insert into bootik.bk_activities(id,app_id,organization_id,universe_code,profile_code,display_name,status) values($1,$2,$3,'retailer','boutique','Network retail','active')",[netActivity,a,netOrg]);
 await one('insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values($1,$2,$3,$4),($1,$2,$3,$5)',[a,netOrg,netActivity,netA,netB]);
 await one("insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,display_name,base_unit_code) values($1,$2,$3,$4,'NETWORK-SKU','Network product','unit')",[netItem,a,netOrg,netActivity]);
 await one("insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values($1,$2,$3,$4,'unit','base',1)",[a,netOrg,netActivity,netItem]);
 await one('insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,quantity_on_hand) values($1,$2,$3,$4,$5,$6,4),($7,$2,$3,$4,$8,$6,10)',[netBalA,a,netOrg,netActivity,netA,netItem,netBalB,netB]);
 await one('insert into bootik.bk_sale_prices values($1,$2,$3,$4,500)',[netItem,netOrg,netActivity,a]);
 await one('insert into bootik.bk_reorder_policies(app_id,organization_id,activity_id,location_id,item_id,minimum_quantity,target_quantity,safety_quantity) values($1,$2,$3,$4,$5,2,10,2)',[a,netOrg,netActivity,netA,netItem]);
 // Synthetic ledger history ONLY in the isolated PostgreSQL fixture, not a production mutation.
 const netSale=async(site,balance,q,daysAgo)=>one("insert into bootik.bk_sales(organization_id,app_id,activity_id,location_id,actor,idempotency_key,balance_id,quantity,unit_price_fcfa,total_fcfa,created_at) values($1,$2,$3,$4,$5,$6,$7,$8,500,$8::numeric*500,(((now() at time zone 'Africa/Douala')::date-$9::int)::timestamp at time zone 'Africa/Douala'))",[netOrg,a,netActivity,site,netOwner,randomUUID(),balance,q,daysAgo]);
 await netSale(netA,netBalA,1,8);await netSale(netA,netBalA,14,2);await netSale(netB,netBalB,3,2);
 const netLogin=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:netIdentifier,password:'network-test-only'},null,'network-test');assert.equal(netLogin.status,200);
 const netCall=(site,action,payload)=>handle('operation',{app_id:'BOOTIK',site_id:site,action,payload},netLogin.body.access_token);
 assert.equal((await netCall(netA,'trial',{universe:'retailer',plan:'access'})).status,200);
 const netS1=await netCall(netA,'site-summary',{universe:'retailer',days:7});assert.equal(netS1.status,200);assert.equal(netS1.body.result.revenue_fcfa,'7000');
 const netS2=await netCall(netB,'site-summary',{universe:'retailer',days:7});assert.equal(netS2.status,200);assert.equal(netS2.body.result.revenue_fcfa,'1500');
 assert.equal((await netCall(s,'site-summary',{universe:'retailer',days:7})).status,403);
 assert.equal((await netCall(netA,'site-summary',{universe:'distributor',days:7})).status,403);
 const actualForecast=await netCall(netA,'stock-forecast',{activity_id:netActivity,days:7,lead_days:3});assert.equal(actualForecast.status,200);
 const estimate=actualForecast.body.result.items.find(x=>x.item_id===netItem);assert.equal(estimate.status,'estimate');assert.equal(Number(estimate.daily_demand),2);assert.equal(Number(estimate.days_to_stockout),2);assert.equal(estimate.at_risk,true);assert.equal(Number(estimate.suggested_before_inbound),12);
 assert.equal((await netCall(s,'stock-forecast',{activity_id:netActivity,days:7,lead_days:3})).status,403);
 assert.equal((await netCall(netB,'stock-forecast',{activity_id:netActivity,days:7,lead_days:3})).body.result.items.length,0);
 // Independent C01 fixture: never alter D14-D18 network test balances.
 {
 const netOrg=randomUUID(),netOwner=randomUUID(),netA=randomUUID(),netB=randomUUID(),netActivity=randomUUID(),netItem=randomUUID(),netBalA=randomUUID(),netBalB=randomUUID(),netIdentifier='network-test-'+netOwner,netSalt=randomBytes(16).toString('hex');
 await one('insert into auth.users(id) values($1)',[netOwner]);
 await one('insert into bootik.bk_organizations(organization_id,app_id,display_name) values($1,$2,$3)',[netOrg,a,'Network test']);
 await one('insert into bootik.bk_locations(id,organization_id,app_id,display_name) values($1,$2,$3,$4),($5,$2,$3,$6)',[netA,netOrg,a,'Network A',netB,'Network B']);
 await one('insert into bootik.bk_members(organization_id,app_id,user_id,role,active) values($1,$2,$3,$4,true)',[netOrg,a,netOwner,'promoteur']);
 await one('insert into bootik.bk_member_sites(organization_id,app_id,user_id,location_id) values($1,$2,$3,$4),($1,$2,$3,$5)',[netOrg,a,netOwner,netA,netB]);
 await one('insert into bootik.bk_credentials values($1,$2,$3,$4,$5,$6)',[netOrg,a,netOwner,netIdentifier,netSalt,await verifier('network-test-only',netSalt)]);
 await one("insert into bootik.bk_activities(id,app_id,organization_id,universe_code,profile_code,display_name,status) values($1,$2,$3,'retailer','boutique','Network retail','active')",[netActivity,a,netOrg]);
 await one('insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values($1,$2,$3,$4),($1,$2,$3,$5)',[a,netOrg,netActivity,netA,netB]);
 await one("insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,display_name,base_unit_code) values($1,$2,$3,$4,'NETWORK-SKU','Network product','unit')",[netItem,a,netOrg,netActivity]);
 await one("insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values($1,$2,$3,$4,'unit','base',1)",[a,netOrg,netActivity,netItem]);
 await one('insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,quantity_on_hand) values($1,$2,$3,$4,$5,$6,4),($7,$2,$3,$4,$8,$6,10)',[netBalA,a,netOrg,netActivity,netA,netItem,netBalB,netB]);
 await one('insert into bootik.bk_sale_prices values($1,$2,$3,$4,500)',[netItem,netOrg,netActivity,a]);
 await one('insert into bootik.bk_reorder_policies(app_id,organization_id,activity_id,location_id,item_id,minimum_quantity,target_quantity,safety_quantity) values($1,$2,$3,$4,$5,2,10,2)',[a,netOrg,netActivity,netA,netItem]);
 // Synthetic ledger history ONLY in the isolated PostgreSQL fixture, not a production mutation.
 const netSale=async(site,balance,q,daysAgo)=>one("insert into bootik.bk_sales(organization_id,app_id,activity_id,location_id,actor,idempotency_key,balance_id,quantity,unit_price_fcfa,total_fcfa,created_at) values($1,$2,$3,$4,$5,$6,$7,$8,500,$8::numeric*500,(((now() at time zone 'Africa/Douala')::date-$9::int)::timestamp at time zone 'Africa/Douala'))",[netOrg,a,netActivity,site,netOwner,randomUUID(),balance,q,daysAgo]);
 await netSale(netA,netBalA,1,8);await netSale(netA,netBalA,14,2);await netSale(netB,netBalB,3,2);
 const netLogin=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:netIdentifier,password:'network-test-only'},null,'network-test');assert.equal(netLogin.status,200);
 const netCall=(site,action,payload)=>handle('operation',{app_id:'BOOTIK',site_id:site,action,payload},netLogin.body.access_token);
 assert.equal((await netCall(netA,'trial',{universe:'retailer',plan:'access'})).status,200);
 const netS1=await netCall(netA,'site-summary',{universe:'retailer',days:7});assert.equal(netS1.status,200);assert.equal(netS1.body.result.revenue_fcfa,'7000');
 const netS2=await netCall(netB,'site-summary',{universe:'retailer',days:7});assert.equal(netS2.status,200);assert.equal(netS2.body.result.revenue_fcfa,'1500');
 assert.equal((await netCall(s,'site-summary',{universe:'retailer',days:7})).status,403);
 assert.equal((await netCall(netA,'site-summary',{universe:'distributor',days:7})).status,403);
 // C01/P1: ACCESS retains sales; PREMIUM adds scoped operational/ledger metrics.
 assert.equal(netS1.body.result.consolidation,null);
 const netPremium=randomUUID();
 await one("insert into bootik.bk_paid_periods(id,organization_id,app_id,universe,plan,months,amount_fcfa,provider_reference,starts_at,ends_at) values($1,$2,$3,'retailer','premium',1,10000,$4,now()-interval '1 minute',now()+interval '1 month')",[netPremium,netOrg,a,'TEST-MULTISITE-'+netPremium]);
 const netAdvanced=await netCall(netA,'site-summary',{universe:'retailer',days:7});assert.equal(netAdvanced.status,200);
 const netMetrics=netAdvanced.body.result.consolidation;assert.equal(netMetrics.posted_entries,'0');assert.equal(netMetrics.inventory.stocked_references,'1');assert.equal(netMetrics.inventory.unknown_cost_balances,'1');assert.equal(netMetrics.inventory.physical_value_fcfa,null);assert.equal(netMetrics.inventory.outgoing_open_transfers,'0');
 await one('update bootik.bk_inventory_balances set unit_cost_fcfa=100 where id=$1',[netBalA]);
 const netBeforeShip=await netCall(netA,'site-summary',{universe:'retailer',days:7});assert.equal(Number(netBeforeShip.body.result.consolidation.inventory.physical_value_fcfa),400);
 const netVersion=(await one('select updated_at::text as version from bootik.bk_inventory_balances where id=$1',[netBalA])).version;
 const netTransfer=randomUUID();assert.equal((await netCall(netA,'transfer-ship',{destination_site:netB,balance_id:netBalA,transfer_id:netTransfer,quantity:2,expected_version:netVersion,reason:'C01 test transit'})).status,200);
 const netAfterShip=await netCall(netA,'site-summary',{universe:'retailer',days:7});assert.equal(Number(netAfterShip.body.result.consolidation.inventory.physical_value_fcfa),200);assert.equal(Number(netAfterShip.body.result.consolidation.inventory.transit_value_fcfa),200);assert.equal(netAfterShip.body.result.consolidation.inventory.outgoing_open_transfers,'1');
 const netDest=await netCall(netB,'site-summary',{universe:'retailer',days:7});assert.equal(netDest.body.result.consolidation.inventory.outgoing_open_transfers,'0');
 assert.equal((await netCall(s,'site-summary',{universe:'retailer',days:7})).status,403);
 assert.equal((await netCall(netA,'transfer-receive',{transfer_id:netTransfer,receipt_id:randomUUID(),quantity:1,reason:'C01 wrong site'})).status,403);
 assert.equal((await netCall(netB,'transfer-receive',{transfer_id:netTransfer,receipt_id:randomUUID(),quantity:1,reason:'C01 partial receipt'})).status,200);
 const netPartial=await netCall(netA,'site-summary',{universe:'retailer',days:7});assert.equal(Number(netPartial.body.result.consolidation.inventory.transit_value_fcfa),100);

 // C01/P2: real posted ledger; use existing financial write contract and compare finance-state.
 const cashAccount=randomUUID(),revenueAccount=randomUUID(),expenseAccount=randomUUID();
 for(const [id,code,label,category] of [[cashAccount,'C01-CASH','Caisse C01','cash'],[revenueAccount,'C01-REV','Produits C01','revenue'],[expenseAccount,'C01-EXP','Charges C01','expense']]){
  assert.equal((await netCall(netA,'finance-account-create',{activity_id:netActivity,request_id:id,code,label,category})).status,200);
 }
 const post=async(site,amount,dr,cr)=>netCall(site,'finance-post',{activity_id:netActivity,request_id:randomUUID(),journal:'general',label:'Écriture C01',source_kind:'manual',entry_date:today,lines:[{account_id:dr,debit_fcfa:amount,credit_fcfa:'0'},{account_id:cr,debit_fcfa:'0',credit_fcfa:amount}]});
 assert.equal((await post(netA,'1000',cashAccount,revenueAccount)).status,200);
 assert.equal((await post(netB,'200',expenseAccount,cashAccount)).status,200);
 const ledgerA=(await netCall(netA,'site-summary',{universe:'retailer',days:30})).body.result.consolidation.ledger;
 const ledgerB=(await netCall(netB,'site-summary',{universe:'retailer',days:30})).body.result.consolidation.ledger;
 assert.equal(ledgerA.debit_fcfa,'1000');assert.equal(ledgerA.credit_fcfa,'1000');assert.equal(ledgerA.revenue_fcfa,'1000');assert.equal(ledgerA.expense_fcfa,'0');
 assert.equal(ledgerB.debit_fcfa,'200');assert.equal(ledgerB.credit_fcfa,'200');assert.equal(ledgerB.expense_fcfa,'200');assert.equal(ledgerB.unmatched_lines,'0');
 const finance=await netCall(netA,'finance-state',{activity_id:netActivity,sites:[netA,netB],days:30});assert.equal(finance.status,200);
 assert.equal(BigInt(ledgerA.debit_fcfa)+BigInt(ledgerB.debit_fcfa),BigInt(finance.body.result.total_debit_fcfa));
 assert.equal(BigInt(ledgerA.credit_fcfa)+BigInt(ledgerB.credit_fcfa),BigInt(finance.body.result.total_credit_fcfa));
 await one("update bootik.bk_member_sites set valid_until=now()-interval '1 second' where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4",[netOrg,a,netOwner,netB]);
 assert.equal((await netCall(netB,'site-summary',{universe:'retailer',days:30})).status,403);
 assert.equal((await netCall(netA,'finance-state',{activity_id:netActivity,sites:[netA,netB],days:30})).status,403);
 await one('update bootik.bk_member_sites set valid_until=null where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',[netOrg,a,netOwner,netB]);
 await one('delete from bootik.bk_paid_periods where id=$1',[netPremium]);
 assert.equal((await netCall(netA,'site-summary',{universe:'retailer',days:7})).body.result.consolidation,null);


 }

 // Read-only B2B: active compatible relation only; no direct table or foreign activity access.
 const netRule=await one("select id from bootik.bk_profile_compatibility_rules where retailer_profile_code='boutique' and distributor_profile_code='alimentaire_fmcg' and product_family_code='dry_food'");
 const netLink=randomUUID();
 await one("insert into bootik.bk_trade_links(id,app_id,buyer_organization_id,buyer_activity_id,seller_organization_id,seller_activity_id,compatibility_rule_id,status,activated_at) values($1,$2,$3,$4,$5,$6,$7,'active',now())",[netLink,a,netOrg,netActivity,o,dist,netRule.id]);
 const netList=await netCall(netA,'network-links',{activity_id:netActivity});assert.equal(netList.status,200);assert.equal(netList.body.result.items.length,1);assert.equal(netList.body.result.items[0].id,netLink);assert.equal(netList.body.result.items[0].product_family_code,'dry_food');assert.equal(netList.body.result.items[0].seller_organization_id,undefined);
 assert.equal((await netCall(netA,'network-links',{activity_id:dist})).status,403);
 assert.equal((await netCall(s,'network-links',{activity_id:netActivity})).status,403);
 await assert.rejects(db.query('select * from bootik.bk_trade_links'));
 await one("update bootik.bk_trade_links set status='suspended' where id=$1",[netLink]);
 assert.equal((await netCall(netA,'network-links',{activity_id:netActivity})).body.result.items.length,0);

 // D14: separate distributor, buyer invitation -> seller claim -> buyer validates.
 const sellerOrg=randomUUID(),sellerUser=randomUUID(),sellerSite=randomUUID(),sellerAct=randomUUID(),sellerSalt=randomBytes(16).toString('hex'),sellerIdentifier='invite-'+sellerUser;
 await one('insert into auth.users(id) values($1)',[sellerUser]);
 await one('insert into bootik.bk_organizations(organization_id,app_id,display_name) values($1,$2,$3)',[sellerOrg,a,'Invite distributor']);
 await one('insert into bootik.bk_locations(id,organization_id,app_id,display_name) values($1,$2,$3,$4)',[sellerSite,sellerOrg,a,'Seller site']);
 await one('insert into bootik.bk_members values($1,$2,$3,$4,true)',[sellerOrg,a,sellerUser,'promoteur']);
 await one('insert into bootik.bk_member_sites(organization_id,app_id,user_id,location_id) values($1,$2,$3,$4)',[sellerOrg,a,sellerUser,sellerSite]);
 await one('insert into bootik.bk_credentials values($1,$2,$3,$4,$5,$6)',[sellerOrg,a,sellerUser,sellerIdentifier,sellerSalt,await verifier('invite-test-only',sellerSalt)]);
 await one("insert into bootik.bk_activities(id,app_id,organization_id,universe_code,profile_code,display_name,status) values($1,$2,$3,'distributor','alimentaire_fmcg','Invite distributor','active')",[sellerAct,a,sellerOrg]);
 await one('insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values($1,$2,$3,$4)',[a,sellerOrg,sellerAct,sellerSite]);
 const sellerLogin=await handle('login',{app_id:'BOOTIK',installation_id:randomUUID(),platform:'test',identifier:sellerIdentifier,password:'invite-test-only'},null,'invite-seller');assert.equal(sellerLogin.status,200);
 const sellerCall=(action,payload)=>handle('operation',{app_id:'BOOTIK',site_id:sellerSite,action,payload},sellerLogin.body.access_token);
 assert.equal((await sellerCall('trial',{universe:'distributor',plan:'access'})).status,200);
 const buyerInvite=p=>netCall(netA,'network-invitation',{activity_id:netActivity,...p}),sellerInvite=p=>sellerCall('network-invitation',{activity_id:sellerAct,...p});
 const issued={kind:'issue',family:'dry_food',request_id:randomUUID()};
 const invite=await buyerInvite(issued);assert.equal(invite.status,200);const invitation=invite.body.result;assert.equal(invitation.state,'issued');assert.equal((await buyerInvite(issued)).body.result.code,invitation.code);
 assert.equal((await buyerInvite({kind:'claim',code:invitation.code})).status,403);
 assert.equal((await buyerInvite({kind:'approve',invitation_id:invitation.id})).status,400);
 assert.equal((await sellerInvite({kind:'claim',code:invitation.code})).body.result.state,'claimed');
 assert.equal((await sellerInvite({kind:'claim',code:invitation.code})).body.result.state,'claimed');
 assert.equal((await sellerInvite({kind:'approve',invitation_id:invitation.id})).status,403);
 assert.equal((await sellerCall('network-links',{activity_id:sellerAct})).body.result.items.length,0);
 const listing=await buyerInvite({kind:'list'});assert.equal(listing.body.result.items[0].partner_name,'Invite distributor');assert.equal(listing.body.result.items[0].code,null);
 const accepted=await buyerInvite({kind:'approve',invitation_id:invitation.id});assert.equal(accepted.status,200);assert.equal(accepted.body.result.state,'accepted');
 assert.equal((await buyerInvite({kind:'approve',invitation_id:invitation.id})).body.result.link_id,accepted.body.result.link_id);
 assert.equal((await sellerCall('network-links',{activity_id:sellerAct})).body.result.items[0].id,accepted.body.result.link_id);
 assert.equal((await netCall(netA,'network-links',{activity_id:netActivity})).body.result.items[0].id,accepted.body.result.link_id);
 const expired=(await buyerInvite({...issued,request_id:randomUUID()})).body.result;await one("update bootik.bk_network_invitations set expires_at=now()-interval '1 second' where id=$1",[expired.id]);assert.equal((await sellerInvite({kind:'claim',code:expired.code})).status,403);
 const declined=(await buyerInvite({...issued,request_id:randomUUID()})).body.result;assert.equal((await buyerInvite({kind:'decline',invitation_id:declined.id})).body.result.state,'declined');assert.equal((await sellerInvite({kind:'claim',code:declined.code})).status,403);
 await assert.rejects(db.query('select * from bootik.bk_network_invitations'));

 // D16: real standard-item publication, matched SKU/barcode, fixed-price order, reservation, partial shipment/receipt.
 {
 const sellerItem=randomUUID(),sellerBalance=randomUUID(),barcode='B2B-'+sellerItem;
 await one('update bootik.bk_catalog_items set barcode=$1 where id=$2',[barcode,netItem]);
 await one("insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,barcode,display_name,base_unit_code) values($1,$2,$3,$4,'SELLER-B2B',$5,'Produit réseau','unit')",[sellerItem,a,sellerOrg,sellerAct,barcode]);
 await one("insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values($1,$2,$3,$4,'unit','base',1)",[a,sellerOrg,sellerAct,sellerItem]);
 await one('insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,quantity_on_hand) values($1,$2,$3,$4,$5,$6,20)',[sellerBalance,a,sellerOrg,sellerAct,sellerSite,sellerItem]);
 const sellerTrade=p=>sellerCall('network-trade',{activity_id:sellerAct,...p}),buyerTrade=p=>netCall(netA,'network-trade',{activity_id:netActivity,...p}),linkId=accepted.body.result.link_id;
 const publish={kind:'publish',link_id:linkId,balance_id:sellerBalance,price_fcfa:'100',request_id:randomUUID()};
 assert.equal((await buyerTrade(publish)).status,403);
 const publication=await sellerTrade(publish);assert.equal(publication.status,200);const exposure=publication.body.result.id;
 assert.equal((await sellerTrade(publish)).body.result.id,exposure);
 const listed=await buyerTrade({kind:'list'});assert.equal(listed.status,200);assert.equal(listed.body.result.offers[0].id,exposure);assert.equal(listed.body.result.offers[0].quantity_on_hand,undefined);
 const submit={kind:'submit',link_id:linkId,exposure_id:exposure,balance_id:netBalA,price_fcfa:'100',quantity:'5',request_id:randomUUID()};
 assert.equal((await buyerTrade({...submit,price_fcfa:'99'})).status,400);
 const submitted=await buyerTrade(submit);assert.equal(submitted.status,200);const order=submitted.body.result.id;
 assert.equal((await buyerTrade(submit)).body.result.id,order);
 const act=(kind,quantity)=>({kind,order_id:order,request_id:randomUUID(),...(quantity?{quantity}:{})});
 const approve=act('approve');assert.equal((await buyerTrade(approve)).status,403);
 assert.equal((await sellerTrade(approve)).body.result.state,'confirmed');assert.equal((await sellerTrade(approve)).body.result.state,'confirmed');
 assert.equal(Number((await one('select quantity_reserved from bootik.bk_inventory_balances where id=$1',[sellerBalance])).quantity_reserved),5);
 assert.notEqual((await buyerTrade(act('receive','1'))).status,200);
 const ship=act('ship','3');assert.equal((await sellerTrade(ship)).body.result.state,'partially_shipped');assert.equal((await sellerTrade(ship)).body.result.state,'partially_shipped');
 assert.equal((await buyerTrade(act('receive','4'))).status,400);
 const receipt=act('receive','2');assert.equal((await buyerTrade(receipt)).body.result.state,'partially_delivered');assert.equal((await buyerTrade(receipt)).body.result.state,'partially_delivered');
 assert.equal((await sellerTrade(act('ship','2'))).status,200);assert.equal((await buyerTrade(act('receive','3'))).body.result.state,'delivered');
 const sellerAfter=await one('select quantity_on_hand,quantity_reserved from bootik.bk_inventory_balances where id=$1',[sellerBalance]);assert.equal(Number(sellerAfter.quantity_on_hand),15);assert.equal(Number(sellerAfter.quantity_reserved),0);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[netBalA])).quantity_on_hand),9);
 assert.equal(Number((await one("select count(*) from bootik.bk_inventory_movements where source_reference=$1 and idempotency_key like 'b2b:%'",[order])).count),5);
 assert.equal((await sellerTrade({kind:'hide',link_id:linkId,exposure_id:exposure,request_id:randomUUID()})).status,200);
 assert.equal((await buyerTrade({kind:'list'})).body.result.offers.length,0);
 assert.equal((await buyerTrade({...submit,request_id:randomUUID()})).status,403);
 await assert.rejects(db.query('select * from bootik.bk_trade_fulfillment'));
 await assert.rejects(db.query('select * from bootik.bk_trade_action_receipts'));

 // D17: revised price/quantity require explicit buyer approval. No reservation before confirmation.
 assert.equal((await sellerTrade({...publish,request_id:randomUUID()})).status,200);
 const second=(await buyerTrade({...submit,request_id:randomUUID()})).body.result.id;
 const action2=(kind,extras={})=>({kind,order_id:second,request_id:randomUUID(),...extras});
 const counter=action2('counter',{quantity:'3',price_fcfa:'120',note:'Quantité disponible réduite'});
 assert.equal((await buyerTrade(counter)).status,403);
 assert.equal((await sellerTrade(counter)).body.result.state,'waiting_buyer_confirmation');
 assert.equal(Number((await one('select quantity_reserved from bootik.bk_inventory_balances where id=$1',[sellerBalance])).quantity_reserved),0);
 assert.equal((await sellerTrade(action2('ship',{quantity:'1'}))).status,400);
 assert.equal((await buyerTrade(action2('accept-counter',{quantity:'3',price_fcfa:'100'}))).status,400);
 const accept2=action2('accept-counter',{quantity:'3',price_fcfa:'120'});
 assert.equal((await buyerTrade(accept2)).body.result.state,'confirmed');
 assert.equal((await buyerTrade(accept2)).body.result.state,'confirmed');
 assert.equal(Number((await one('select quantity_reserved from bootik.bk_inventory_balances where id=$1',[sellerBalance])).quantity_reserved),3);
 assert.equal((await buyerTrade(action2('cancel',{note:'Demande annulée'}))).status,400);
 const cancellation=action2('cancel',{note:'Rupture fournisseur'});
 assert.equal((await sellerTrade(cancellation)).body.result.state,'cancelled');
 assert.equal((await sellerTrade(cancellation)).body.result.state,'cancelled');
 const released=await one('select quantity_on_hand,quantity_reserved from bootik.bk_inventory_balances where id=$1',[sellerBalance]);assert.equal(Number(released.quantity_on_hand),15);assert.equal(Number(released.quantity_reserved),0);
 assert.equal(Number((await one("select count(*) from bootik.bk_inventory_movements where source_reference=$1 and movement_code='release'",[second])).count),1);
 const third=(await buyerTrade({...submit,request_id:randomUUID()})).body.result.id;
 assert.equal((await buyerTrade({kind:'cancel',order_id:third,request_id:randomUUID(),note:'Commande erronée'})).body.result.state,'cancelled');
 assert.equal((await sellerTrade({kind:'approve',order_id:third,request_id:randomUUID()})).status,400);
 assert.equal((await sellerTrade({kind:'cancel',order_id:order,request_id:randomUUID(),note:'Déjà livré'})).status,400);

 {
 const secondItem=randomUUID(),secondBuyerItem=randomUUID(),secondSellerBal=randomUUID(),secondBuyerBal=randomUUID(),secondBarcode='B2B2-'+secondItem;
 for(const [org,activity,itemId,bal,site,qty] of [[sellerOrg,sellerAct,secondItem,secondSellerBal,sellerSite,20],[netOrg,netActivity,secondBuyerItem,secondBuyerBal,netA,0]]){
  await one("insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,barcode,display_name,base_unit_code) values($1,$2,$3,$4,$5,$6,'Second article réseau','unit')",[itemId,a,org,activity,'SECOND-'+itemId,secondBarcode]);
  await one("insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values($1,$2,$3,$4,'unit','base',1)",[a,org,activity,itemId]);
  await one('insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,quantity_on_hand) values($1,$2,$3,$4,$5,$6,$7)',[bal,a,org,activity,site,itemId,qty]);
 }
 const p2=await sellerTrade({...publish,balance_id:secondSellerBal,request_id:randomUUID()});assert.equal(p2.status,200);
 const cart={kind:'submit-batch',link_id:linkId,request_id:randomUUID(),lines:[{exposure_id:exposure,balance_id:netBalA,price_fcfa:'100',quantity:'4'},{exposure_id:p2.body.result.id,balance_id:secondBuyerBal,price_fcfa:'100',quantity:'2'}]};
 const beforeBatch=Number((await one('select count(*) from bootik.bk_trade_orders where trade_link_id=$1',[linkId])).count);
 assert.equal((await buyerTrade({...cart,request_id:randomUUID(),lines:[cart.lines[0],{...cart.lines[1],price_fcfa:'99'}]})).status,400);
 assert.equal(Number((await one('select count(*) from bootik.bk_trade_orders where trade_link_id=$1',[linkId])).count),beforeBatch);
 const batch=await buyerTrade(cart);assert.equal(batch.status,200);assert.equal(batch.body.result.order_ids.length,2);assert.deepEqual((await buyerTrade(cart)).body.result.order_ids,batch.body.result.order_ids);
 const order4=batch.body.result.order_ids[0];const d18=(kind,extras={})=>({kind,order_id:order4,request_id:randomUUID(),...extras});
 assert.equal((await sellerTrade(d18('approve'))).status,200);assert.equal((await sellerTrade(d18('ship',{quantity:'2'}))).status,200);
 assert.equal((await sellerTrade(d18('close-remainder',{note:'Reliquat indisponible'}))).body.result.state,'shipped');
 assert.equal((await buyerTrade(d18('receive',{quantity:'2'}))).body.result.state,'delivered');
 assert.equal(Number((await one('select quantity_reserved from bootik.bk_inventory_balances where id=$1',[sellerBalance])).quantity_reserved),0);
 const requestReturn=d18('request-return',{quantity:'1',note:'Retour à vérifier'});assert.equal((await buyerTrade(requestReturn)).body.result.state,'return_requested');
 const return_id=requestReturn.request_id;assert.equal((await sellerTrade(d18('approve-return',{return_id}))).body.result.state,'return_approved');
 assert.equal((await buyerTrade(d18('ship-return',{return_id}))).body.result.state,'return_shipped');
 assert.equal((await sellerTrade(d18('receive-return',{return_id}))).body.result.state,'return_received');
 assert.equal(Number((await one('select quantity_damaged from bootik.bk_inventory_balances where id=$1',[sellerBalance])).quantity_damaged),1);
 const dueView=(await buyerTrade({kind:'list'})).body.result.orders.find(x=>x.id===order4);
 assert.equal(Number(dueView.outstanding_fcfa),100);assert.equal(Number(dueView.overpayment_fcfa),0);
 assert.equal((await sellerTrade(d18('record-settlement',{amount_fcfa:'101',method:'cash',reference:'D18 receipt'}))).status,400);
 const payment=d18('record-settlement',{amount_fcfa:'100',method:'cash',reference:'D18 receipt'});assert.equal((await sellerTrade(payment)).body.result.state,'settlement_recorded');assert.equal((await sellerTrade(payment)).body.result.state,'settlement_recorded');
 const view=(await buyerTrade({kind:'list'})).body.result.orders.find(x=>x.id===order4);assert.equal(Number(view.net_amount_fcfa),100);assert.equal(Number(view.declared_paid_fcfa),100);assert.equal(view.batch_id,cart.request_id);
 assert.equal(Number(view.outstanding_fcfa),0);assert.equal(Number(view.overpayment_fcfa),0);
 const secondReturn=d18('request-return',{quantity:'1',note:'Retour après règlement'});assert.equal((await buyerTrade(secondReturn)).body.result.state,'return_requested');
 const secondReturnId=secondReturn.request_id;
 assert.equal((await sellerTrade(d18('approve-return',{return_id:secondReturnId}))).body.result.state,'return_approved');
 assert.equal((await buyerTrade(d18('ship-return',{return_id:secondReturnId}))).body.result.state,'return_shipped');
 assert.equal((await sellerTrade(d18('receive-return',{return_id:secondReturnId}))).body.result.state,'return_received');
 const overpaid=(await buyerTrade({kind:'list'})).body.result.orders.find(x=>x.id===order4);
 assert.equal(Number(overpaid.net_amount_fcfa),0);assert.equal(Number(overpaid.declared_paid_fcfa),100);
 assert.equal(Number(overpaid.outstanding_fcfa),0);assert.equal(Number(overpaid.overpayment_fcfa),100);
 assert.equal(Number((await one('select count(*) from bootik.bk_trade_settlements where order_id=$1',[order4])).count),1);


 // C05/P4: divisible stock still cannot create a fractional FCFA obligation.
 {
 const kgSellerItem=randomUUID(),kgBuyerItem=randomUUID(),kgSellerBalance=randomUUID(),kgBuyerBalance=randomUUID(),kgBarcode='B2B-KG-'+kgSellerItem;
 for(const [org,activity,itemId,balanceId,site,qty] of [[sellerOrg,sellerAct,kgSellerItem,kgSellerBalance,sellerSite,10],[netOrg,netActivity,kgBuyerItem,kgBuyerBalance,netA,0]]){
  await one("insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,barcode,display_name,base_unit_code) values($1,$2,$3,$4,$5,$6,'Produit au poids','kg')",[itemId,a,org,activity,'KG-'+itemId,kgBarcode]);
  await one("insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values($1,$2,$3,$4,'kg','base',1)",[a,org,activity,itemId]);
  await one('insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,quantity_on_hand) values($1,$2,$3,$4,$5,$6,$7)',[balanceId,a,org,activity,site,itemId,qty]);
 }
 const offer=await sellerTrade({...publish,balance_id:kgSellerBalance,price_fcfa:'101',request_id:randomUUID()});assert.equal(offer.status,200);
 const submitted=await buyerTrade({kind:'submit',link_id:linkId,exposure_id:offer.body.result.id,balance_id:kgBuyerBalance,price_fcfa:'101',quantity:'2',request_id:randomUUID()});assert.equal(submitted.status,200);
 const kgOrder=submitted.body.result.id;
 const event=(kind,extra={})=>({kind,order_id:kgOrder,request_id:randomUUID(),...extra});
 assert.equal((await sellerTrade(event('approve'))).status,200);
 const badShip=event('ship',{quantity:'0.5'});assert.equal((await sellerTrade(badShip)).status,400);
 const stockBefore=await one('select quantity_on_hand,quantity_reserved from bootik.bk_inventory_balances where id=$1',[kgSellerBalance]);
 assert.equal(Number(stockBefore.quantity_on_hand),10);assert.equal(Number(stockBefore.quantity_reserved),2);
 const ship=event('ship',{quantity:'1'});assert.equal((await sellerTrade(ship)).status,200);assert.equal((await sellerTrade(ship)).status,200);
 const badReceive=event('receive',{quantity:'0.5'});assert.equal((await buyerTrade(badReceive)).status,400);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[kgBuyerBalance])).quantity_on_hand),0);
 assert.equal(Number((await one('select count(*) from bootik.bk_trade_action_receipts where id=any($1::uuid[])',[[badShip.request_id,badReceive.request_id]])).count),0);
 const receive=event('receive',{quantity:'1'});assert.equal((await buyerTrade(receive)).status,200);assert.equal((await buyerTrade(receive)).status,200);
 const close=event('close-remainder',{note:'Fin de livraison test'});assert.equal((await sellerTrade(close)).body.result.state,'delivered');
 const reconciled=(await buyerTrade({kind:'list'})).body.result.orders.find(x=>x.id===kgOrder);
 assert.equal(Number(reconciled.net_amount_fcfa),101);assert.equal(Number(reconciled.outstanding_fcfa),101);
 assert.equal(Number((await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[kgBuyerBalance])).quantity_on_hand),1);
 const stockAfter=await one('select quantity_on_hand,quantity_reserved from bootik.bk_inventory_balances where id=$1',[kgSellerBalance]);
 assert.equal(Number(stockAfter.quantity_on_hand),9);assert.equal(Number(stockAfter.quantity_reserved),0);
 }

 // F02/P2: two distinct organizations, physical empty returns, no monetary side effect.
 for(const [family,buyerProfile,sellerProfile,attrs] of [
  ['gas_cylinders','depot_gaz','gaz_energie',{marque:'TEST',capacite:'12.5 kg',proprietaire:'OWNER-TEST',etat_bouteille:'vide'}],
  ['beverages','cave','boissons_brasseries',{marque:'TEST',contenance:'65 cl',proprietaire:'OWNER-TEST',type_contenant:'bouteille',etat_contenant:'vide'}]
 ]){
  const buyerAct=randomUUID(),receiverAct=randomUUID(),returnLink=randomUUID();
  const sourceBalance=randomUUID(),destBalance=randomUUID(),sourceItem=randomUUID(),destItem=randomUUID();
  for(const [org,activity,site,universe,profile,itemId,balanceId,qty] of [
   [netOrg,buyerAct,netA,'retailer',buyerProfile,sourceItem,sourceBalance,10],
   [sellerOrg,receiverAct,sellerSite,'distributor',sellerProfile,destItem,destBalance,2]
  ]){
   await one("insert into bootik.bk_activities(id,app_id,organization_id,universe_code,profile_code,display_name,status) values($1,$2,$3,$4,$5,'Consignes test','active')",[activity,a,org,universe,profile]);
   await one('insert into bootik.bk_activity_locations(app_id,organization_id,activity_id,location_id) values($1,$2,$3,$4)',[a,org,activity,site]);
   await one("insert into bootik.bk_catalog_items(id,app_id,organization_id,activity_id,sku,display_name,base_unit_code,attributes) values($1,$2,$3,$4,$5,'Contenant vide','bouteille',$6::jsonb)",[itemId,a,org,activity,'EMPTY-'+itemId,JSON.stringify(attrs)]);
   await one("insert into bootik.bk_item_units(app_id,organization_id,activity_id,item_id,unit_code,unit_role,to_base_factor) values($1,$2,$3,$4,'bouteille','base',1)",[a,org,activity,itemId]);
   await one('insert into bootik.bk_inventory_balances(id,app_id,organization_id,activity_id,location_id,item_id,quantity_on_hand) values($1,$2,$3,$4,$5,$6,$7)',[balanceId,a,org,activity,site,itemId,qty]);
  }
  const rule=await one('select id from bootik.bk_profile_compatibility_rules where retailer_profile_code=$1 and distributor_profile_code=$2 and product_family_code=$3',[buyerProfile,sellerProfile,family]);
  await one("insert into bootik.bk_trade_links(id,app_id,buyer_organization_id,buyer_activity_id,seller_organization_id,seller_activity_id,compatibility_rule_id,status,activated_at) values($1,$2,$3,$4,$5,$6,$7,'active',now())",[returnLink,a,netOrg,buyerAct,sellerOrg,receiverAct,rule.id]);
  const send=p=>netCall(netA,'network-trade',{activity_id:buyerAct,...p}),recv=p=>sellerCall('network-trade',{activity_id:receiverAct,...p});
  const request={kind:'consign-request',link_id:returnLink,balance_id:sourceBalance,quantity:'4',request_id:randomUUID()};
  const requested=await send(request);assert.equal(requested.status,200);assert.equal(requested.body.result.state,'requested');assert.deepEqual((await send(request)).body.result,requested.body.result);
  const rid=request.request_id,act=(kind,extra={})=>({kind,return_id:rid,request_id:randomUUID(),...extra});
  const checkReceipt=id=>({kind:'consign-receipt',request_id:id});
  assert.deepEqual((await send(checkReceipt(rid))).body.result,{request_id:rid,confirmed:true,receipt:requested.body.result});
  assert.deepEqual((await recv(checkReceipt(rid))).body.result,{request_id:rid,confirmed:false});
  const unknown=randomUUID();assert.deepEqual((await send(checkReceipt(unknown))).body.result,{request_id:unknown,confirmed:false});

  assert.equal((await recv({kind:'consign-list'})).body.result.returns[0].id,rid);
  const buyerChoices=(await send({kind:'consign-list'})).body.result;
  assert.equal(buyerChoices.universe,'retailer');assert.ok(buyerChoices.links.some(x=>x.id===returnLink&&x.family===family));
  assert.ok(buyerChoices.balances.some(x=>x.balance_id===sourceBalance&&x.identity.state==='empty'));
  assert.ok(!buyerChoices.balances.some(x=>x.balance_id===destBalance));
  const sellerChoices=(await recv({kind:'consign-list'})).body.result;
  assert.equal(sellerChoices.universe,'distributor');assert.ok(sellerChoices.balances.some(x=>x.balance_id===destBalance&&x.identity.family===family));
  assert.ok(!sellerChoices.balances.some(x=>x.balance_id===sourceBalance));
  assert.ok(!sellerChoices.returns.some(x=>x.source_balance||x.source_site));

  assert.notEqual((await send(act('consign-ship',{quantity:'1'}))).status,200);
  const accept=act('consign-accept',{balance_id:destBalance});
  await one("update bootik.bk_catalog_items set attributes=attributes||'{\"proprietaire\":\"OTHER\"}'::jsonb where id=$1",[destItem]);
  assert.notEqual((await recv(accept)).status,200);
  await one('update bootik.bk_catalog_items set attributes=$2::jsonb where id=$1',[destItem,JSON.stringify(attrs)]);
  assert.equal((await recv(accept)).body.result.state,'accepted');
  const ship=act('consign-ship',{quantity:'4'});assert.equal((await send(ship)).body.result.in_transit,4);assert.equal((await send(ship)).body.result.in_transit,4);
  assert.notEqual((await recv(act('consign-receive',{quantity:'5'}))).status,200);
  await one('update bootik.bk_inventory_balances set unit_cost_fcfa=100 where id=$1',[destBalance]);
  assert.notEqual((await recv(act('consign-receive',{quantity:'1'}))).status,200);
  const preserved=await one('select quantity_on_hand,unit_cost_fcfa from bootik.bk_inventory_balances where id=$1',[destBalance]);
  assert.equal(Number(preserved.quantity_on_hand),2);assert.equal(Number(preserved.unit_cost_fcfa),100);
  await one('update bootik.bk_inventory_balances set unit_cost_fcfa=null where id=$1',[destBalance]);
  const receipt=act('consign-receive',{quantity:'2',damaged_quantity:'1'});assert.equal((await recv(receipt)).body.result.in_transit,2);assert.equal((await recv(receipt)).body.result.in_transit,2);
  const done=await recv(act('consign-receive',{quantity:'2'}));assert.equal(done.body.result.state,'received');assert.equal(done.body.result.financial_effect,false);
  const recovered=(await send(checkReceipt(ship.request_id))).body.result;
  assert.equal(recovered.confirmed,true);assert.equal(recovered.receipt.in_transit,4);
  assert.equal((await recv(checkReceipt(ship.request_id))).body.result.confirmed,false);
  const source=await one('select quantity_on_hand from bootik.bk_inventory_balances where id=$1',[sourceBalance]),dest=await one('select quantity_on_hand,quantity_damaged from bootik.bk_inventory_balances where id=$1',[destBalance]);
  assert.equal(Number(source.quantity_on_hand),6);assert.equal(Number(dest.quantity_on_hand),6);assert.equal(Number(dest.quantity_damaged),1);
  assert.equal(Number((await one("select count(*) from bootik.bk_inventory_movements where source_reference=$1 and idempotency_key like 'consign:%'",[rid])).count),3);
  assert.equal(Number((await one('select count(*) from bootik.bk_trade_orders where trade_link_id=$1',[returnLink])).count),0);
  await assert.rejects(db.query('select * from bootik.bk_consignment_returns'));
 }
 await assert.rejects(db.query('select * from bootik.bk_trade_returns'));await assert.rejects(db.query('select * from bootik.bk_trade_settlements'));
 }
 }





 }finally{await provisionDb.end();await securityDb.end();await refundDb.end();await paymentDb.end();await db.end();await admin.end()}
});
