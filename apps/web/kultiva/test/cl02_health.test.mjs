import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';
test('CL02 health hold blocks herd departures until declared clearance',()=>{
 let s=initial();const cmd=(kind,id,payload,expectedVersion=0,entityId=id,farmId='f')=>({kind,id,entityId,farmId,expectedVersion,payload});const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add(cmd('farm.create','f',{name:'F',structure:'individual'}));add(cmd('herd.create','h',{name:'H',species:'Bovin',count:5,date:'2026-12-01'}));
 add(cmd('field.animal','animal',{herdId:'h',tag:'A1',date:'2026-12-01'}));
 add(cmd('health.hold','hold',{herdId:'h',date:'2026-12-02',notBefore:'2026-12-05',reference:'V1',reason:'Attente déclarée',type:'withdrawal'}));
 const exit=cmd('herd.event','out',{date:'2026-12-06',type:'departure',quantity:1,note:'Sortie'},1,'h');
 assert.equal(reduceLocal(s,exit).ok,false);
 assert.equal(reduceLocal(s,cmd('field.animalExit','individual',{date:'2026-12-06',type:'departure',reference:'A1',herdVersion:1},1,'animal')).ok,false);
 add(cmd('health.product','milk',{herdId:'h',date:'2026-12-03',type:'milk',quantity:100,reference:'P'}));assert.equal(s.animalProducts[0].heldAtRecord,true);
 assert.equal(reduceLocal(s,cmd('health.release','early',{date:'2026-12-04',reference:'V2',confirm:true},0,'hold')).ok,false);
 add(cmd('health.release','release',{date:'2026-12-05',reference:'V2',confirm:true},0,'hold'));add(exit);assert.equal(s.herds[0].count,4);assert.equal(verifyLocalSnapshot(s),true);
});
