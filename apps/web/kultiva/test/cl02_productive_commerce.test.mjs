import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {outputBalance,commerceView,productiveCost} from '../production-operations.mjs';
test('ANI AQUA local productive stock: shared cost ceiling, review gate, reservation, dispatch, withdrawal and replay',()=>{
 let s=initial();const c=(kind,id,entityId,payload,expectedVersion=0,farmId='f')=>({kind,id,entityId,payload,expectedVersion,farmId});const add=x=>{const r=reduceLocal(s,x);assert.equal(r.ok,true,x.kind+': '+r.reason);s=r.state};const deny=x=>{const before=JSON.stringify(s);assert.equal(reduceLocal(s,x).ok,false);assert.equal(JSON.stringify(s),before)};
 add(c('farm.create','f','f',{name:'F',structure:'individual'}));add(c('plot.create','p','p',{name:'P',areaM2:10}));add(c('cycle.create','cy','cy',{plotId:'p',crop:'Maïs',start:'2026-12-01'}));
 add(c('herd.create','h','h',{name:'H',species:'volaille',count:10,date:'2026-12-01'}));add(c('health.product','eg','eg',{herdId:'h',date:'2026-12-02',reference:'EG',type:'eggs',quantity:10}));
 const base={date:'2026-12-04',confirm:true};add(c('production.outputRegister','out','out',{...base,reference:'O',sourceKind:'eggs',sourceId:'eg',location:'A'}));
 add(c('ledger.post','entry','entry',{date:'2026-12-03',reference:'E',debit:'600',credit:'500',amountXaf:1000}));
 add(c('costallocation.assign','ca','ca',{date:'2026-12-04',reference:'CA',entryId:'entry',cycleId:'cy',amountXaf:600,confirmDistinct:true}));
 const alloc=c('production.outputCost','cost','cost',{...base,reference:'COST',outputId:'out',entryId:'entry',amountXaf:400,distinct:true});deny({...alloc,payload:{...alloc.payload,amountXaf:401}});add(alloc);assert.equal(productiveCost(s,s.productiveOutputs[0]).totalXaf,'400');
 const op=(id,action,version,extra={})=>c('production.outputCommerce',id,id,{...base,reference:id,outputId:'out',action,version,note:'preuve',actor:'B',externalReference:'EXT',...extra});
 deny(op('bad','review',0,{evidenceId:'q'}));add(c('production.animalProductQuality','q','q',{...base,reference:'Q',productId:'eg',note:'Contrôle',temperatureDeciC:40}));
 add(op('rev','review',0,{evidenceId:'q',actor:'A'}));deny(op('bad','reserve',1,{quantity:11,amountXaf:1000,buyerAlias:'C'}));deny(op('bad','reserve',1,{quantity:2,amountXaf:1000,buyerAlias:'C',actor:'a'}));add(op('res','reserve',1,{quantity:3,amountXaf:1000,buyerAlias:'C'}));assert.equal(commerceView(s,s.productiveOutputs[0]).reserved,3);
 add(op('del','dispatch',2,{reservationId:'res'}));assert.equal(outputBalance(s,s.productiveOutputs[0]).quantity,7);assert.equal(commerceView(s,s.productiveOutputs[0]).declaredRevenueXaf,'1000');deny(op('dup','dispatch',3,{reservationId:'res'}));
 add(op('res2','reserve',3,{quantity:2,amountXaf:600,buyerAlias:'C'}));add(c('health.hold','hold','hold',{date:'2026-12-04',reference:'HOLD',herdId:'h',type:'quarantine',notBefore:'2026-12-05',reason:'Contrôle'}));deny(op('blocked','dispatch',4,{reservationId:'res2'}));add(op('cancel','cancel',4,{reservationId:'res2'}));assert.equal(outputBalance(s,s.productiveOutputs[0]).quantity,7);assert.equal(verifyLocalSnapshot(s),true);
});

test('Milk, fish and capture preserve native units and require source evidence; no cross-farm or stale dispatch',()=>{
 let s=initial();const c=(kind,id,entityId,payload,expectedVersion=0,farmId='f')=>({kind,id,entityId,payload,expectedVersion,farmId});const add=x=>{const r=reduceLocal(s,x);assert.equal(r.ok,true,x.kind+': '+r.reason);s=r.state};const deny=x=>{const before=JSON.stringify(s);assert.equal(reduceLocal(s,x).ok,false);assert.equal(JSON.stringify(s),before)};
 add(c('farm.create','f','f',{name:'F',structure:'individual'}));add(c('farm.create','g','g',{name:'G',structure:'individual'},0,'g'));
 add(c('herd.create','h','h',{name:'H',species:'bovin',count:3,date:'2026-12-01'}));add(c('health.product','milk','milk',{herdId:'h',date:'2026-12-02',reference:'MILK',type:'milk',quantity:5000}));
 add(c('pond.create','pond','pond',{name:'B',areaM2:10}));add(c('fish.create','fish','fish',{pondId:'pond',species:'Tilapia',count:10,date:'2026-12-01'}));add(c('field.water','water','water',{cycleId:'fish',date:'2026-12-02',reference:'W',phHundredths:700,temperatureDeciC:250,oxygenMilli:5000}));add(c('fish.event','harv','fish',{type:'harvest',date:'2026-12-03',note:'H',quantity:2},1));
 add(c('production.fishLot','fishlot','fishlot',{eventId:'harv',waterId:'water',weightG:2000,note:'Pesée',date:'2026-12-03',reference:'FL',confirm:true}));
 add(c('production.capture','cap','cap',{zone:'Z',species:'Poisson',quantityG:1500,iceG:200,date:'2026-12-03',reference:'CAP',confirm:true}));
 add(c('production.animalProductQuality','milkq','milkq',{productId:'milk',date:'2026-12-03',reference:'MQ',note:'Contrôle',temperatureDeciC:40,confirm:true}));
 add(c('production.captureCold','cold','cold',{captureId:'cap',date:'2026-12-03',reference:'COLD',temperatureDeciC:40}));
 for(const [id,kind,source,proof,qty,unit] of [['m','milk','milk','milkq',5000,'ml'],['fsh','fish','fishlot','fishlot',2000,'g'],['capout','capture','cap','cold',1500,'g']]){
  add(c('production.outputRegister',id,id,{sourceKind:kind,sourceId:source,location:'A',date:'2026-12-04',reference:id,confirm:true}));
  const op=(suffix,action,version,extra={})=>c('production.outputCommerce',id+suffix,id+suffix,{date:'2026-12-04',reference:id+suffix,outputId:id,action,version,note:'Référence',actor:'B',externalReference:'EXT',confirm:true,...extra});
  deny(op('wrong','review',0,{evidenceId:'wrong'}));add(op('review','review',0,{actor:'A',evidenceId:proof}));const res=op('res','reserve',1,{quantity:100,amountXaf:900,buyerAlias:'C'});deny({...res,farmId:'g'});add(res);add(op('del','dispatch',2,{reservationId:id+'res'}));const out=s.productiveOutputs.find(x=>x.id===id);assert.equal(outputBalance(s,out).unit,unit);assert.equal(outputBalance(s,out).quantity,qty-100);
 }
 assert.equal(s.animalProducts[0].quantity,5000);assert.equal(s.fishCycles[0].count,8);assert.equal(s.captures[0].quantityG,1500);assert.equal(verifyLocalSnapshot(s),true);
});
