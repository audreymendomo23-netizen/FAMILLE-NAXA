import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {applyProcurement} from '../procurement.mjs';import {distributionSources} from '../ledger.mjs';import {untrackedQuantity} from '../input-lots.mjs';
test('physical cooperative receipt and distribution preserve FEFO and financial trace',()=>{
 let s={...initial(),farms:[{id:'f'}],inputs:[{id:'i',farmId:'f',name:'Maïs',sku:'M',unit:'g',quantity:0,version:1}],launchDossiers:[{id:'p',farmId:'f',domain:'purchase',status:'reviewed_local',decision:'approved_local',fields:{f0:'g',f1:'Maïs',f2:1000,f3:500,f4:'2026-12-01'}}],members:[{id:'m',farmId:'f',groupId:'g',status:'active'}]};
 const r={kind:'procurement.receive',id:'r',entityId:'r',farmId:'f',expectedVersion:0,payload:{purchaseId:'p',inputId:'i',inputVersion:1,date:'2026-12-02',supplier:'S',reference:'R',quantityG:400,amountXaf:180,debit:'STOCK',credit:'PAYABLE',lotCode:'L1',expiry:'2026-12-05'}};
 assert.equal(applyProcurement(s,{...r,payload:{...r.payload,expiry:'2026-12-01'}}).ok,false);assert.equal(s.inputs[0].quantity,0);
 const add=c=>{const x=applyProcurement(s,c);assert.equal(x.ok,true,x.reason);s=x.state};add(r);
 assert.equal(s.inputLots[0].remaining,400);assert.equal(untrackedQuantity(s,s.inputs[0]),0);assert.equal(s.procurementReceipts[0].lotId,'r');
 const a={kind:'procurement.allocate',id:'a',entityId:'a',farmId:'f',expectedVersion:0,payload:{receiptId:'r',memberId:'m',inputVersion:2,quantityG:200,date:'2026-12-03',reference:'A'}};
 assert.equal(applyProcurement(s,{...a,payload:{...a.payload,date:'2026-12-06'}}).ok,false);
 add(a);assert.equal(s.inputLots[0].remaining,200);assert.equal(s.inputs[0].quantity,200);assert.equal(distributionSources(s,'f')[0].amountXaf,90);assert.equal(s.outbox.length,2);
});
