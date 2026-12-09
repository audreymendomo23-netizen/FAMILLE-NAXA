import test from 'node:test';import assert from 'node:assert/strict';import {createBusinessBridge} from '../src/business-bridge.mjs';
const u=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0'),s={appCode:'kiosko',orgId:u(1),appId:u(2),siteId:u(3),userId:u(4)};
const base={org_id:s.orgId,app_id:s.appId,site_id:s.siteId,actor:s.userId};
test('records reject foreign site and over-limit',async()=>{const r={...base,section:'products',rows:[],truncated:false};assert.deepEqual((await createBusinessBridge(s,async()=>r).records('products')).rows,[]);await assert.rejects(createBusinessBridge(s,async()=>({...r,site_id:u(9)})).records('products'));await assert.rejects(createBusinessBridge(s,async()=>r).records('products',101))});
test('receipt exact and stable retry',async()=>{const receipt={...base,product_id:u(5),sku:'ABC',name:'Article',price:2000};let calls=[];const b=createBusinessBridge(s,async(op,args)=>{calls.push([op,args]);return receipt});const req=b.prepare('create_product',{p_sku:'abc',p_name:'Article',p_price:2000},u(5));assert.equal((await b.submit(req)).price,2000);await b.submit(req);assert.deepEqual(calls[0],calls[1]);await assert.rejects(createBusinessBridge(s,async()=>({...receipt,actor:u(9)})).submit(req));assert.throws(()=>b.prepare('create_product',{p_org:u(9)},u(5)))});
test('sale cannot accept altered price, version or payment status',async()=>{const fields={p_product:u(6),p_kind:'sale',p_supplier:null,p_qty:2,p_unit:2000,p_version:1};const receipt={...base,event_id:u(5),product_id:u(6),kind:'sale',supplier_id:null,quantity:2,unit_amount:2000,expected_version:1,result_version:2,status:'recorded_unverified'};const b=createBusinessBridge(s,async()=>receipt),req=b.prepare('post_stock',fields,u(5));assert.equal((await b.submit(req)).result_version,2);for(const patch of [{unit_amount:100},{result_version:3},{status:'confirmed'}])await assert.rejects(createBusinessBridge(s,async()=>({...receipt,...patch})).submit(req))});

test('draft evidence receipt must preserve draft, normalized reference and no treasury mutation',async()=>{
 const receipt={...base,event_id:u(5),draft_id:u(6),reference:'REF-SERVICE-001',status:'evidence_pending_review',provider_verified:false,treasury_changed:false};
 const b=createBusinessBridge(s,async()=>receipt),req=b.prepare('attach_service_draft_evidence',{p_draft:u(6),p_reference:' ref-service-001 '},u(5));
 assert.deepEqual(await b.submit(req),receipt);
 for(const patch of [{draft_id:u(7)},{reference:'REF-SERVICE-002'},{provider_verified:true},{treasury_changed:true},{status:'recorded_internal'},{site_id:u(9)}])await assert.rejects(createBusinessBridge(s,async()=>({...receipt,...patch})).submit(req),/RECEIPT_MISMATCH/);
});
test('service summary rejects cross-site, imprecise values and unverified profit claims',async()=>{
 const receipt={...base,estimated_xaf:'9007199254740993',declared_actual_xaf:'9',missing_actual_count:1,pending_review_count:2,profit_xaf:null,provider_settlement_verified:false};
 assert.deepEqual(await createBusinessBridge(s,async(op,args)=>{assert.equal(op,'service_financial_summary');assert.deepEqual(args,{p_org:s.orgId,p_app:s.appId,p_site:s.siteId});return receipt}).serviceFinancialSummary(),receipt);
 for(const patch of [{site_id:u(9)},{estimated_xaf:9007199254740992},{estimated_xaf:'-1'},{missing_actual_count:-1},{profit_xaf:'0'},{provider_settlement_verified:true}])await assert.rejects(createBusinessBridge(s,async()=>({...receipt,...patch})).serviceFinancialSummary(),/INVALID_SUMMARY/);
});
test('revocation receipts must be scoped and not confer transport, financial or audio rights',async()=>{
 const b=createBusinessBridge(s,async()=>({...base,event_id:u(5),link_id:u(6),status:'revoked'}));
 const req=b.prepare('revoke_staff_link',{p_link:u(6)},u(5));assert.equal((await b.submit(req)).status,'revoked');
 await assert.rejects(createBusinessBridge(s,async()=>({...base,event_id:u(5),link_id:u(7),status:'revoked'})).submit(req));
 const receipt={...base,event_id:u(5),revoked_at:'2026-12-09T12:00:00Z',scope:'support_only',finance_access:false,audio_enabled:false,transport_available:false};
 const remote=createBusinessBridge(s,async()=>receipt),r=remote.prepare('revoke_remote_consent',{},u(5));assert.deepEqual(await remote.submit(r),receipt);
 for(const patch of [{revoked_at:null},{finance_access:true},{audio_enabled:true},{transport_available:true},{actor:u(9)}])await assert.rejects(createBusinessBridge(s,async()=>({...receipt,...patch})).submit(r));
});
