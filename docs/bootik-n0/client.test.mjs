import {test} from 'node:test';import assert from 'node:assert/strict';import {operation,syncEvent} from '../../apps/web/bootik/src/operations.mjs';
import {createHash} from 'node:crypto';
import {fingerprintPaymentSms,parsePaymentAmount,parsePaymentDate} from '../../apps/web/bootik/src/payment-evidence.mjs';

test('subscription SMS proof returns a fingerprint and rejects secret markers before hashing',async(t)=>{
 const notification='Paiement de 4000 FCFA. Code transaction: TEST-PAYMENT.';
 assert.equal(await fingerprintPaymentSms(` ${notification} `),createHash('sha256').update(notification).digest('hex'));
 const digest=t.mock.method(crypto.subtle,'digest');
 for(const text of ['Votre code de vérification : 000000','Code à usage unique : 000000','Your one-time code is 000000','Ne communiquez jamais le P.I.N. de votre compte','Vérifiez avec cet ＯＴＰ : 000000','N’utilisez pas ce mot de passe','Code d’authentification : 000000','Code P\u200bIN : 000000','123','x'.repeat(8001)]){
  await assert.rejects(fingerprintPaymentSms(text),{message:'INVALID_PAYMENT_SMS'});
 }
 assert.equal(digest.mock.callCount(),0);
});

test('subscription declaration rejects ambiguous amounts and nonexistent calendar dates',()=>{
 assert.equal(parsePaymentAmount(' 4000 '),4000);
 for(const value of ['4e3','0xfa0','4 000','4,000','4000.00','-4000','0','9007199254740992'])assert.equal(parsePaymentAmount(value),null);
 assert.equal(parsePaymentDate('2024-02-29 15:00'),'2024-02-29T14:00:00.000Z');
 assert.equal(parsePaymentDate('2026-11-26T15:00:20.123Z'),'2026-11-26T15:00:20.123Z');
 for(const value of ['2026-02-29 15:00','2026-04-31T15:00:00+01:00','2026-03-01T24:00:00Z','2026-03-01T15:00:00+25:00','2026-03-01',''])assert.throws(()=>parsePaymentDate(value),{message:'INVALID_PAYMENT_DATE'});
});
const s={app_id:'BOOTIK',organization_id:'o',member_id:'m',access_token:'test-token',expires_at:Date.now()+600000,sites:[{id:'s'}]};
const receipt={app_id:'BOOTIK',organization_id:'o',member_id:'m',site_id:'s',action:'trial',state:'acknowledged',result:{expires_at:'test'}};
test('accepts scoped receipt',async()=>{const v=await operation('https://example.test',s,'s','trial',{universe:'retailer'},async(url,opts)=>{assert.equal(opts.headers.Authorization,'Bearer test-token');assert.equal(JSON.parse(opts.body).site_id,'s');return {ok:true,json:async()=>receipt}});assert.equal(v.expires_at,'test')});
test('rejects cross-site, wrong receipt and non-HTTPS',async()=>{const fetcher=async()=>({ok:true,json:async()=>({...receipt,organization_id:'other'})});await assert.rejects(operation('https://example.test',s,'other','trial',{},fetcher));await assert.rejects(operation('https://example.test',s,'s','trial',{},fetcher));await assert.rejects(operation('http://example.test',s,'s','trial',{},fetcher))});

test('stock receipts are bound to event type, member and site',async()=>{
 const session={...s,role:'manager'},e={eventId:'stock-event',orgId:'o',memberId:'m',siteId:'s',aggregateType:'stock',payload:JSON.stringify({idempotency_key:'stock-event',stock_kind:'receipt'})};
 const result={app_id:'BOOTIK',organization_id:'o',member_id:'m',site_id:'s',event_id:'stock-event',action:'sync-stock',state:'acknowledged',result:{stock_event_id:'stock-receipt'}};
 const sender=body=>async(url,opts)=>{assert.equal(JSON.parse(opts.body).action,'sync-stock');return {ok:true,json:async()=>body}};
 assert.equal((await syncEvent('https://example.test',session,'s',e,sender(result))).result.stock_event_id,'stock-receipt');
 await assert.rejects(syncEvent('https://example.test',session,'s',e,sender({...result,action:'sync-sale'})));
 await assert.rejects(syncEvent('https://example.test',session,'s',e,sender({...result,result:{sale_id:'different'}})));
 await assert.rejects(syncEvent('https://example.test',session,'s',e,sender({...result,member_id:'other'})));
 await assert.rejects(syncEvent('https://example.test',{...session,role:'staff'},'s',e,sender(result)));
});

import {fetchCatalog,searchCatalog} from '../../apps/web/bootik/src/operations.mjs';
test('catalogue local 5100 fiches: pagination et recherche SKU/code/lot/emplacement',async()=>{
 const rows=Array.from({length:5100},(_,i)=>({balance_id:String(i+1),display_name:'Référence '+(i+1),sku:'SKU-'+(i+1),barcode:i===5099?'0012345678901':'',storage_label:i===5099?'Étagère Z':'',available:1,unit_price_fcfa:100}));
 const fake=async(url,opts)=>{const req=JSON.parse(opts.body);const offset=Number(req.payload.cursor??0);const items=rows.slice(offset,offset+500);return {ok:true,json:async()=>({...receipt,action:'catalog',result:{items,next_cursor:offset+500<rows.length?items.at(-1).balance_id:null}})}};
 const result=await fetchCatalog('https://example.test',s,'s',fake);assert.equal(result.length,5100);assert.equal(searchCatalog(result,'0012345678901')[0].sku,'SKU-5100');assert.equal(searchCatalog(result,'etagere z').length,1);
 await assert.rejects(fetchCatalog('https://example.test',s,'s',async()=>({ok:true,json:async()=>({...receipt,action:'catalog',result:{items:[rows[0]],next_cursor:'invalid'}})})));
});

import {profileColumns,template,parseCsv} from '../../apps/server/bootik/stock-import.mjs';
test('22 profils CSV et parser strict sans perte des zéros',()=>{assert.equal(Object.keys(profileColumns).length,22);for(const key of Object.keys(profileColumns)){assert.ok(template(key).includes('quantite_initiale'));assert.ok(profileColumns[key].every(x=>template(key).includes(x)))}assert.deepEqual(parseCsv('nom;code\n"Produit; A";00001'),[['nom','code'],['Produit; A','00001']]);assert.throws(()=>parseCsv('nom;code\n"non ferme'));});

