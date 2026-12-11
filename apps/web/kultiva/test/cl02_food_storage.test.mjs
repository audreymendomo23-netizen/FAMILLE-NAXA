import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {lotAvailability} from '../market.mjs';import {foodStorageStatus,foodWarehouseUsed,foodLossLedgerStatus} from '../supply.mjs';
test('LOG-03 FACT-02 storage reserves harvest, prevents double allocation and records count without adjustment',()=>{
 let s=initial();const cmd=(kind,id,entityId,payload,expectedVersion=0,farmId='f')=>({kind,id,entityId,payload,expectedVersion,farmId});const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};const deny=c=>assert.equal(reduceLocal(s,c).ok,false);
 add(cmd('farm.create','f','f',{name:'F',structure:'individual'}));add(cmd('farm.create','g','g',{name:'G',structure:'individual'},0,'g'));add(cmd('plot.create','p','p',{name:'P',areaM2:10}));add(cmd('cycle.create','c','c',{plotId:'p',crop:'Maïs',start:'2026-12-01'}));add(cmd('event.record','h','h',{cycleId:'c',type:'harvest',date:'2026-12-02',note:'H',quantity:1000,unit:'g'}));
 const store=(id,sourceKind,sourceId,quantityG)=>cmd('batch.storageIn',id,id,{sourceKind,sourceId,quantityG,location:'A',date:'2026-12-03',reference:id,confirm:true});
 add(store('s','harvest','h',600));assert.equal(lotAvailability(s,'f','h').availableG,400);deny(store('over','harvest','h',401));deny({...store('other','harvest','h',1),farmId:'g'});
 deny(cmd('offer.create','o','o',{lotId:'h',title:'H',quantityG:500,priceXafPerKg:1000}));
 const b=cmd('batch.create','b','b',{lotId:'h',product:'Farine',date:'2026-12-03',inputG:500,outputG:300,reference:'B'});deny(b);add({...b,payload:{...b.payload,inputG:400}});
 add(store('t','batch','b',300));deny(store('dup','batch','b',1));assert.equal(foodStorageStatus(s,s.foodStorage[1]).blocked,true);
 const event=(kind,id,target,quantityG,version)=>cmd('batch.storage'+kind,id,target,{quantityG,date:'2026-12-04',reference:id,confirm:true},version);
 deny(event('Out','out','t',1,1));add(event('Count','count','t',280,1));assert.equal(s.foodStorage[1].remainingG,300);assert.equal(s.foodStorage[1].history[0].differenceG,-20);
 add(cmd('batch.review','release','b',{decision:'released_declared',reference:'R'},1));add(event('Out','out','t',100,2));assert.equal(s.foodStorage[1].remainingG,200);
 add(event('Out','free','s',100,1));assert.equal(lotAvailability(s,'f','h').availableG,100);assert.equal(verifyLocalSnapshot(s),true);
 const wh=cmd('batch.warehouseCreate','w','w',{name:'A',capacityG:700,date:'2026-12-04',reference:'W',confirm:true});add(wh);assert.equal(foodWarehouseUsed(s,'f','A'),700n);
 deny(cmd('batch.warehouseResize','small','w',{capacityG:699,date:'2026-12-04',reference:'SMALL',confirm:true},1));
 deny({...store('full','harvest','h',1),payload:{...store('full','harvest','h',1).payload,date:'2026-12-04'}});
 add(event('Count','count2','s',480,2));const loss=cmd('batch.storageApproveLoss','loss','s',{countReference:'count2',reason:'Écart déclaré',date:'2026-12-04',reference:'LOSS',confirm:true},3);add(loss);assert.equal(s.foodStorage[0].remainingG,480);assert.equal(s.foodStorage[0].lossG,20);assert.equal(lotAvailability(s,'f','h').availableG,100);deny({...loss,id:'again',expectedVersion:4});
 add(cmd('ledger.post','entry','entry',{date:'2026-12-04',reference:'ENTRY',debit:'LOSS',credit:'STOCK',amountXaf:50}));const link=cmd('batch.storageLinkLoss','link','s',{lossReference:'LOSS',ledgerId:'entry',date:'2026-12-04',reference:'LINK',confirm:true},4);add(link);assert.equal(s.ledgerEntries.length,1);assert.equal(foodLossLedgerStatus(s,s.foodStorage[0],s.foodStorage[0].history.find(h=>h.type==='loss')),'linked_declared');deny({...link,id:'twice',expectedVersion:5,payload:{...link.payload,reference:'TWICE'}});
 add(cmd('ledger.reverse','rev','rev',{date:'2026-12-05',reference:'REV',originalId:'entry'}));assert.equal(foodLossLedgerStatus(s,s.foodStorage[0],s.foodStorage[0].history.find(h=>h.type==='loss')),'reversed_or_missing');assert.equal(verifyLocalSnapshot(s),true);
});

