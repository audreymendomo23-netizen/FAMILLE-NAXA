import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {publicLocalPassport} from '../exchange.mjs';
import {marketState} from '../market.mjs';
test('quote counter and atomic acceptance, disputes, equipment intervention, local moderation and replay',()=>{
 let s=initial();const cmd=(kind,id,entityId,payload,expectedVersion=0,farmId='f')=>({kind,id,entityId,farmId,payload,expectedVersion});const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add(cmd('farm.create','f','f',{name:'F',structure:'individual'}));add(cmd('farm.create','g','g',{name:'G',structure:'individual'},0,'g'));add(cmd('plot.create','p','p',{name:'P',areaM2:10}));add(cmd('cycle.create','c','c',{plotId:'p',crop:'Maïs',start:'2026-12-01'}));add(cmd('event.record','h','h',{cycleId:'c',type:'harvest',date:'2026-12-02',note:'H',quantity:1000,unit:'g'}));
 const ex=(kind,id,entityId,p,version=0)=>cmd('exchange.'+kind,id,entityId,{date:'2026-12-03',reference:id,...p},version);
 add(ex('quote','q','q',{lotId:'h',title:'Maïs',buyerAlias:'B',quantityG:1000,priceXafPerKg:500,expiry:'2026-12-05'}));add(ex('counter','co','q',{quantityG:1000,priceXafPerKg:600,expiry:'2026-12-05'},1));
 const accept=ex('accept','a','q',{offerId:'o',orderId:'r',confirm:true},2);
 assert.equal(reduceLocal(s,{...accept,payload:{...accept.payload,date:'2026-12-06'}}).ok,false);assert.equal(reduceLocal(s,{...accept,farmId:'g'}).ok,false);
 assert.equal(marketState(s).orders.length,0);assert.equal(marketState(s).offers.length,0);
 const snapshot=JSON.stringify(s);
 const invalid=reduceLocal(s,{...accept,payload:{...accept.payload,orderId:accept.payload.offerId}});
 assert.equal(invalid.ok,false);assert.equal(JSON.stringify(s),snapshot);
 add(accept);assert.equal(s.outbox.filter(x=>x.id==='a').length,1);assert.equal(s.outbox.at(-1).command.kind,'exchange.accept');assert.equal(s.orders[0].totalXaf,600);assert.equal(s.orders[0].paymentState,'unverified');assert.equal(reduceLocal(s,accept).duplicate,true);assert.equal(publicLocalPassport(s,'f','h').availableG,0);
 add(ex('dispute','d','d',{orderId:'r',reason:'Quantité'}));add(ex('resolve','dr','d',{outcome:'agreement_declared',confirm:true},1));assert.equal(s.orders[0].state,'reserved');
 add(cmd('equipment.create','e','e',{name:'E',reference:'E'}));add(cmd('equipment.reserve','b','b',{equipmentId:'e',start:'2026-12-03',end:'2026-12-04',alias:'B'}));add(ex('intervention','i','i',{bookingId:'b',note:'Entretien'}));
 add(ex('post','post','post',{note:'Observation',confirm:true}));add(ex('report','rep','rep',{postId:'post',reason:'Signalement'}));add(ex('moderate','mod','rep',{outcome:'hide',confirm:true},1));assert.equal(s.exchangePosts[0].status,'hidden_local');assert.equal(verifyLocalSnapshot(s),true);
});