test('grouped FEFO receipt cannot acknowledge a regular sale',async()=>{
 const e={eventId:'group',orgId:'o',memberId:'m',siteId:'s',aggregateType:'item-sale',payload:JSON.stringify({idempotency_key:'group',item_id:'i',unit_code:'pack',quantity:1})};const result={...receipt,action:'sync-item-sale',event_id:'group',result:{sale_group_id:'g'}};
 const sender=body=>async(url,opts)=>{assert.equal(JSON.parse(opts.body).action,'sync-item-sale');return {ok:true,json:async()=>body}};
 assert.equal((await syncEvent('https://example.test',s,'s',e,sender(result))).result.sale_group_id,'g');await assert.rejects(syncEvent('https://example.test',s,'s',e,sender({...result,action:'sync-sale'})));
});

import {permitsSite,permitsOffline} from '../../apps/web/bootik/src/session.mjs';
test('offline lease expires monotonically and rejects abnormal clock rollback',()=>{const x={sites:[{id:'s'}],server_now:100000,offline_until:160000,expires_at:200000,observed_wall:300000,observed_mono:1000};assert.equal(permitsOffline(x,'s',350000,51000),true);assert.equal(permitsOffline(x,'s',360000,61000),false);assert.equal(permitsSite(x,'s',360000,61000),true);assert.equal(permitsSite(x,'s',300000,61000),false);assert.equal(permitsSite(x,'other',350000,51000),false)});


test('workspace D4 keeps distinct role homes and rejects non-authorized deep links',async()=>{const {routeIds,safeWorkspaceRoute,workspaceGroup,workspaceHome,workspaceLabel,activityGroups}=await import('../../apps/web/bootik/src/workspace-navigation.mjs');const {profiles}=await import('../../apps/web/bootik/src/domain.mjs');assert.equal(routeIds('promoteur').length,12);assert.equal(routeIds('manager').length,12);assert.equal(routeIds('staff').length,8);assert.deepEqual(routeIds('unknown'),[]);for(const r of ['catalog','purchases','customers','finance','invalid'])assert.equal(safeWorkspaceRoute(r,'staff'),'overview');for(const role of ['promoteur','manager','staff']){assert.equal(safeWorkspaceRoute('profile',role),'profile');assert.ok(workspaceHome(role).quick.every(r=>routeIds(role).includes(r)));}assert.equal(new Set(['promoteur','manager','staff'].map(r=>workspaceHome(r).title)).size,3);assert.notEqual(workspaceGroup('profile'),workspaceGroup('billing'));assert.equal(workspaceLabel('billing','Abonnement','staff'),'Mes droits');const rows=profiles.map(([profile_code,display_name],i)=>({id:String(i),profile_code,display_name,universe_code:i<14?'retailer':'distributor'}));const groups=activityGroups([...rows,{...rows[0],id:'bad',universe_code:'distributor'}],profiles);assert.equal(groups.retailer.length,14);assert.equal(groups.distributor.length,8);});


test('B2B candidate preserves gas and ZIPPLE bar boundaries, human approval and non-fictitious forecasts',async()=>{const {networkCompatibility,replenishmentForecast,canFirmOrder}=await import('../../apps/web/bootik/src/distribution-policy.mjs');assert.equal(networkCompatibility({buyerApp:'BOOTIK',buyerProfile:'depot_gaz',sellerProfile:'gaz_energie',productFamily:'gas_cylinders'}),'requires_qualification');assert.equal(networkCompatibility({buyerApp:'ZIPPLE',buyerProfile:'snack_bar',sellerProfile:'boissons_brasseries',productFamily:'beverages'}),'requires_qualification');assert.equal(networkCompatibility({buyerApp:'ZIPPLE',buyerProfile:'snack_bar',sellerProfile:'gaz_energie',productFamily:'gas_cylinders'}),'denied');assert.equal(networkCompatibility({buyerApp:'ZIPPLE',buyerProfile:'restaurant',buyerBarEnabled:true,sellerProfile:'boissons_brasseries',productFamily:'beverages'}),'requires_qualification');assert.equal(networkCompatibility({buyerApp:'ZIPPLE',buyerProfile:'restaurant',sellerProfile:'boissons_brasseries',productFamily:'beverages'}),'denied');assert.equal(canFirmOrder({termsChanged:false}),false);assert.equal(canFirmOrder({supplierApprovedBy:'fixture',supplierApprovedAt:1,termsChanged:true}),false);assert.equal(canFirmOrder({supplierApprovedBy:'fixture',supplierApprovedAt:1,termsChanged:true,buyerApprovedBy:'fixture2',buyerApprovedAt:2}),true);const p={available:10,sold:20,historyDays:10,leadDays:6,safetyStock:3,targetStock:15,confirmedInbound:5,asOfMs:100,nowMs:101,maxAgeMs:10};const f=replenishmentForecast(p);assert.equal(f.daysToStockout,5);assert.equal(f.atRisk,true);assert.equal(f.suggestedQuantity,12);assert.equal(f.requiresHumanApproval,true);assert.equal(replenishmentForecast({...p,nowMs:200}).status,'insufficient_data');assert.equal(replenishmentForecast({...p,historyDays:0}).status,'insufficient_data');});


test('account directory maps both universes to existing native function codes without granting access',async()=>{const {accountTypes,nativeFunctions,memberFunctionLabel,profileStockFocus}=await import('../../apps/web/bootik/src/account-catalog.mjs');const {profiles}=await import('../../apps/web/bootik/src/domain.mjs');assert.equal(accountTypes('retailer').length,9);assert.equal(accountTypes('distributor').length,13);assert.equal(nativeFunctions.length,13);assert.deepEqual(accountTypes('unknown'),[]);for(const u of ['retailer','distributor']){const rows=accountTypes(u);assert.equal(new Set(rows.map(x=>x.code)).size,rows.length);assert.equal(rows.filter(x=>x.provision==='central_owner').length,1);for(const x of rows.filter(x=>x.code!=='promoteur'))assert.ok(nativeFunctions.some(f=>f[0]===x.code));}assert.equal(memberFunctionLabel('sales','staff'),'Commercial terrain');assert.equal(memberFunctionLabel('unknown','staff'),'Employé');assert.ok(profiles.every(([code])=>profileStockFocus(code)));assert.equal(profileStockFocus('unknown'),null);});


test('organization preference does not grant routes or sites; plan account counts stay distinct',async()=>{const {organizationModes,organizationMode,authorizedSiteSelection}=await import('../../apps/web/bootik/src/organization-mode.mjs');const {accountTypes}=await import('../../apps/web/bootik/src/account-catalog.mjs');assert.equal(organizationModes('promoteur').length,3);assert.deepEqual(organizationModes('staff'),[]);assert.equal(organizationMode('manager','solo',['cash']),null);assert.equal(organizationMode('promoteur','unknown',['cash']),null);assert.deepEqual(organizationMode('promoteur','solo',['cash']).quick,['cash']);assert.equal(authorizedSiteSelection([{id:'a',name:'A'},{id:'b',name:'B'}],'b'),'b');assert.equal(authorizedSiteSelection([{id:'a',name:'A'}],'other'),null);assert.equal(accountTypes('retailer','access').length,3);assert.equal(accountTypes('distributor','access').length,4);assert.equal(accountTypes('retailer','premium').length,9);assert.equal(accountTypes('distributor','premium').length,13);assert.deepEqual(accountTypes('retailer','unknown'),[]);});


