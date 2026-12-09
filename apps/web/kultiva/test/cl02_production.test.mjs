import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {rotationSummary} from '../production.mjs';
test('land, seed trace, rotation and fishing cold records scope and replay',()=>{
 let s=initial();const cmd=(kind,id,entityId,payload,version=0,farmId='f')=>({kind,id,entityId,farmId,expectedVersion:version,payload});const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add(cmd('farm.create','f','f',{name:'F',structure:'individual'}));add(cmd('farm.create','g','g',{name:'G',structure:'individual'},0,'g'));
 add(cmd('plot.create','p','p',{name:'P',areaM2:10}));add(cmd('cycle.create','c','c',{plotId:'p',crop:'Maïs',start:'2026-12-01'}));
 const land=cmd('production.land','l','l',{plotId:'p',status:'rent',date:'2026-12-01',reference:'L',confirm:true});
 assert.equal(reduceLocal(s,{...land,farmId:'g'}).ok,false);add(land);
 const v=cmd('production.variety','v','v',{cycleId:'c',variety:'V',supplier:'S',seedLot:'001',expiry:'2026-12-10',date:'2026-12-02',reference:'V'});assert.equal(reduceLocal(s,{...v,payload:{...v.payload,expiry:'2026-12-01'}}).ok,false);add(v);
 const r=cmd('production.rotation','r','r',{plotId:'p',cycleId:'c',nextCrop:'Haricot',action:'rotation',date:'2026-12-04',reference:'R'});assert.equal(reduceLocal(s,r).ok,false);
 add(cmd('cycle.close','cl','c',{end:'2026-12-03'},1));add(r);assert.equal(rotationSummary(s,'f','p').plans.length,1);
 const cap=cmd('production.capture','cap','cap',{zone:'Z',species:'S',quantityG:1000,iceG:200,date:'2026-12-02',reference:'C',confirm:true});add(cap);
 const cold=cmd('production.captureCold','cold','cold',{captureId:'cap',temperatureDeciC:20,date:'2026-12-03',reference:'T'});
 assert.equal(reduceLocal(s,{...cold,farmId:'g'}).ok,false);assert.equal(reduceLocal(s,{...cold,payload:{...cold.payload,date:'2026-12-01'}}).ok,false);add(cold);assert.equal(s.captureCold[0].compliance,'not_assessed');assert.equal(verifyLocalSnapshot(s),true);
});