test('LOG-03 G1 food storage temperature is scoped, versioned, evidence-linked and does not change stock or release held goods',()=>{
 let s=initial();const cmd=(kind,id,entityId,payload,expectedVersion=0,farmId='f')=>({kind,id,entityId,payload,expectedVersion,farmId});const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};const deny=c=>{const before=JSON.stringify(s);assert.equal(reduceLocal(s,c).ok,false);assert.equal(JSON.stringify(s),before)};
 add(cmd('farm.create','f','f',{name:'F',structure:'individual'}));add(cmd('farm.create','g','g',{name:'G',structure:'individual'},0,'g'));add(cmd('plot.create','p','p',{name:'P',areaM2:10}));add(cmd('cycle.create','c','c',{plotId:'p',crop:'Maïs',start:'2026-12-01'}));add(cmd('event.record','h','h',{cycleId:'c',type:'harvest',date:'2026-12-02',note:'H',quantity:1000,unit:'g'}));
 add(cmd('batch.create','b','b',{lotId:'h',product:'Farine',date:'2026-12-03',inputG:400,outputG:300,reference:'B'}));
 add(cmd('batch.storageIn','s','s',{sourceKind:'batch',sourceId:'b',quantityG:300,location:'A',date:'2026-12-03',reference:'S',confirm:true}));
 const temp=cmd('batch.storageTemperature','temp','s',{date:'2026-12-04',reference:'T',temperatureDeciC:-1000,observer:'O',evidenceReference:'R',confirm:true},1);
 for(const payload of [{temperatureDeciC:-1001},{temperatureDeciC:1001},{temperatureDeciC:1.5},{temperatureDeciC:null},{observer:''},{evidenceReference:''},{confirm:false},{date:'2026-12-02'}])deny({...temp,payload:{...temp.payload,...payload}});
 deny({...temp,farmId:'g'});deny({...temp,expectedVersion:0});
 add(temp);const x=s.foodStorage[0];assert.equal(x.history[0].temperatureDeciC,-1000);assert.equal(x.history[0].compliance,'not_assessed');assert.equal(x.remainingG,300);assert.equal(foodStorageStatus(s,x).blocked,true);assert.equal(reduceLocal(s,temp).duplicate,true);
 deny({...temp,id:'new',expectedVersion:2});add({...temp,id:'next',expectedVersion:2,payload:{...temp.payload,reference:'T2',temperatureDeciC:1000}});assert.equal(s.foodStorage[0].history.length,2);assert.equal(verifyLocalSnapshot(s),true);
});

test('LOG-03 FACT-02 TRACE-03 conservation incident propagates to canonical lot, requires fresh evidence and distinct human aliases',()=>{
 let s=initial();const c=(kind,id,entityId,payload,expectedVersion=0,farmId='f')=>({kind,id,entityId,payload,expectedVersion,farmId});const add=x=>{const r=reduceLocal(s,x);assert.equal(r.ok,true,x.kind+': '+r.reason);s=r.state};const deny=x=>{const before=JSON.stringify(s);assert.equal(reduceLocal(s,x).ok,false);assert.equal(JSON.stringify(s),before)};
 add(c('farm.create','f','f',{name:'F',structure:'individual'}));add(c('farm.create','g','g',{name:'G',structure:'individual'},0,'g'));add(c('plot.create','p','p',{name:'P',areaM2:10}));add(c('cycle.create','c','c',{plotId:'p',crop:'Maïs',start:'2026-12-01'}));add(c('event.record','h','h',{cycleId:'c',type:'harvest',date:'2026-12-02',note:'H',quantity:1000,unit:'g'}));
 add(c('batch.create','b','b',{lotId:'h',product:'Farine',date:'2026-12-03',inputG:400,outputG:300,reference:'B'}));add(c('batch.review','r','b',{decision:'released_declared',reference:'R'},1));
 for(const [id,kind,source,q] of [['s','batch','b',300],['hstore','harvest','h',200]])add(c('batch.storageIn',id,id,{sourceKind:kind,sourceId:source,quantityG:q,location:'A',date:'2026-12-03',reference:id,confirm:true}));
 const event=(kind,id,v,p)=>c('batch.storage'+kind,id,'s',{date:'2026-12-04',reference:id,confirm:true,...p},v);
 const temperature=(id,v)=>event('Temperature',id,v,{temperatureDeciC:80,observer:'A',evidenceReference:'probe'});
 add(temperature('t1',1));const incident=event('Incident','inc',2,{temperatureReference:'t1',observer:'A',reason:'écart déclaré',evidenceReference:'e1'});
 deny({...incident,farmId:'g'});deny({...incident,payload:{...incident.payload,temperatureReference:'missing'}});add(incident);assert.equal(lotAvailability(s,'f','h').availableG,0);assert.ok(s.foodStorage.every(x=>foodStorageStatus(s,x).blocked));
 deny(event('Out','out',3,{quantityG:1}));deny(c('offer.create','offer','offer',{lotId:'h',title:'H',quantityG:1,priceXafPerKg:1000}));
 const review=event('IncidentReview','review',3,{incidentReference:'inc',temperatureReference:'t1',inspector:'B',decision:'reviewed_declared',reason:'contrôle',evidenceReference:'e2'});deny(review);add(temperature('t2',3));
 const r2={...review,expectedVersion:4,payload:{...review.payload,temperatureReference:'t2'}};deny({...r2,payload:{...r2.payload,inspector:'a'}});add(r2);
 const close=event('IncidentClose','close',5,{incidentReference:'inc',inspectionReference:'review',approver:'C',reason:'revue',evidenceReference:'e3'});deny({...close,payload:{...close.payload,approver:'b'}});add(close);assert.equal(lotAvailability(s,'f','h').availableG,400);assert.ok(s.foodStorage.every(x=>!foodStorageStatus(s,x).blocked));assert.deepEqual(s.foodStorage.map(x=>x.remainingG),[300,200]);assert.equal(verifyLocalSnapshot(s),true);
});