test('organization preference is isolated per authenticated organization and member',async()=>{const {readModePreference,writeModePreference}=await import('../../apps/web/bootik/src/organization-mode.mjs');const m=new Map();const store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};assert.equal(writeModePreference(store,'org','owner','solo'),true);assert.equal(readModePreference(store,'org','owner'),'solo');assert.equal(readModePreference(store,'other','owner'),'');assert.equal(readModePreference(store,'org','other'),'');assert.equal(writeModePreference(store,'org','owner','admin'),false);assert.equal(readModePreference(store,'org','owner'),'solo');assert.equal(writeModePreference(store,'org','owner','multisite'),true);assert.equal(readModePreference(store,'org','owner'),'multisite');assert.equal(readModePreference({getItem(){throw Error('blocked')}},'org','owner'),'');});


test('authenticated function only informs presentation and never extends routes',async()=>{const {verifiedFunction}=await import('../../apps/web/bootik/src/session.mjs');const {workspaceHome,routeIds}=await import('../../apps/web/bootik/src/workspace-navigation.mjs');assert.equal(verifiedFunction({role:'staff',function_code:'sales'}),'sales');assert.equal(verifiedFunction({role:'promoteur',function_code:'sales'}),null);assert.equal(verifiedFunction({role:'staff',function_code:'unknown'}),null);assert.equal(verifiedFunction({role:'staff'}),null);for(const f of ["director","site_manager","stock_manager","buyer","cashier","accountant","auditor","delivery","territory_manager","sales","picker","collection","crm"])for(const role of ['manager','staff','promoteur'])assert.ok(workspaceHome(role,f).quick.every(id=>routeIds(role).includes(id)));assert.deepEqual(workspaceHome('manager','stock_manager').quick,['stock','catalog','purchases']);});


test('B2B fulfillment preserves exact quantities and rejects invalid or unapproved forward transitions',async()=>{const {fulfillmentBalance,validateForwardTrade}=await import('../../apps/server/bootik/distribution-workflow.mjs');assert.deepEqual(fulfillmentBalance({accepted:'10.125',shipped:'6.125',received:'3.125'}),{toShip:'4',inTransit:'3',received:'3.125',complete:false});assert.throws(()=>fulfillmentBalance({accepted:'5',shipped:'6',received:'1'}));assert.throws(()=>fulfillmentBalance({accepted:'5',shipped:'4',received:'5'}));const base={linkActive:true,supplierApproval:true,buyerApproval:false,termsChanged:false,lines:[{accepted:'10',shipped:'10',received:'8'}]};assert.equal(validateForwardTrade({...base,from:'shipped',to:'delivered',side:'buyer'}),false);assert.equal(validateForwardTrade({...base,from:'shipped',to:'partially_delivered',side:'buyer'}),true);assert.equal(validateForwardTrade({...base,from:'supplier_accepted',to:'confirmed',side:'seller',termsChanged:true}),false);assert.equal(validateForwardTrade({...base,from:'waiting_buyer_confirmation',to:'confirmed',side:'buyer',termsChanged:true,buyerApproval:true}),true);assert.equal(validateForwardTrade({...base,from:'shipped',to:'delivered',side:'buyer',linkActive:false,lines:[{accepted:'10',shipped:'10',received:'10'}]}),false);assert.equal(validateForwardTrade({...base,from:'shipped',to:'delivered',side:'buyer',lines:[{accepted:'10',shipped:'10',received:'10'}]}),true);});


test('multisite summary never treats an unavailable site as zero or double-counts sites',async()=>{const {summarizeSites}=await import('../../apps/web/bootik/src/multisite-summary.mjs');const r={universe:'retailer',days:7,as_of:'2026-12-08T10:00:00Z',revenue_fcfa:'9007199254740993',sales_lines:'2',activity_count:1};assert.deepEqual(summarizeSites([{site:'a',result:r},{site:'b',result:{...r,revenue_fcfa:'7'}}],['a','b'],'retailer',7),{complete:true,covered:2,revenue:'9007199254741000',lines:'4'});assert.equal(summarizeSites([{site:'a',result:r},{site:'b',result:null}],['a','b'],'retailer',7).revenue,null);assert.throws(()=>summarizeSites([{site:'a',result:r},{site:'a',result:r}],['a','b'],'retailer',7));});


test('professional navigation reorders but never removes or grants a route',async()=>{const {orderedWorkspaceRoutes,routeIds}=await import('../../apps/web/bootik/src/workspace-navigation.mjs');for(const role of ['promoteur','manager','staff'])for(const f of ['director','site_manager','stock_manager','buyer','cashier','accountant','auditor','delivery','territory_manager','sales','picker','collection','crm','unknown',null]){const ordered=orderedWorkspaceRoutes(role,f);assert.equal(ordered[0],'overview');assert.equal(ordered.length,new Set(ordered).size);assert.deepEqual([...ordered].sort(),routeIds(role).sort())}assert.deepEqual(orderedWorkspaceRoutes('manager','stock_manager').slice(0,4),['overview','stock','catalog','purchases']);assert.deepEqual(orderedWorkspaceRoutes('manager','buyer').slice(0,4),['overview','purchases','catalog','stock']);});


