import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {lotAvailability} from '../market.mjs';import {foodStorageStatus} from '../supply.mjs';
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
});
