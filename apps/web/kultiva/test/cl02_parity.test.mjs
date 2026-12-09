import test from 'node:test';import assert from 'node:assert/strict';
import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {fieldTrialSummary} from '../field.mjs';import {farmTwin} from '../twin.mjs';import {farmOverview} from '../overview.mjs';
const d='2026-12-09',cmd=(kind,id,entityId,payload,expectedVersion=0,farmId='f')=>({kind,id,entityId,payload,expectedVersion,farmId});
function seed(){let s=initial();for(const c of [cmd('farm.create','f','f',{name:'F',structure:'individual'}),cmd('farm.create','g','g',{name:'G',structure:'individual'},0,'g'),cmd('plot.create','p','p',{name:'P',areaM2:100}),cmd('cycle.create','c','c',{plotId:'p',crop:'Maïs',start:d})]){const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state}return s}
test('LAB-01/02/03/04/07/09 measured protocol, pause, both arms, scoped cycle, immutable production and replay',()=>{
 let s=seed();const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 const production=JSON.stringify([s.cycles,s.events]);const create=cmd('experiment.create','e','e',{title:'Essai',category:'culture',hypothesis:'H',cycleId:'c'});
 assert.equal(reduceLocal(s,{...create,farmId:'g'}).ok,false);add(create);assert.equal(s.experiments[0].cycleId,'c');
 const measure=(id,arm,sample,quantityG)=>cmd('field.trial',id,id,{experimentId:'e',arm,sample,quantityG,areaM2:2,date:d,reference:id});
 assert.equal(reduceLocal(s,measure('m0','control','A',100)).ok,false);
 add(cmd('experiment.start','start','e',{control:'A',variant:'B'},1));add(cmd('experiment.pause','pause','e',{reference:'P'},2));assert.equal(reduceLocal(s,measure('m0','control','A',100)).ok,false);
 add(cmd('experiment.resume','resume','e',{reference:'R'},3));add(measure('m1','control','A',100));
 const close=cmd('experiment.closeMeasured','close','e',{date:d,conclusion:'Déclaré'},4);assert.equal(reduceLocal(s,close).ok,false);assert.equal(reduceLocal(s,measure('dup','control','A',200)).ok,false);
 add(measure('m2','control','B',200));add(measure('m3','variant','A',200));add(measure('m4','variant','B',400));
 const summary=fieldTrialSummary(s,'f','e');assert.deepEqual(summary.map(x=>x.gPerM2),['75','150']);assert.ok(summary.every(x=>x.scientificValidation===false));add(close);
 assert.equal(s.experiments[0].scientificValidation,false);assert.equal(JSON.stringify([s.cycles,s.events]),production);assert.equal(verifyLocalSnapshot(s),true);
});
test('AI-04 canonical scoped Farm Twin is read-only; no verified revenue or autonomous action',()=>{
 let s=seed();const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add(cmd('event.record','h','h',{cycleId:'c',date:d,note:'Récolte',type:'harvest',quantity:2000,unit:'g'}));
 add(cmd('offer.create','o','o',{lotId:'h',title:'Maïs',quantityG:1000,priceXafPerKg:500}));add(cmd('order.reserve','r','r',{offerId:'o',buyerAlias:'B',quantityG:1000},1));add(cmd('order.deliver','dl','r',{reference:'R'},1));
 const before=JSON.stringify(s),v=farmTwin(s,'f');assert.equal(v.deliveredValueXaf,'500');assert.equal(v.verifiedRevenueXaf,null);assert.equal(v.advice.autonomousExternalAction,false);assert.equal(farmTwin(s,'g').deliveredValueXaf,'0');assert.equal(farmOverview(s,'f',d).commerce.deliveredXaf,'500');assert.equal(JSON.stringify(s),before);assert.equal(verifyLocalSnapshot(s),true);
});