// D19A: Import 360 prevalidation, independent of SQL, B2B, plan or transport.
import {partnerTemplate} from '../../apps/server/bootik/stock-import.mjs';
import {previewPartnerFile} from '../../apps/server/bootik/service.mjs';
test('Import 360 customer: 1000 records, stable references and preserved phone',()=>{
 const rows=Array.from({length:1000},(_,i)=>'cl'+i+';Client '+i+';0690000000;');
 const csv=partnerTemplate('customer')+rows.join('\n');
 const result=previewPartnerFile('customer',csv);
 assert.equal(result.length,1000);
 assert.ok(result.every(r=>r.status==='valid'));
 assert.deepEqual(result[0],{record:1,status:'valid',external_ref:'CL0',data:{name:'Client 0',phone:'0690000000',email:''}});
 assert.throws(()=>previewPartnerFile('customer',csv+'\nCL1000;Client;1;'),{message:'CSV_TIERS_1_A_1000_ENREGISTREMENTS'});
 assert.throws(()=>parseCsv('x'.repeat(10001)),{message:'INVALID_CSV'});
});
test('Import 360 rejects all duplicate references and disallows financial columns',()=>{
 const result=previewPartnerFile('customer','reference_externe;nom;email\ncl01;A;a@b.co\nCL01;B;b@c.co\ncl02;C;bad');
 assert.deepEqual(result.map(r=>r.reason),['DOUBLON_FICHIER','DOUBLON_FICHIER','INVALID_EMAIL']);
 assert.throws(()=>previewPartnerFile('customer','reference_externe;nom;encours_fcfa\nCL01;A;100'),{message:'ENTETES_INVALIDES'});
 assert.throws(()=>previewPartnerFile('customer','reference_externe;nom\nCL01;"bad'),{message:'INVALID_CSV_QUOTE'});
 assert.throws(()=>partnerTemplate('constructor'),{message:'TYPE_TIERS_INVALIDE'});
});
test('Import 360 supplier uses the existing master validation and no implicit terms',()=>{
 const result=previewPartnerFile('supplier',partnerTemplate('supplier')+'FO01;"Nom; SA";0690000000;test@example.com;+237690000000;30\nFO02;B;;;;\nFO03;C;;;;366');
 assert.deepEqual(result[0].data,{name:'Nom; SA',phone:'0690000000',email:'test@example.com',whatsapp:'237690000000',terms_days:30});
 assert.deepEqual(result.slice(1).map(r=>r.reason),['INVALID_TERMS','INVALID_TERMS']);
 assert.throws(()=>previewPartnerFile('supplier','reference_externe;nom\nFO01;A'),{message:'ENTETES_INVALIDES'});
});

test('C01 advanced consolidation is exact, scope complete and never turns unknown costs into zero',async()=>{
 const {summarizeConsolidation}=await import('../../apps/web/bootik/src/multisite-summary.mjs');
 const inventory={stocked_references:'1',unknown_cost_balances:'0',physical_value_fcfa:'9007199254740993.25',outgoing_open_transfers:'1',unknown_cost_transfers:'0',transit_value_fcfa:'2.75'};
 const r={universe:'retailer',days:7,as_of:'2026-12-08T10:00:00Z',revenue_fcfa:'10',sales_lines:'1',activity_count:1,consolidation:{posted_entries:'2',inventory}};
 const other={...r,consolidation:{posted_entries:'3',inventory:{...inventory,physical_value_fcfa:'0.75',outgoing_open_transfers:'0',transit_value_fcfa:'0'}}};
 const rows=[{site:'a',result:r},{site:'b',result:other}];
 assert.deepEqual(summarizeConsolidation(rows,['a','b'],'retailer',7),{posted_entries:'5',inventory:{site_reference_count:'2',outgoing_open_transfers:'1',physical_value_fcfa:'9007199254740994',transit_value_fcfa:'2.75'}});
 assert.equal(summarizeConsolidation([{site:'a',result:r},{site:'b',result:null}],['a','b'],'retailer',7),null);
 assert.equal(summarizeConsolidation([{site:'a',result:{...r,consolidation:null}}],['a'],'retailer',7),null);
 const unknown={...r,consolidation:{posted_entries:'2',inventory:{...inventory,unknown_cost_balances:'1',physical_value_fcfa:null}}};
 assert.equal(summarizeConsolidation([{site:'a',result:unknown}],['a'],'retailer',7).inventory.physical_value_fcfa,null);
});

test('C01 P2 ledger reconciles exact posted amounts and refuses imbalance, partial and different periods',async()=>{
 const {summarizeLedger}=await import('../../apps/web/bootik/src/multisite-summary.mjs');
 const ledger={start_date:'2026-12-02',end_date:'2026-12-08',debit_fcfa:'9007199254740993',credit_fcfa:'9007199254740993',revenue_fcfa:'9007199254740993',expense_fcfa:'0',unmatched_lines:'0'};
 const r={universe:'retailer',days:7,as_of:'2026-12-08T10:00:00Z',revenue_fcfa:'1',sales_lines:'1',activity_count:1,consolidation:{ledger}};
 const other={...r,consolidation:{ledger:{...ledger,debit_fcfa:'200',credit_fcfa:'200',revenue_fcfa:'0',expense_fcfa:'200'}}};
 const rows=[{site:'a',result:r},{site:'b',result:other}];
 assert.equal(summarizeLedger(rows,['a','b'],'retailer',7).posted_result_fcfa,'9007199254740793');
 for(const delta of [{credit_fcfa:'0'},{unmatched_lines:'1'},{end_date:'2026-12-09'}]){
  assert.equal(summarizeLedger([rows[0],{site:'b',result:{...other,consolidation:{ledger:{...other.consolidation.ledger,...delta}}}}],['a','b'],'retailer',7),null);
 }
 assert.equal(summarizeLedger([rows[0],{site:'b',result:null}],['a','b'],'retailer',7),null);
 assert.equal(summarizeLedger(rows,['a','c'],'retailer',7),null);
});

test('C02 P1: Family V2 password policy matches server and Web; provisional sessions cannot access ERP or offline',async()=>{
 const web=await import('../../apps/web/bootik/src/session.mjs');const server=await import('../../apps/server/bootik/service.mjs');
 for(const [v,valid] of [['abcdefgh',true],['12345678',true],['é'.repeat(36),true],['é'.repeat(37),false],['a'.repeat(65),false],['1234567',false],['        ',false],['\uFEFF'.repeat(8),false]]){
  assert.equal(web.validPersonalPasswordV2(v),valid);assert.equal(server.validPersonalPasswordV2(v),valid);
 }
 const provisional={...s,require_password_change:true};
 assert.equal(web.permitsSite(provisional,'s'),false);assert.equal(web.permitsOffline(provisional,'s'),false);
 let called=false;await assert.rejects(operation('https://example.test',provisional,'s','catalog',{},async()=>{called=true;throw Error('MUST_NOT_CALL')}));assert.equal(called,false);
 const raw={...s,access_token:'x'.repeat(64),role:'staff',sites:[{id:'s',name:'Site'}],require_password_change:true,refresh_token:'y'.repeat(64)};
 assert.throws(()=>web.parseSession(raw),{message:'INVALID_SETUP_SESSION'});
});

test('C02 P2 native setup identifier matches Family namespace and rejects wrong prefix',async()=>{const w=await import('../../apps/web/bootik/src/session.mjs');const b=await import('../../apps/server/bootik/service.mjs');for(const [v,want] of [[' bk-mendomo2 ','BK-MENDOMO2'],['ＢＫ－ＮＯＭ','BK-NOM'],['LY-NOM',null],['BK-A',null],['BK-A--B',null],['BK-A B',null]]){assert.equal(w.canonicalSetupIdentifier(v),want);assert.equal(b.canonicalSetupIdentifier(v),want)}});

