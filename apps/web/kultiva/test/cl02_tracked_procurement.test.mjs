import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {applyProcurement} from '../procurement.mjs';import {stockValue} from '../stock-value.mjs';import {distributionSources} from '../ledger.mjs';import {untrackedQuantity,applyInputLots,lotLocation} from '../input-lots.mjs';
test('physical cooperative receipt and distribution preserve FEFO and financial trace',()=>{
 let s={...initial(),farms:[{id:'f'}],inputs:[{id:'i',farmId:'f',name:'Maïs',sku:'M',unit:'g',quantity:0,version:1}],launchDossiers:[{id:'p',farmId:'f',domain:'purchase',status:'reviewed_local',decision:'approved_local',fields:{f0:'g',f1:'Maïs',f2:1000,f3:500,f4:'2026-12-01'}}],members:[{id:'m',farmId:'f',groupId:'g',status:'active'}]};
 const r={kind:'procurement.receive',id:'r',entityId:'r',farmId:'f',expectedVersion:0,payload:{purchaseId:'p',inputId:'i',inputVersion:1,date:'2026-12-02',supplier:'S',reference:'R',quantityG:400,amountXaf:180,debit:'STOCK',credit:'PAYABLE',lotCode:'L1',expiry:'2026-12-05'}};
 assert.equal(applyProcurement(s,{...r,payload:{...r.payload,expiry:'2026-12-01'}}).ok,false);assert.equal(s.inputs[0].quantity,0);
 const add=c=>{const x=applyProcurement(s,c);assert.equal(x.ok,true,x.reason);s=x.state};add(r);
 assert.equal(s.inputLots[0].remaining,400);assert.equal(untrackedQuantity(s,s.inputs[0]),0);assert.equal(s.procurementReceipts[0].lotId,'r');
 const a={kind:'procurement.allocate',id:'a',entityId:'a',farmId:'f',expectedVersion:0,payload:{receiptId:'r',memberId:'m',inputVersion:2,quantityG:200,date:'2026-12-03',reference:'A'}};
 assert.equal(applyProcurement(s,{...a,payload:{...a.payload,date:'2026-12-06'}}).ok,false);
 add(a);assert.equal(s.inputLots[0].remaining,200);assert.equal(s.inputs[0].quantity,200);assert.equal(distributionSources(s,'f')[0].amountXaf,90);assert.equal(s.outbox.length,2);
 const move={kind:'inputlot.relocate',id:'move',entityId:'r',farmId:'f',expectedVersion:3,payload:{inputId:'i',date:'2026-12-04',reference:'MOVE',quantity:200,origin:null,destination:'Magasin A',confirm:true}};
 const before={lots:JSON.stringify(s.inputLots),ledger:JSON.stringify(s.ledgerEntries),moves:JSON.stringify(s.movements),value:stockValue(s,'f').remainingXaf};
 for(const patch of [{quantity:199},{origin:'Autre'},{confirm:false},{date:'2026-12-01'}])assert.equal(applyInputLots(s,{...move,payload:{...move.payload,...patch}}).ok,false);
 assert.equal(applyInputLots(s,{...move,farmId:'g'}).ok,false);const result=applyInputLots(s,move);assert.equal(result.ok,true,result.reason);s=result.state;
 assert.equal(lotLocation(s,s.inputLots[0]),'Magasin A');assert.equal(s.inputs[0].quantity,200);assert.equal(JSON.stringify(s.inputLots),before.lots);assert.equal(JSON.stringify(s.ledgerEntries),before.ledger);assert.equal(JSON.stringify(s.movements),before.moves);
 assert.equal(stockValue(s,'f').remainingXaf,before.value);assert.deepEqual(stockValue(s,'f').byLocation,[{location:'Magasin A',remainingXaf:'90',lotCount:1}]);assert.equal(applyInputLots(s,move).duplicate,true);
 assert.equal(applyInputLots(s,{...move,id:'stale'}).ok,false);
 const second={...move,id:'move2',expectedVersion:4,payload:{...move.payload,date:'2026-12-05',reference:'MOVE2',origin:'Magasin A',destination:'Magasin B'}};s=applyInputLots(s,second).state;assert.equal(lotLocation(s,s.inputLots[0]),'Magasin B');assert.equal(stockValue(s,'f').remainingXaf,'90');
});
