import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {distributionSources,applyLedger} from '../ledger.mjs';
test('allocation valuation conserves integer cost and cannot double post',()=>{
 let s={...initial(),farms:[{id:'f'}],procurementReceipts:[{id:'r',farmId:'f',quantityG:3,amountXaf:100}],procurementAllocations:['a','b','c'].map(id=>({id,farmId:'f',receiptId:'r',date:'2026-12-02',reference:id,quantityG:1}))};
 assert.deepEqual(distributionSources(s,'f').map(x=>x.amountXaf),[33,33,34]);assert.deepEqual(distributionSources(s,'g'),[]);
 const cmd={kind:'ledger.distribution',id:'e',entityId:'e',farmId:'f',expectedVersion:0,payload:{allocationId:'a',date:'2026-12-02',reference:'E',debit:'DISTRIBUTION',credit:'STOCK',amountXaf:999}};
 assert.equal(applyLedger(s,{...cmd,payload:{...cmd.payload,date:'2026-12-01'}}).ok,false);
 const r=applyLedger(s,cmd);assert.equal(r.ok,true,r.reason);assert.equal(r.state.ledgerEntries[0].amountXaf,33);assert.equal(applyLedger(r.state,{...cmd,id:'e2',entityId:'e2',payload:{...cmd.payload,reference:'E2'}}).ok,false);
 assert.equal(applyLedger({...s,ledgerClosures:[{farmId:'f',date:'2026-12-02',reference:'C'}]},cmd).ok,false);
});