test('C02 P2 activation: verified surname normalization and six-digit secure generation',async()=>{const {initialBootikIdentifier,activationCode}=await import('../../apps/server/bootik/service.mjs');assert.equal(initialBootikIdentifier('Émène-Ngô'),'BK-EMENE-NGO');for(const v of ['A','123','',null,'名字'])assert.equal(initialBootikIdentifier(v),null);for(let i=0;i<40;i++)assert.match(activationCode(),/^[0-9]{6}$/)});

test('C03 P1 grouped navigation preserves every historical route exactly once for all role/function presentations',async()=>{
 const {routeIds,workspaceRouteGroups,workspaceGroup,workspaceGroupOrder}=await import('../../apps/web/bootik/src/workspace-navigation.mjs');
 for(const role of ['promoteur','manager','staff','unknown'])for(const f of [null,'director','site_manager','stock_manager','buyer','cashier','accountant','auditor','delivery','territory_manager','sales','picker','collection','crm','unknown']){
  const groups=workspaceRouteGroups(role,f),ids=groups.flatMap(g=>g.ids);
  assert.deepEqual([...ids].sort(),routeIds(role).sort());assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(groups.map(g=>g.label),workspaceGroupOrder.filter(label=>groups.some(g=>g.label===label)));
  for(const g of groups)assert.ok(g.ids.every(id=>workspaceGroup(id)===g.label));
 }
});

test('C04 P1: stock CSV accepts only the 22 declared profiles and preserves their specialized columns',async()=>{
 const {previewCsv}=await import('../../apps/server/bootik/stock-import.mjs');
 const normalize=(kind,data)=>{assert.equal(kind,'item');return data};
 for(const profile of Object.keys(profileColumns)){
  const field=profileColumns[profile][0];
  const value='Profil '+profile;
  const result=previewCsv(profile,'nom;sku;unite;prix_fcfa;code_barres;quantite_initiale;'+field+'\nProduit;SKU01;unit;100;00001;2;'+value,normalize);
  assert.equal(result.length,1,profile);
  assert.equal(result[0].status,'create',profile);
  assert.equal(result[0].data.barcode,'00001',profile);
  assert.equal(result[0].data.attributes[field],value,profile);
  assert.equal(result[0].quantity,2,profile);
 }
 for(const profile of ['constructor','__proto__','toString','unknown']){
  assert.throws(()=>template(profile),{message:'UNKNOWN_PROFILE'});
  assert.throws(()=>previewCsv(profile,'nom;sku;unite;prix_fcfa\nA;X;unit;1',normalize),{message:'CSV_1_A_30_LIGNES'});
 }
});


test('C04 P2 stock import segmentation preserves records and transport limits before any write',async()=>{
 const {planStockCsv}=await import('../../apps/server/bootik/stock-import.mjs');
 const scope={site_id:'00000000-0000-0000-0000-000000000001',activity_id:'00000000-0000-0000-0000-000000000002'};
 const normalize=(kind,data)=>({...data,sku:data.sku.toUpperCase()});
 const header='nom;sku;unite;prix_fcfa;code_barres;quantite_initiale';
 const records=Array.from({length:1000},(_,i)=>'"Produit; '+i+'";SKU'+i+';unit;100;'+String(i).padStart(6,'0')+';2');
 const plan=planStockCsv('boutique',[header,...records].join('\n'),normalize,scope);
 assert.equal(plan.version,1);assert.equal(plan.record_count,1000);assert.deepEqual(plan.issues,[]);assert.equal(plan.segments.length,34);
 let next=1;
 for(const seg of plan.segments){
  assert.equal(seg.first_record,next);assert.ok(seg.last_record-seg.first_record<30);
  assert.ok(seg.csv.length<=10000);
  assert.ok(new TextEncoder().encode(JSON.stringify({app_id:'BOOTIK',site_id:scope.site_id,action:'stock-import-apply',payload:{activity_id:scope.activity_id,batch_id:'00000000-0000-0000-0000-000000000003',csv:seg.csv}})).length<=16384);
  const parsed=parseCsv(seg.csv);assert.equal(parsed[1][0],'Produit; '+(next-1));assert.equal(parsed[1][4],String(next-1).padStart(6,'0'));next=seg.last_record+1;
 }
 assert.equal(next,1001);
 const dup=records.slice(0,31);dup[30]='Autre;sku0;unit;100;999999;2';
 const bad=planStockCsv('boutique',[header,...dup].join('\n'),normalize,scope);
 assert.deepEqual(bad.segments,[]);assert.deepEqual(bad.issues,[{record:1,reason:'DOUBLON_FICHIER'},{record:31,reason:'DOUBLON_FICHIER'}]);
 const unicode=Array.from({length:30},(_,i)=>'界'.repeat(150)+';U'+i+';unit;100;;2');
 const wide=planStockCsv('boutique',[header,...unicode].join('\n'),normalize,scope);
 assert.deepEqual(wide.issues,[]);assert.ok(wide.segments.every(x=>x.csv.length<=10000));
 assert.throws(()=>planStockCsv('boutique',[header,records[0]].join('\n'),normalize,{...scope,site_id:'wrong'}),{message:'INVALID_IMPORT_SCOPE'});
 assert.throws(()=>planStockCsv('boutique',[header,...records,records[0]].join('\n'),normalize,scope),{message:'CSV_1_A_1000_ENREGISTREMENTS'});
});


