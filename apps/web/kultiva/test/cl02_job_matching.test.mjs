import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {localJobMatches} from '../job-matching.mjs';
test('JOB-03 voluntary local matching explains criteria and never mutates or submits',()=>{
 let s=initial();const add=(kind,id,payload,expectedVersion=0,farmId='f',entityId=id)=>{const r=reduceLocal(s,{kind,id,entityId,farmId,expectedVersion,payload});assert.equal(r.ok,true,r.reason);s=r.state};
 add('farm.create','f',{name:'F',structure:'individual'});add('farm.create','g',{name:'G',structure:'individual'},0,'g');
 const job={title:'Récolte maïs',location:'Centre',slots:1,start:'2026-12-10',end:'2026-12-11'};
 add('job.create','j',job);add('job.create','other',job,0,'g');add('job.create','different',{...job,location:'Littoral'});
 const p={skill:'récolte',location:'centre',available:'2026-12-09',consent:true};
 const before=JSON.stringify(s);assert.equal(localJobMatches(s,'f',{...p,consent:false}).status,'consent_required');
 const r=localJobMatches(s,'f',p);assert.deepEqual(r.rows.map(x=>x.id),['j']);assert.equal(r.rows[0].reasons.length,4);assert.equal(r.externalAction,false);
 assert.equal(localJobMatches(s,'f',{...p,available:'2026-12-11'}).rows.length,0);assert.equal(localJobMatches(s,'f',{...p,skill:''}).status,'invalid');assert.equal(JSON.stringify(s),before);
 add('application.create','a',{jobId:'j',alias:'A',consent:true});add('application.review','review',{decision:'shortlisted',reference:'R'},1,'f','a');
 assert.equal(localJobMatches(s,'f',p).rows.length,0);assert.equal(s.applications[0].externalSubmission,false);assert.equal(verifyLocalSnapshot(s),true);
});

test('JOB-03 close local offer only after human review; no further matching or application',()=>{
 let s=initial();const cmd=(kind,id,payload,expectedVersion=0,entityId=id,farmId='f')=>({kind,id,entityId,farmId,expectedVersion,payload});
 const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add(cmd('farm.create','f',{name:'F',structure:'individual'}));add(cmd('farm.create','g',{name:'G',structure:'individual'},0,'g','g'));
 add(cmd('job.create','j',{title:'Récolte',location:'Centre',slots:2,start:'2026-12-10',end:'2026-12-11'}));
 add(cmd('application.create','a',{jobId:'j',alias:'A',consent:true}));
 const close=cmd('job.close','close',{date:'2026-12-10',reference:'Décision locale'},1,'j');
 const before=JSON.stringify(s);assert.equal(reduceLocal(s,close).ok,false);assert.equal(reduceLocal(s,{...close,farmId:'g'}).ok,false);assert.equal(JSON.stringify(s),before);
 add(cmd('application.review','review',{decision:'declined',reference:'R'},1,'a'));
 assert.equal(reduceLocal(s,{...close,expectedVersion:0}).ok,false);
 assert.equal(reduceLocal(s,{...close,payload:{...close.payload,date:'2026-12-09'}}).ok,false);
 add(close);
 const p={skill:'récolte',location:'centre',available:'2026-12-09',consent:true};assert.equal(localJobMatches(s,'f',p).rows.length,0);
 assert.equal(reduceLocal(s,cmd('application.create','b',{jobId:'j',alias:'B',consent:true})).ok,false);
 assert.equal(reduceLocal(s,close).duplicate,true);assert.equal(verifyLocalSnapshot(s),true);
});

test('JOB-03 a consented dated appeal reopens a refusal once, never auto-shortlists',()=>{
 let s=initial();const command=(kind,id,entityId,payload,expectedVersion=0,farmId='f')=>({kind,id,entityId,farmId,payload,expectedVersion});
 const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add(command('farm.create','f','f',{name:'F',structure:'individual'}));
 add(command('job.create','j','j',{title:'Récolte',location:'Centre',slots:1,start:'2026-12-10',end:'2026-12-12'}));
 add(command('application.create','a','a',{jobId:'j',alias:'A',consent:true,date:'2026-12-09'}));
 add(command('application.review','r','a',{decision:'declined',reference:'R',date:'2026-12-10'},1));
 const appeal=command('application.appeal','appeal','a',{reference:'Réexamen',date:'2026-12-11',consent:true},2);
 assert.equal(reduceLocal(s,{...appeal,payload:{...appeal.payload,consent:false}}).ok,false);
 assert.equal(reduceLocal(s,{...appeal,payload:{...appeal.payload,date:'2026-12-09'}}).ok,false);
 add(appeal);assert.equal(s.applications[0].status,'draft_local');assert.equal(s.applications[0].priorDecisionReference,'R');
 assert.equal(reduceLocal(s,command('job.close','close','j',{date:'2026-12-11',reference:'R'},1)).ok,false);
 assert.equal(reduceLocal(s,command('application.review','r2','a',{decision:'declined',reference:'R2',date:'2026-12-10'},3)).ok,false);
 add(command('application.review','r2','a',{decision:'declined',reference:'R2',date:'2026-12-11'},3));
 assert.equal(reduceLocal(s,{...appeal,id:'repeat',expectedVersion:4}).ok,false);
 assert.equal(reduceLocal(s,appeal).duplicate,true);assert.equal(verifyLocalSnapshot(s),true);
});
