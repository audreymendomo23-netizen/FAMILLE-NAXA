import test from 'node:test';import assert from 'node:assert/strict';
import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {deliverySources,ledgerBalances} from '../ledger.mjs';
test('CL02 harvest to partial delivery to balanced local journal, no replay or cross farm',()=>{
 let s=initial();const cmd=(kind,id,payload,expectedVersion=0,farmId='f',entityId=id)=>({kind,id,entityId,farmId,expectedVersion,payload});const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add(cmd('farm.create','f',{name:'Ferme',structure:'individual'}));add(cmd('farm.create','g',{name:'Autre',structure:'individual'},0,'g'));
 add(cmd('plot.create','p',{name:'P',areaM2:100}));add(cmd('cycle.create','c',{plotId:'p',crop:'Maïs',start:'2026-12-01'}));add(cmd('event.record','h',{cycleId:'c',date:'2026-12-02',note:'Récolte',type:'harvest',quantity:10000,unit:'g'}));
 add(cmd('offer.create','o',{lotId:'h',title:'Maïs',quantityG:10000,priceXafPerKg:500}));add(cmd('order.reserve','b',{offerId:'o',buyerAlias:'Client',quantityG:6000},1));
 const post=(id,part,farm='f')=>cmd('ledger.delivery',id,{orderId:'b',part,date:'2026-12-03',reference:id,debit:'RECEIVABLE',credit:'SALES'},0,farm);
 assert.equal(reduceLocal(s,post('early',0)).ok,false);
 add(cmd('order.partial','delivery1',{quantityG:2000,reference:'D1'},1,'f','b'));assert.equal(deliverySources(s,'f')[0].amountXaf,1000);
 assert.equal(reduceLocal(s,post('cross',0,'g')).ok,false);add(post('E1',0));assert.equal(reduceLocal(s,post('duplicate',0)).ok,false);
 add(cmd('order.partial','delivery2',{quantityG:4000,reference:'D2'},2,'f','b'));add(post('E2',1));
 assert.deepEqual(ledgerBalances(s,'f').map(x=>x.netDebitXaf),['3000','-3000']);assert.equal(s.orders[0].paymentState,'unverified');assert.equal(verifyLocalSnapshot(s),true);
});

import {farmTwin} from '../twin.mjs';
test('AI-04 Farm Twin does not recommend delivering a recalled reserved order',()=>{
 let s=initial();const add=(kind,id,payload,expectedVersion=0,entityId=id,farmId='f')=>{const r=reduceLocal(s,{kind,id,entityId,farmId,expectedVersion,payload});assert.equal(r.ok,true,r.reason);s=r.state};
 add('farm.create','f',{name:'F',structure:'individual'});add('farm.create','g',{name:'G',structure:'individual'},0,'g','g');add('plot.create','p',{name:'P',areaM2:100});add('cycle.create','c',{plotId:'p',crop:'Maïs',start:'2026-12-01'});add('event.record','h',{cycleId:'c',date:'2026-12-02',note:'Récolte',type:'harvest',quantity:1000,unit:'g'});add('offer.create','o',{lotId:'h',title:'Maïs',quantityG:1000,priceXafPerKg:500});add('order.reserve','b',{offerId:'o',buyerAlias:'A',quantityG:1000},1);
 add('launch.create','hold',{domain:'recall',fields:{f0:'h',f1:'Contrôle',f2:'2026-12-03',f3:'H'}});add('launch.transition','review',{domain:'recall',to:'reviewed_local',reference:'H'},1,'hold');const before=JSON.stringify(s);assert.equal(farmTwin(s,'f').blockedReservedOrders,1);assert.equal(farmTwin(s,'f').advice.next,'Examiner les commandes bloquées par un rappel');assert.equal(farmTwin(s,'g').blockedReservedOrders,0);assert.equal(JSON.stringify(s),before);assert.equal(verifyLocalSnapshot(s),true);
});
