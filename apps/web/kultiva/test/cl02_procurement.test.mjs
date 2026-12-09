import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {applyProcurement} from '../procurement.mjs';
test('approved purchase receipt updates stock and ledger atomically, never confirms payment',()=>{
 const s={...initial(),farms:[{id:'f'},{id:'g'}],inputs:[{id:'i',farmId:'f',name:'Maïs',sku:'M',unit:'g',category:'seed',quantity:0,version:1}],launchDossiers:[{id:'p',farmId:'f',domain:'purchase',status:'reviewed_local',decision:'approved_local',fields:{f0:'coop',f1:'Maïs',f2:1000,f3:500,f4:'2026-12-01'}}]};
 const c={id:'r',entityId:'e',kind:'procurement.receive',farmId:'f',expectedVersion:0,payload:{purchaseId:'p',inputId:'i',inputVersion:1,date:'2026-12-02',supplier:'S',reference:'R',amountXaf:450,debit:'STOCK',credit:'PAYABLE'}};
 assert.equal(applyProcurement(s,{...c,farmId:'g'}).ok,false);assert.equal(applyProcurement(s,{...c,payload:{...c.payload,amountXaf:501}}).ok,false);
 assert.equal(applyProcurement(s,{...c,payload:{...c.payload,credit:'STOCK'}}).ok,false);assert.equal(s.inputs[0].quantity,0);
 assert.equal(applyProcurement({...s,ledgerClosures:[{farmId:'f',date:'2026-12-02',reference:'C'}]},c).ok,false);
 const r=applyProcurement(s,c);assert.equal(r.ok,true,r.reason);assert.equal(r.state.inputs[0].quantity,1000);assert.equal(r.state.ledgerEntries[0].amountXaf,450);assert.equal(r.state.outbox.length,1);assert.equal(r.state.procurementReceipts[0].paymentState,'unverified');
 assert.equal(applyProcurement(r.state,c).duplicate,true);assert.equal(applyProcurement(r.state,{...c,id:'new',entityId:'new',payload:{...c.payload,inputVersion:2,reference:'NEW'}}).ok,false);
});
