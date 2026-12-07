import 'fake-indexeddb/auto';
import {test} from 'node:test';import assert from 'node:assert/strict';
import{enqueue,scoped,flush,verifyReceipt,discardConflict,loadCatalog,saveCatalog}from '../../web/bootik/src/outbox.ts';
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
