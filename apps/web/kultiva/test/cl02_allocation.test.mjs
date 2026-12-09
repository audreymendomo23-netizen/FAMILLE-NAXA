import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {applyProcurement} from '../procurement.mjs';
test('distribution scoped to receipt, active member, available stock and CAS',()=>{
 const s={...initial(),farms:[{id:'f'}],inputs:[{id:'i',farmId:'f',unit:'g',quantity:700,version:2}],launchDossiers:[{id:'p',farmId:'f',domain:'purchase',fields:{f0:'g'}}],members:[{id:'m',farmId:'f',groupId:'g',status:'active'},{id:'other',farmId:'f',groupId:'h',status:'active'}],procurementReceipts:[{id:'r',purchaseId:'p',farmId:'f',inputId:'i',date:'2026-12-01',quantityG:1000}]};
 const c={kind:'procurement.allocate',id:'a',entityId:'a',farmId:'f',expectedVersion:0,payload:{receiptId:'r',memberId:'m',inputVersion:2,quantityG:600,date:'2026-12-02',reference:'A'}};
 assert.equal(applyProcurement(s,{...c,payload:{...c.payload,memberId:'other'}}).ok,false);assert.equal(applyProcurement(s,{...c,payload:{...c.payload,quantityG:701}}).ok,false);
 const r=applyProcurement(s,c);assert.equal(r.ok,true,r.reason);assert.equal(r.state.inputs[0].quantity,100);assert.equal(r.state.movements[0].type,'distribution');assert.equal(applyProcurement(r.state,c).duplicate,true);
 assert.equal(applyProcurement(r.state,{...c,id:'b',entityId:'b',payload:{...c.payload,inputVersion:3,quantityG:101,reference:'B'}}).ok,false);
 assert.equal(s.inputs[0].quantity,700);
});