test('C05 P2 consigned containers conserve full and empty stock, reservations, transit and quarantine',async()=>{
 const {planConsignedLeg,consignedLegBalance}=await import('../../apps/server/bootik/distribution-workflow.mjs');
 for(const family of ['gas_cylinders','beverages'])for(const state of ['full','empty']){
  const container={family,brand:'Marque test',capacity:family==='gas_cylinders'?'12.5 kg':'65 cl',ownerRef:'owner-1',packagingRef:'pack-1',state};
  const origin={balanceId:state==='full'?'supplier-full':'retailer-empty',container,onHand:20,reserved:2,quarantine:1};
  const target={balanceId:state==='full'?'retailer-full':'supplier-empty',container,onHand:3,reserved:0,quarantine:0};
  const leg={container,accepted:10,reserved:0,shipped:0,received:0,released:0};
  let current={leg,source:origin,destination:target};
  const step=(action,quantity,damagedQuantity=0)=>{current=planConsignedLeg({...current,action,quantity,damagedQuantity});return current};
  assert.equal(step('reserve',8).source.reserved,10);
  assert.equal(step('ship',6).balance.inTransit,6);
  assert.equal(step('receive',4,1).destination.quarantine,1);
  assert.equal(step('release',2).source.reserved,2);
  assert.equal(step('cancel-unallocated',2).balance.released,4);
  assert.throws(()=>planConsignedLeg({...current,action:'receive',quantity:3}),{message:'CONTAINER_OVERRECEIPT'});
  const done=step('receive',2);
  assert.deepEqual(done.balance,{unallocated:0,reserved:0,inTransit:0,received:6,released:4,complete:true});
  assert.equal(done.source.onHand,14);assert.equal(done.destination.onHand,9);
  assert.equal(done.source.onHand+done.destination.onHand,23);
  assert.equal(origin.onHand,20);assert.equal(target.onHand,3);assert.equal(leg.reserved,0);
  for(const field of ['brand','capacity','ownerRef','packagingRef','state']){
   const mismatched={...target,container:{...container,[field]:field==='state'?(state==='full'?'empty':'full'):'different'}};
   assert.throws(()=>planConsignedLeg({action:'reserve',quantity:1,leg,source:origin,destination:mismatched}),{message:'CONTAINER_MAPPING_REQUIRED'});
  }
  assert.throws(()=>planConsignedLeg({action:'reserve',quantity:1.5,leg,source:origin,destination:target}),{message:'INVALID_CONTAINER_COUNT'});
  assert.throws(()=>planConsignedLeg({action:'reserve',quantity:10,leg,source:{...origin,onHand:9},destination:target}),{message:'CONTAINER_STOCK_INSUFFICIENT'});
  assert.throws(()=>consignedLegBalance({...leg,shipped:2,received:3}),{message:'INVALID_CONTAINER_LEG'});
 }
});


test('C05 P3 ZIPPLE bridge candidate preserves native scope, package quantity, agreed XAF and bilateral consent',async()=>{
 const {planZipplePurchase}=await import('../../apps/server/bootik/distribution-workflow.mjs');
 const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
 const buyer={app:'ZIPPLE',organizationId:id(1),siteId:id(2),memberId:id(3),configured:true,business_access:true,space:'restaurant',bar_enabled:true,purchaseAccess:true};
 const seller={app:'BOOTIK',organizationId:id(4),siteId:id(5),activityId:id(6),profile:'boissons_brasseries',universe:'distributor',stockAccess:true};
 const relationship={id:id(7),buyerOrganizationId:id(1),buyerSiteId:id(2),sellerOrganizationId:id(4),sellerSiteId:id(5),sellerActivityId:id(6),active:true,buyerConsent:true,sellerConsent:true,family:'beverages'};
 const line={ingredientId:id(8),unit:'bouteille',qtyMilli:24000,totalXaf:12000};
 const order={id:id(9),requestId:id(10),buyerOrganizationId:id(1),buyerSiteId:id(2),lines:[line]};
 const map={ingredientId:id(8),relationshipId:id(7),active:true,bootikBalanceId:id(11),bootikItemId:id(12),buyerSiteId:id(2),sellerSiteId:id(5),sellerActivityId:id(6),family:'beverages',zippleUnit:'bouteille',bootikBaseUnit:'casier',zippleMilliPerBootikUnit:12000,priceFcfa:6000};
 const input={buyer,seller,relationship,order,mappings:[map]};
 const plan=planZipplePurchase(input);
 assert.equal(plan.state,'requires_supplier_approval');assert.equal(plan.lines[0].quantity,'2');
 assert.equal(plan.lines[0].total_fcfa,'12000');assert.equal(plan.lines[0].zipple_qty_milli,24000);
 assert.deepEqual(planZipplePurchase(input),plan);
 assert.deepEqual(planZipplePurchase({...input,buyer:{...buyer,space:'snack_bar',bar_enabled:false}}).lines,plan.lines);
 for(const delta of [{bar_enabled:false},{space:'bar'},{business_access:false},{purchaseAccess:false},{configured:false},{siteId:id(99)}])
  assert.throws(()=>planZipplePurchase({...input,buyer:{...buyer,...delta}}),{message:'BRIDGE_SCOPE_DENIED'});
 for(const delta of [{active:false},{buyerConsent:false},{sellerConsent:false},{sellerSiteId:id(99)}])
  assert.throws(()=>planZipplePurchase({...input,relationship:{...relationship,...delta}}),{message:'BRIDGE_SCOPE_DENIED'});
 assert.throws(()=>planZipplePurchase({...input,seller:{...seller,profile:'gaz_energie'}}),{message:'BRIDGE_SCOPE_DENIED'});
 assert.throws(()=>planZipplePurchase({...input,mappings:[map,map]}),{message:'BRIDGE_MAPPING_REQUIRED'});
 assert.throws(()=>planZipplePurchase({...input,mappings:[{...map,sellerSiteId:id(99)}]}),{message:'BRIDGE_MAPPING_REQUIRED'});
 assert.throws(()=>planZipplePurchase({...input,order:{...order,lines:[{...line,qtyMilli:25000}]}}),{message:'BRIDGE_FRACTIONAL_PACKAGE'});
 assert.throws(()=>planZipplePurchase({...input,order:{...order,lines:[{...line,totalXaf:11999}]}}),{message:'BRIDGE_PRICE_MISMATCH'});
 assert.throws(()=>planZipplePurchase({...input,order:{...order,lines:[line,line]}}),{message:'BRIDGE_ORDER_INVALID'});
});


