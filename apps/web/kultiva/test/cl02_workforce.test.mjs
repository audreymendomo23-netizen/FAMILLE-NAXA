import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {workforceSummary} from '../workforce.mjs';
test('consented local attendance scope, intervals, no overlap and replay',()=>{
 let s=initial();const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add({id:'f',entityId:'f',farmId:'f',kind:'farm.create',expectedVersion:0,payload:{name:'F',structure:'individual'}});
 add({id:'staff',entityId:'staff',farmId:'f',kind:'launch.create',expectedVersion:0,payload:{domain:'staff',fields:{f0:'A',f1:'field_worker',f2:'2026-12-01',f3:true}}});
 add({id:'review',entityId:'staff',farmId:'f',kind:'launch.transition',expectedVersion:1,payload:{domain:'staff',to:'reviewed_local',reference:'R'}});
 const p={id:'a',entityId:'a',farmId:'f',kind:'workforce.attendance',expectedVersion:0,payload:{staffId:'staff',date:'2026-12-02',start:480,end:600,reference:'R',consent:true}};
 assert.equal(reduceLocal(s,{...p,payload:{...p.payload,consent:false}}).ok,false);assert.equal(reduceLocal(s,{...p,farmId:'g'}).ok,false);add(p);
 assert.equal(reduceLocal(s,{...p,id:'b',entityId:'b',payload:{...p.payload,start:599,end:620}}).ok,false);
 add({...p,id:'c',entityId:'c',payload:{...p.payload,start:600,end:660}});assert.deepEqual(workforceSummary(s,'f'),{records:2,minutes:'180',verified:false});assert.equal(verifyLocalSnapshot(s),true);
});
