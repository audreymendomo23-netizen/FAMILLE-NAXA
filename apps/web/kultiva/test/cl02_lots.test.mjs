import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {applyInputLots,untrackedQuantity} from '../input-lots.mjs';import {applyOperations} from '../operations.mjs';
test('tracked inventory enforces FEFO, expiry, scope and untracked stock boundary',()=>{
 let s={...initial(),farms:[{id:'f'}],inputs:[{id:'i',farmId:'f',name:'S',unit:'g',quantity:5,version:1}],cycles:[{id:'c',farmId:'f',status:'active',start:'2026-12-01'}]};
 const cmd=(kind,id,entityId,payload,version)=>({kind,id,entityId,farmId:'f',expectedVersion:version,payload:{inputId:'i',date:'2026-12-02',quantity:10,reference:id,...payload}});
 const add=c=>{const r=applyInputLots(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add(cmd('inputlot.receive','a','a',{code:'A',expiry:'2026-12-05',supplier:'S'},1));add(cmd('inputlot.receive','b','b',{code:'B',expiry:'2026-12-10',supplier:'S'},2));
 assert.equal(untrackedQuantity(s,s.inputs[0]),5);
 const loss={kind:'input.move',id:'bad',entityId:'i',farmId:'f',expectedVersion:3,payload:{type:'loss',quantity:6,date:'2026-12-02',reference:'bad'}};
 assert.equal(applyOperations(s,loss).reason,'TRACKED_LOT_REQUIRED');
 assert.equal(applyOperations(s,{...loss,payload:{...loss.payload,quantity:26}}).reason,'INSUFFICIENT_STOCK');
 assert.equal(s.inputs[0].quantity,25);
 assert.equal(applyInputLots(s,cmd('inputlot.issue','x','b',{cycleId:'c'},3)).ok,false);
 assert.equal(applyInputLots(s,cmd('inputlot.issue','y','a',{cycleId:'c',date:'2026-12-06'},3)).ok,false);
 add(cmd('inputlot.issue','z','a',{cycleId:'c'},3));assert.equal(s.inputs[0].quantity,15);assert.equal(s.inputLots[0].remaining,0);
 assert.equal(applyInputLots(s,cmd('inputlot.issue','z','a',{cycleId:'c'},3)).duplicate,true);
});