test('F02 P1 Web stock import validates all segments, retains batch identity and verifies real-shaped receipts on retry',async()=>{
 const {prepareStockSegments,previewStockSegments,applyStockSegments}=await import('../../apps/web/bootik/src/stock-import-flow.mjs');
 const {previewCsv}=await import('../../apps/server/bootik/stock-import.mjs');
 const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
 const scope={organization_id:id(1),member_id:id(2),site_id:id(3),activity_id:id(4),scope_stamp:'a'.repeat(32)};
 const header='nom;sku;unite;prix_fcfa;quantite_initiale';
 const lines=Array.from({length:61},(_,i)=>'Article '+i+';REF-'+i+';unit;100;2');
 const csv=[header,...lines].join('\n');
 const plan=await prepareStockSegments(csv,scope);
 assert.equal(plan.segments.length,3);assert.equal(plan.record_count,61);
 const repeated=await prepareStockSegments(csv,scope);
 assert.deepEqual(repeated,plan);
 assert.notEqual((await prepareStockSegments(csv,{...scope,member_id:id(99)})).segments[0].batch_id,plan.segments[0].batch_id);
 assert.notEqual((await prepareStockSegments(csv,{...scope,scope_stamp:'b'.repeat(32)})).journal_key,plan.journal_key);
 const preview=async(action,p)=>{assert.equal(action,'stock-import-preview');return {rows:previewCsv('boutique',p.csv,(k,d)=>({...d,sku:d.sku.toUpperCase()}))}};
 const rows=await previewStockSegments(plan,preview);
 assert.equal(rows.length,61);assert.equal(rows[60].row,62);assert.ok(rows.every(x=>x.status==='create'));
 const duplicates=await prepareStockSegments([header,...lines.slice(0,30),'Duplicate;ref-0;unit;100;2'].join('\n'),scope);
 assert.equal((await previewStockSegments(duplicates,preview)).at(-1).reason,'DOUBLON_FICHIER');
 const receipts=new Map();let writes=0,fail=true;
 const server=async(action,p)=>{assert.equal(action,'stock-import-apply');const s=plan.segments.find(x=>x.batch_id===p.batch_id);assert.equal(p.csv,s.csv);if(receipts.has(p.batch_id))return receipts.get(p.batch_id);
  const report=Array.from({length:s.last_record-s.first_record+1},(_,i)=>({row:i+2,item_id:id(1000+s.first_record+i),balance_id:id(2000+s.first_record+i)}));const result={batch_id:p.batch_id,report};
  writes++;receipts.set(p.batch_id,result);if(fail&&s.first_record===31)throw Error('NETWORK_LOST_AFTER_COMMIT');return result};
 const progress=[];await assert.rejects(applyStockSegments(plan,server,n=>progress.push(n)),{message:'NETWORK_LOST_AFTER_COMMIT'});assert.deepEqual(progress,[30]);assert.equal(writes,2);
 fail=false;assert.equal(await applyStockSegments(repeated,server),61);assert.equal(writes,3);
 await assert.rejects(applyStockSegments(plan,async()=>({batch_id:plan.segments[0].batch_id,report:[]})),{message:'INVALID_RECEIPT'});
});


test('F02 P3 consignment catalog identity is importable for all compatible BOOTIK profiles',async()=>{
 const {previewCsv}=await import('../../apps/server/bootik/stock-import.mjs');
 const {profileStockFocus}=await import('../../apps/web/bootik/src/account-catalog.mjs');
 const {profiles}=await import('../../apps/web/bootik/src/domain.mjs');
 assert.equal(profiles.length,22);
 assert.deepEqual(new Set(profiles.map(([code])=>code)),new Set(Object.keys(profileColumns)));
 assert.ok(profiles.every(([code])=>profileStockFocus(code)));
 for(const profile of ['boutique','superette','alimentation','cave','supermarche','boissons_brasseries']){
  const rows=previewCsv(profile,'nom;sku;unite;prix_fcfa;marque;contenance;type_contenant;etat_contenant;proprietaire\nVide;VIDE-1;bouteille;0;TEST;65 cl;bouteille;vide;OWNER-1',(kind,p)=>p);
  assert.equal(rows[0].status,'create');assert.equal(rows[0].data.attributes.proprietaire,'OWNER-1');assert.equal(rows[0].data.attributes.etat_contenant,'vide');
 }
 for(const profile of ['depot_gaz','gaz_energie']){
  const rows=previewCsv(profile,'nom;sku;unite;prix_fcfa;marque;capacite;etat_bouteille;proprietaire\nVide;VIDE-1;bouteille;0;TEST;12 kg;vide;OWNER-1',(kind,p)=>p);
  assert.equal(rows[0].status,'create');assert.equal(rows[0].data.attributes.proprietaire,'OWNER-1');assert.equal(rows[0].data.attributes.etat_bouteille,'vide');
 }
});

test('consignment journal survives remount, blocks changed actions and isolates scopes',async()=>{
 const {consignmentJournal,validConsignmentReceipt,recoveredConsignmentReceipt}=await import('../../apps/web/bootik/src/consignment-recovery.mjs');
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const s={organization_id:id(1),member_id:id(2),scope_stamp:'scope-one'};
 const action={kind:'consign-request',link_id:id(3),balance_id:id(4),quantity:'4'};
 const first=await consignmentJournal(s,id(5),id(6),storage),requestId=await first.reserve(action);
 const second=await consignmentJournal(s,id(5),id(6),storage);
 assert.equal(await second.reserve(action),requestId);
 await assert.rejects(second.reserve({...action,quantity:'5'}),{message:'RETRY_PREVIOUS_FIRST'});
 assert.ok(!JSON.stringify([...map]).includes(action.link_id));
 for(const [scope,site,activity] of [[{...s,member_id:id(9)},id(5),id(6)],[{...s,scope_stamp:'changed'},id(5),id(6)],[s,id(9),id(6)],[s,id(5),id(9)]]){
  assert.equal((await consignmentJournal(scope,site,activity,storage)).read(),null);
 }
 assert.equal(recoveredConsignmentReceipt({request_id:requestId,confirmed:false},requestId),null);
 assert.equal(second.read().id,requestId);
 const receipt={id:requestId,state:'requested',quantity:4,shipped:0,received:0,damaged:0,in_transit:0,financial_effect:false};
 assert.equal(validConsignmentReceipt(receipt),true);
 assert.equal(validConsignmentReceipt({...receipt,financial_effect:true}),false);
 assert.equal(validConsignmentReceipt({...receipt,received:1}),false);
 assert.throws(()=>recoveredConsignmentReceipt({request_id:id(9),confirmed:true,receipt},requestId));
 assert.deepEqual(recoveredConsignmentReceipt({request_id:requestId,confirmed:true,receipt},requestId),receipt);
 second.clear(requestId);assert.equal(first.read(),null);
 const unavailable=await consignmentJournal(s,id(5),id(6),{...storage,setItem:()=>{throw Error('blocked')}});
 await assert.rejects(unavailable.reserve(action),{message:'blocked'});
});

