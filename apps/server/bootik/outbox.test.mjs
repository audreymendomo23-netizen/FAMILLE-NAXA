import 'fake-indexeddb/auto';
import {test} from 'node:test';import assert from 'node:assert/strict';
import{enqueue,enqueueBusiness,pendingBusiness,scoped,flush,verifyReceipt,discardConflict,loadCatalog,saveCatalog}from '../../web/bootik/src/outbox.ts';
test('persistent scoped catalog and sale queue',async()=>{
 const e={eventId:'event-one',orgId:'org',memberId:'member',siteId:'site',sequence:1,aggregateType:'sale',payload:'{}',state:'queued'};
 await enqueue(e);await enqueue(e);assert.equal((await scoped('org','member','site')).length,1);
 assert.equal((await scoped('other','member','site')).length,0);assert.equal((await scoped('org','other','site')).length,0);
 const receipt={app_id:'BOOTIK',event_id:e.eventId,organization_id:e.orgId,member_id:e.memberId,site_id:e.siteId,action:'sync-sale',state:'conflict'};
 assert.throws(()=>verifyReceipt(e,{...receipt,member_id:'other'}));assert.throws(()=>verifyReceipt(e,{...receipt,app_id:'ZIPPLE'}));
 assert.equal(await flush({orgId:'org',memberId:'member',siteId:'site'},async()=>receipt,()=>true),1);
 assert.equal((await scoped('org','member','site'))[0].state,'conflict');
 assert.equal(await flush({orgId:'org',memberId:'member',siteId:'site'},async()=>{throw Error('must not send')},()=>true),0);
 await discardConflict(e);assert.equal((await scoped('org','member','site'))[0].state,'discarded');
 await saveCatalog('org','member','site',[{balance_id:'b'}]);assert.deepEqual((await loadCatalog('org','member','site')).items,[{balance_id:'b'}]);assert.deepEqual((await loadCatalog('org','other','site')).items,[]);
});

test('offline restart and retry preserve event identity until a typed server receipt',async()=>{
 const scope={orgId:'retry-org',memberId:'retry-member',siteId:'retry-site'};
 const e={...scope,eventId:'retry-event',sequence:2,aggregateType:'stock',payload:'{"idempotency_key":"retry-event"}',state:'queued'};
 await enqueue(e);
 await assert.rejects(flush(scope,async()=>{throw Error('NETWORK_LOST')},()=>true));
 assert.equal((await scoped(scope.orgId,scope.memberId,scope.siteId))[0].state,'queued');
 const receipt={app_id:'BOOTIK',organization_id:scope.orgId,member_id:scope.memberId,site_id:scope.siteId,event_id:e.eventId,action:'sync-stock',state:'acknowledged',result:{stock_event_id:'confirmed-stock'}};
 assert.throws(()=>verifyReceipt(e,{...receipt,action:'sync-sale'}));assert.throws(()=>verifyReceipt(e,{...receipt,result:{}}));
 await flush(scope,async actual=>{assert.equal(actual.eventId,e.eventId);return receipt},()=>true);
 assert.equal((await scoped(scope.orgId,scope.memberId,scope.siteId))[0].state,'acknowledged');
 assert.equal(await flush(scope,async()=>assert.fail('must not duplicate'),()=>true),0);
});

import {businessDraftPolicy,businessReceipt} from '../../web/bootik/src/offline-business.mjs';

test('business draft survives network failure, deduplicates and requires the exact real receipt',async()=>{
 const scope={orgId:'business-org',memberId:'business-member',siteId:'business-site'};
 const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',stamp='a'.repeat(32);
 const make=(eventId)=>({...scope,eventId,sequence:1,aggregateType:'business',payload:JSON.stringify({action:'cash-action',payload:{kind:'checkout',request_id:eventId,lines:[{item_id:'x',quantity:1}],tender_fcfa:1000},scopeStamp:stamp}),state:'queued'});
 const e=make(id);await enqueueBusiness(e);await enqueueBusiness(make(other));assert.equal((await scoped(scope.orgId,scope.memberId,scope.siteId)).length,1);assert.equal(await pendingBusiness(make(other)),true);
 assert.equal(businessDraftPolicy('cash-action',{kind:'checkout',request_id:id,payments:[{method:'mtn_money'}]}),null);assert.equal(businessDraftPolicy('cash-action',{kind:'close',request_id:id}),null);assert.equal(businessDraftPolicy('payment-debit',{request_id:id}),null);
 await assert.rejects(flush(scope,async()=>{throw Error('NETWORK_LOST')},()=>true));assert.equal((await scoped(scope.orgId,scope.memberId,scope.siteId))[0].state,'queued');
 const real={app_id:'BOOTIK',organization_id:scope.orgId,member_id:scope.memberId,site_id:scope.siteId,action:'cash-action',state:'acknowledged',result:{checkout_id:id}};
 assert.throws(()=>businessReceipt(e,{...real,result:{checkout_id:other}}));assert.throws(()=>businessReceipt(e,{...real,result:{checkout_id:id,approval_state:'pending'}}));assert.throws(()=>businessReceipt(e,{...real,site_id:'other'}));
 await flush(scope,async actual=>businessReceipt(actual,real),()=>true);assert.equal((await scoped(scope.orgId,scope.memberId,scope.siteId))[0].state,'acknowledged');assert.equal(await pendingBusiness(e),false);
});


test('C06 P1 concurrent flush drains events queued after the first snapshot without double sends',async()=>{
 const scope={orgId:'convergence-org',memberId:'convergence-member',siteId:'convergence-site'};
 const make=(eventId,sequence)=>({...scope,eventId,sequence,aggregateType:'sale',payload:'{}',state:'queued'});
 const first=make('convergence-first',1),second=make('convergence-second',2);
 const receipt=e=>({app_id:'BOOTIK',organization_id:e.orgId,member_id:e.memberId,site_id:e.siteId,event_id:e.eventId,action:'sync-sale',state:'acknowledged',result:{sale_id:e.eventId}});
 let enter,release;const entered=new Promise(r=>{enter=r}),gate=new Promise(r=>{release=r});const sent=[];
 await enqueue(first);
 const a=flush(scope,async e=>{sent.push(e.eventId);enter();await gate;return receipt(e)},()=>true);
 await entered;await enqueue(second);
 const b=flush(scope,async e=>{sent.push(e.eventId);return receipt(e)},()=>true);
 release();
 assert.deepEqual(await Promise.all([a,b]),[1,1]);
 assert.deepEqual(sent,[first.eventId,second.eventId]);
 assert.ok((await scoped(scope.orgId,scope.memberId,scope.siteId)).every(e=>e.state==='acknowledged'));
 const third=make('convergence-third',3);await enqueue(third);
 let started,finish;const pending=new Promise(r=>{started=r}),hold=new Promise(r=>{finish=r});let authorized=true;
 const failing=flush(scope,async()=>{started();await hold;throw Error('NETWORK_LOST')},()=>true);
 await pending;
 const revoked=flush(scope,async()=>assert.fail('revoked caller must not send'),()=>authorized);
 authorized=false;finish();
 await assert.rejects(failing,{message:'NETWORK_LOST'});assert.equal(await revoked,0);
 assert.equal((await scoped(scope.orgId,scope.memberId,scope.siteId)).find(e=>e.eventId===third.eventId).state,'queued');
 assert.equal(await flush(scope,async e=>receipt(e),()=>true),1);
});
