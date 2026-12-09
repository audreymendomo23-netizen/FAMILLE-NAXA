import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';
test('individual academy plan requires latest correct assessment, scope, CAS and replay',()=>{
 let s=initial();const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add({id:'f',entityId:'f',farmId:'f',kind:'farm.create',expectedVersion:0,payload:{name:'F',structure:'individual'}});
 const cmd=(kind,id,entityId,version,p)=>({kind,id,entityId,farmId:'f',expectedVersion:version,payload:{date:'2026-12-02',reference:'R',...p}});
 add(cmd('learningflow.plan','p','p',0,{topic:'production',learner:'A'}));
 const close=cmd('learningflow.assessedComplete','c','p',1,{});assert.equal(reduceLocal(s,close).ok,false);
 add(cmd('learningflow.assess','a','a',1,{planId:'p',answer:1}));assert.equal(reduceLocal(s,{...close,expectedVersion:2}).ok,false);
 add(cmd('learningflow.assess','b','b',2,{planId:'p',answer:0}));assert.equal(reduceLocal(s,{...close,farmId:'g',expectedVersion:3}).ok,false);
 add({...close,expectedVersion:3});assert.equal(s.studyPlans[0].completedDate,'2026-12-02');assert.equal(verifyLocalSnapshot(s),true);
});
