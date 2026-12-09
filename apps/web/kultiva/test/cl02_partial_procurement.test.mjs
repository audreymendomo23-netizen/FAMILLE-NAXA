import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {applyProcurement,procurementProgress,procurementSources} from '../procurement.mjs';import {distributionSources} from '../ledger.mjs';
test('partial receipts enforce cumulative quantity and budget, allocate and value per receipt',()=>{
 const purchase={id:'p',farmId:'f',domain:'purchase',status:'reviewed_local',decision:'approved_local',fields:{f0:'coop',f1:'Maïs',f2:1000,f3:500,f4:'2026-12-01'}};
 let s={...initial(),farms:[{id:'f'},{id:'g'}],inputs:[{id:'i',farmId:'f',name:'Maïs',sku:'M',unit:'g',quantity:0,version:1},{id:'i2',farmId:'f',name:'Maïs',sku:'M2',unit:'g',quantity:0,version:1}],launchDossiers:[purchase],members:[{id:'m',farmId:'f',groupId:'coop',status:'active'}]};
 const receive=(id,quantityG,amountXaf,inputVersion,date='2026-12-02')=>({kind:'procurement.receive',id,entityId:id,farmId:'f',expectedVersion:0,payload:{purchaseId:'p',inputId:'i',inputVersion,date,supplier:'S',reference:id,quantityG,amountXaf,debit:'STOCK',credit:'PAYABLE'}});
 const add=c=>{const r=applyProcurement(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 assert.equal(applyProcurement(s,receive('bad',400,500,1)).ok,false);
 add(receive('r1',400,180,1));assert.equal(procurementProgress(s,purchase).remainingG,600);assert.equal(procurementProgress(s,purchase).remainingXaf,320);
 assert.equal(applyProcurement(s,receive('bad',601,300,2)).ok,false);assert.equal(applyProcurement(s,receive('bad',600,321,2)).ok,false);
 const wrong=receive('bad',600,300,1);wrong.payload.inputId='i2';assert.equal(applyProcurement(s,wrong).ok,false);
 add({kind:'procurement.allocate',id:'a1',entityId:'a1',farmId:'f',expectedVersion:0,payload:{receiptId:'r1',memberId:'m',inputVersion:2,quantityG:200,date:'2026-12-02',reference:'A1'}});
 assert.equal(distributionSources(s,'f')[0].amountXaf,90);
 add(receive('r2',600,300,3,'2026-12-03'));assert.equal(s.inputs[0].quantity,800);assert.equal(procurementProgress(s,purchase).remainingG,0);assert.equal(procurementSources(s,'f').length,0);assert.equal(s.ledgerEntries.reduce((n,x)=>n+x.amountXaf,0),480);
 assert.equal(applyProcurement(s,receive('r2',600,300,3,'2026-12-03')).duplicate,true);
});
