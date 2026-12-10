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

test('JOB-02 status cannot predate attendance; boundary and replay remain atomic',()=>{
 let s=initial();const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add({id:'f',entityId:'f',farmId:'f',kind:'farm.create',expectedVersion:0,payload:{name:'F',structure:'individual'}});
 add({id:'staff',entityId:'staff',farmId:'f',kind:'launch.create',expectedVersion:0,payload:{domain:'staff',fields:{f0:'A',f1:'field_worker',f2:'2026-12-01',f3:true}}});
 add({id:'review',entityId:'staff',farmId:'f',kind:'launch.transition',expectedVersion:1,payload:{domain:'staff',to:'reviewed_local',reference:'R'}});
 const clock={id:'a',entityId:'a',farmId:'f',kind:'workforce.attendance',expectedVersion:0,payload:{staffId:'staff',date:'2026-12-03',start:0,end:1440,reference:'R',consent:true}};
 add(clock);
 const suspend={id:'suspend',entityId:'staff',farmId:'f',kind:'launch.staffStatus',expectedVersion:2,payload:{domain:'staff',to:'suspended',date:'2026-12-02',reference:'R',confirm:true}};
 const before=JSON.stringify(s);assert.equal(reduceLocal(s,suspend).reason,'ATTENDANCE_AFTER_STATUS_DATE');assert.equal(JSON.stringify(s),before);
 add({...suspend,payload:{...suspend.payload,date:'2026-12-03'}});
 assert.equal(reduceLocal(s,{...clock,id:'b',entityId:'b',payload:{...clock.payload,date:'2026-12-04'}}).ok,false);
 assert.equal(reduceLocal(s,clock).duplicate,true);assert.equal(verifyLocalSnapshot(s),true);
});

test('JOB-02 consented scheduled work, declared safety, overlap and status guards',()=>{
 let s=initial();const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add({id:'f',entityId:'f',farmId:'f',kind:'farm.create',expectedVersion:0,payload:{name:'F',structure:'individual'}});
 add({id:'staff',entityId:'staff',farmId:'f',kind:'launch.create',expectedVersion:0,payload:{domain:'staff',fields:{f0:'A',f1:'field_worker',f2:'2026-12-01',f3:true}}});
 add({id:'review',entityId:'staff',farmId:'f',kind:'launch.transition',expectedVersion:1,payload:{domain:'staff',to:'reviewed_local',reference:'R'}});
 const a={id:'a',entityId:'a',farmId:'f',kind:'workforce.assign',expectedVersion:0,payload:{staffId:'staff',date:'2026-12-03',start:480,end:600,reference:'R',consent:true,activity:'Récolte',risk:'Chaleur',precaution:'Pause prévue',safetyConfirmed:true}};
 assert.equal(reduceLocal(s,{...a,payload:{...a.payload,safetyConfirmed:false}}).ok,false);add(a);
 assert.equal(reduceLocal(s,{...a,id:'b',entityId:'b',payload:{...a.payload,start:599,end:620}}).ok,false);
 const suspend={id:'suspend',entityId:'staff',farmId:'f',kind:'launch.staffStatus',expectedVersion:2,payload:{domain:'staff',to:'suspended',date:'2026-12-03',reference:'R',confirm:true}};
 assert.equal(reduceLocal(s,suspend).reason,'ACTIVE_ASSIGNMENT');
 const finish={id:'finish',entityId:'a',farmId:'f',kind:'workforce.assignmentFinish',expectedVersion:1,payload:{date:'2026-12-03',reference:'R',confirm:true,to:'completed'}};
 assert.equal(reduceLocal(s,{...finish,farmId:'other'}).ok,false);assert.equal(reduceLocal(s,{...finish,expectedVersion:0}).ok,false);
 add(finish);add(suspend);assert.equal(s.workAssignments[0].verified,false);assert.equal(reduceLocal(s,finish).duplicate,true);assert.equal(verifyLocalSnapshot(s),true);
});