test('F03 release readiness cannot promote stale, queued or incomplete qualification evidence',async()=>{
 const {evaluateReleaseReadiness}=await import('./release-readiness.mjs');
 const sha='a'.repeat(40);
 const run={id:1,run_attempt:1,head_sha:sha,head_branch:'work/bootik-n0-20261126',path:'.github/workflows/bootik-n0.yml',status:'completed',conclusion:'success'};
 const jobs=['contracts','web','android','android-device','jobly-inventory','f01-fixed-rpc'].map(name=>({name,status:'completed',conclusion:'success',run_id:1,head_sha:sha,run_attempt:1}));
 const artifacts=['bootik-debug-test-apks','bootik-web-qualification-build','bootik-instrumentation-report'].map(name=>({name,expired:false,size_in_bytes:10,workflow_run:{id:1,head_sha:sha}}));
 const hosted_controls=['all_tables_force_rls','consignment_table_and_function','identity_v2_activation','identity_v2_retired_identifiers','network_execute_scope','network_function_contract','network_invitation','network_settlements','network_table_client_isolation','network_trade','runtime_roles_no_elevated_privileges','schema_present','stock_import_opening_value'].map(control=>({control,passed:true}));
 const e={candidate_sha:sha,run,jobs,artifacts,hosted_controls};
 const review=evaluateReleaseReadiness(e);assert.equal(review.state,'ELIGIBLE_FOR_MANUAL_REVIEW');assert.equal(review.publication_authorized,false);
 for(const bad of [{...e,candidate_sha:'b'.repeat(40)},{...e,run:{...run,status:'queued',conclusion:null}},{...e,jobs:jobs.slice(0,3)},{...e,jobs:jobs.slice(0,4)},{...e,jobs:[{...jobs[0],run_id:2},...jobs.slice(1)]},{...e,jobs:[{...jobs[0],head_sha:'b'.repeat(40)},...jobs.slice(1)]},{...e,jobs:[{...jobs[0],run_attempt:2},...jobs.slice(1)]},{...e,artifacts:[{...artifacts[0],expired:true},...artifacts.slice(1)]},{...e,hosted_controls:[{...hosted_controls[0],passed:false},...hosted_controls.slice(1)]},{...e,hosted_controls:[hosted_controls[0],...hosted_controls.slice(0,12)]}]){
  const result=evaluateReleaseReadiness(bad);assert.equal(result.state,'NO_GO');assert.equal(result.publication_authorized,false);
 }
});

test('Web consignment lock rejects simultaneous tabs without deferring a duplicate',async()=>{
 const {withConsignmentLock}=await import('../../apps/web/bootik/src/consignment-recovery.mjs');
 const active=new Set(),lockManager={async request(key,options,task){
  assert.deepEqual(options,{mode:'exclusive',ifAvailable:true});
  if(active.has(key))return task(null);
  active.add(key);try{return await task({name:key})}finally{active.delete(key)}
 }};
 let finish;const hold=new Promise(resolve=>{finish=resolve});let calls=0;
 const a={key:'scope-A'},b={key:'scope-B'};
 const first=withConsignmentLock(a,async()=>{calls++;await hold;return 'confirmed'},lockManager);
 await assert.rejects(withConsignmentLock(a,async()=>{calls++},lockManager),{message:'CONSIGNMENT_OPERATION_IN_PROGRESS'});
 assert.equal(await withConsignmentLock(b,async()=> 'independent',lockManager),'independent');
 finish();assert.equal(await first,'confirmed');assert.equal(calls,1);
 await assert.rejects(withConsignmentLock(a,async()=>{throw Error('response lost')},lockManager),{message:'response lost'});
 assert.equal(await withConsignmentLock(a,async()=> 'recovery',lockManager),'recovery');
 await assert.rejects(withConsignmentLock(a,async()=>{calls++},null),{message:'CONSIGNMENT_LOCK_UNAVAILABLE'});assert.equal(calls,1);
});

test('incremental network reuses exactly the existing network source and scoped grants',async()=>{
 const {splitNetworkSource,buildNetworkIncremental,newTables,newFunctions}=await import('./network-incremental.mjs');
 const {readFileSync}=await import('node:fs');
 const sql=readFileSync(new URL('../../supabase/drafts/bootik_stock_events.sql',import.meta.url),'utf8');
 const grants=readFileSync(new URL('./stock-event-grants.sql',import.meta.url),'utf8');
 const split=splitNetworkSource(sql,grants),candidate=buildNetworkIncremental(sql,grants);
 for(const t of newTables){assert.ok(split.tail.includes('create table bootik.'+t+'('));assert.ok(!split.baseSql.includes('create table bootik.'+t+'('))}
 for(const f of newFunctions){assert.ok(split.tail.includes('create function bootik.'+f+'('));assert.ok(!split.baseSql.includes('create function bootik.'+f+'('))}
 assert.equal(split.networkGrants.split('\n').length,4);
 assert.ok(split.networkGrants.split('\n').every(l=>!split.baseGrants.includes(l)));
 assert.ok(candidate.includes('BOOTIK_NETWORK_LEGACY_ORDERS_REQUIRE_RECONCILIATION'));
 assert.ok(candidate.includes('BOOTIK_NETWORK_ALREADY_OR_PARTIALLY_INSTALLED'));
 assert.ok(!/^\s*(drop\s+(schema|table)|create\s+schema|grant\s+.*\s+on\s+all\s+tables)/im.test(candidate));
 assert.throws(()=>splitNetworkSource(sql.replace('create function bootik.bk_network_links(','create function bootik.bk_network_links_changed('),grants),{message:'NETWORK_SOURCE_DRIFT'});
 assert.throws(()=>splitNetworkSource(sql,grants.replace('grant execute on function bootik.bk_network_links','-- removed grant bootik.bk_network_links')),{message:'NETWORK_GRANT_DRIFT'});
});

test('F02 import journal and cross-tab lock fail closed before the first stock mutation',async()=>{
 const {readStockImportJournal,commitStockImport}=await import('../../apps/web/bootik/src/stock-import-flow.mjs');
 const plan={journal_key:'scope-a',lock_key:'same-file',segments:[{batch_id:'batch',csv:'synthetic',first_record:1,last_record:1}]};
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const active=new Set(),locks={async request(k,options,task){assert.deepEqual(options,{mode:'exclusive',ifAvailable:true});if(active.has(k))return task(null);active.add(k);try{return await task({name:k})}finally{active.delete(k)}}};
 const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
 let calls=0,release;const hold=new Promise(r=>release=r);
 const call=async()=>{calls++;await hold;return {batch_id:'batch',report:[{row:2,item_id:id(1),balance_id:id(2)}]}};
 assert.equal(readStockImportJournal(plan,storage),false);
 await assert.rejects(commitStockImport(plan,call,()=>{},{...storage,setItem(){throw Error('blocked')}},locks),{message:'blocked'});
 await assert.rejects(commitStockImport(plan,call,()=>{},{...storage,setItem(){}},locks),{message:'IMPORT_JOURNAL_UNAVAILABLE'});
 await assert.rejects(commitStockImport(plan,call,()=>{},storage,null),{message:'IMPORT_LOCK_UNAVAILABLE'});
 assert.equal(calls,0);
 const first=commitStockImport(plan,call,()=>{},storage,locks);
 await assert.rejects(commitStockImport({...plan,journal_key:'renewed-scope'},call,()=>{},storage,locks),{message:'IMPORT_IN_PROGRESS'});
 assert.equal(calls,1);assert.equal(readStockImportJournal(plan,storage),true);
 release();assert.equal(await first,1);
 assert.equal(await commitStockImport(plan,call,()=>{},storage,locks),1);assert.equal(calls,2);
 data.set(plan.journal_key,'corrupt');await assert.rejects(commitStockImport(plan,call,()=>{},storage,locks),{message:'INVALID_IMPORT_JOURNAL'});assert.equal(calls,2);
});
