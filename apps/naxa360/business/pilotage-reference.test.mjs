import assert from 'node:assert/strict';
import {emptyBusinessState,applyBusinessCommand,businessView} from './business-core.mjs';
const base={tenantId:'A',workspaceId:'W',now:'2026-12-09T10:00:00.000Z',eligibleLearners:[{actorId:'learner',profile:'commercial'}]};
const coach={...base,actorId:'coach',capabilities:['coaching-admin','config-author']},approver={...base,actorId:'approver',capabilities:['config-approve']},learner={...base,actorId:'learner',capabilities:['commercial']},stranger={...base,actorId:'stranger',capabilities:['commercial']};
let s=emptyBusinessState(),i=0,n=0;const run=async(action,data,ctx=coach,ports={},requestId='r'+(++i))=>{const r=await applyBusinessCommand(s,ctx,{action,data,requestId},ports);s=r.state;return r.result};
const publish=async(id,kind,value)=>{await run('policy-save',{id,kind,version:1,value});await run('policy-publish',{id,version:1},approver)};
async function check(name,f){await f();n++;console.log('PASS',name)}
await publish('training','training',{title:'Synthetic training',profile:'commercial',steps:[{id:'one',label:'Step one',description:'Exercise'},{id:'two',label:'Step two',description:'Practice'}]});
await check('assign published curriculum to eligible learner only',async()=>{const d={id:'plan',learnerId:'learner',policyId:'training',version:1,dueAt:'2026-12-10T00:00:00.000Z'};await assert.rejects(()=>run('coaching-assign',{...d,learnerId:'stranger'}),/FORBIDDEN/);assert.equal((await run('coaching-assign',d)).status,'ASSIGNED');assert.equal(businessView(s,learner).coachingPlans.length,1);assert.equal(businessView(s,stranger).coachingPlans.length,0)});
await check('participant evidence and coach validation are distinct',async()=>{const d={id:'plan',stepId:'one',evidence:'Synthetic proof'};await assert.rejects(()=>run('coaching-submit',d,stranger),/FORBIDDEN/);await run('coaching-submit',d,learner);await assert.rejects(()=>run('coaching-approve',d,learner),/FORBIDDEN/);await run('coaching-return',d);assert.equal(s.coachingPlans[0].steps[0].status,'returned');await run('coaching-submit',d,learner);await run('coaching-approve',d);assert.equal(s.coachingPlans[0].status,'active')});
await check('all approved steps complete plan and revoke blocks replay',async()=>{const d={id:'plan',stepId:'two',evidence:'Synthetic proof'};await run('coaching-submit',d,learner,{},'submit2');await run('coaching-approve',d);assert.equal(s.coachingPlans[0].status,'completed');await assert.rejects(()=>run('coaching-submit',d,{...learner,capabilities:[]},{},'submit2'),/FORBIDDEN/)});
await publish('kpi','kpi',{profile:'commercial',catalog:[{id:'one',label:'=2+2',type:'target',subjectId:'learner',scope:{productId:'P'}},{id:'two',label:'Hidden indicator',type:'target',subjectId:'stranger',scope:{productId:'P'}}]});
const d={policyId:'kpi',version:1,profile:'commercial',asOf:'2026-12-08T00:00:00.000Z'},preview=async(_,q)=>q.subjectId==='stranger'?{code:403}:{code:200,body:{status:'PREVIEW',policyId:'metric',policyVersion:1,calculation:{status:'OK',achievementBps:'5000',met:false,remaining:5}}};
await check('CSV reuses canonical preview, excludes forbidden rows and neutralizes formulas',async()=>{const r=await run('report-export',d,learner,{preview});assert.equal(r.status,'PARTIAL');assert.equal(r.excludedCount,1);assert.equal(r.rowCount,1);assert.match(r.csv,/"'=2\+2"/);assert.equal(r.csv.includes('Hidden indicator'),false);assert.equal(r.consistency,'INDEPENDENT_PREVIEWS')});
await check('CSV profile entitlement and future dates rejected',async()=>{await assert.rejects(()=>run('report-export',d,{...learner,capabilities:[]},{preview}),/FORBIDDEN/);await assert.rejects(()=>run('report-export',{...d,asOf:'2027-01-01T00:00:00.000Z'},learner,{preview}),/INVALID_INPUT/)});
await check('coaching reschedule/cancel with optimistic revision and scoped summary',async()=>{
 const d={id:'second',learnerId:'learner',policyId:'training',version:1,dueAt:'2026-12-10T00:00:00.000Z'};await run('coaching-assign',d);
 const move={id:'second',expectedDueAt:d.dueAt,dueAt:'2026-12-12T00:00:00.000Z',reason:'Availability'};
 await assert.rejects(()=>run('coaching-reschedule',move,learner),/FORBIDDEN/);assert.equal((await run('coaching-reschedule',move)).status,'RESCHEDULED');await assert.rejects(()=>run('coaching-reschedule',move),/STALE_REVISION/);
 const summary=await run('coaching-summary',{}, {...learner,now:'2026-12-13T00:00:00.000Z'});assert.equal(summary.counts.overdue,1);assert.equal((await run('coaching-summary',{},stranger)).plans.length,0);
 assert.equal((await run('coaching-cancel',{id:'second',expectedDueAt:move.dueAt,reason:'Cancelled'})).status,'CANCELLED');assert.equal((await run('coaching-summary',{},learner)).counts.cancelled,1);
});
await check('comparative reporting omits forbidden at either date and exact delta only for matching policy',async()=>{
 const q={...d,previousAsOf:'2026-12-07T00:00:00.000Z'};
 const previewCompare=async(_,m)=>m.subjectId==='stranger'?{code:403}:{code:200,body:{status:'PREVIEW',policyId:'metric',policyVersion:1,calculation:{status:'OK',achievementBps:m.asOf===q.previousAsOf?'2500':'5000',met:false,remaining:5}}};
 const r=await run('report-compare',q,learner,{preview:previewCompare});assert.equal(r.rows.length,1);assert.deepEqual(r.rows[0].delta,{value:'2500',unit:'bps'});assert.equal(r.csv.includes('Hidden indicator'),false);
 const changed=await run('report-compare',q,learner,{preview:async(ctx,m)=>{const a=await previewCompare(ctx,m);if(a.body&&m.asOf===q.asOf)a.body.policyVersion=2;return a}});assert.equal(changed.rows[0].status,'NOT_COMPARABLE');assert.equal(changed.rows[0].delta,null);
 await assert.rejects(()=>run('report-compare',{...q,previousAsOf:q.asOf},learner,{preview:previewCompare}),/INVALID_INPUT/);
});
await check('PDF export has valid cross references, only authorized rows and literal escaped text',async()=>{
 const r=await run('report-pdf',d,learner,{preview});assert.equal(r.status,'PARTIAL');assert.equal(r.rowCount,1);assert.equal(r.excludedCount,1);assert.equal(r.format,'application/pdf');
 const pdf=Buffer.from(r.base64,'base64').toString('ascii');assert.match(pdf,/^%PDF-1\.4/);assert.equal(pdf.includes('Hidden indicator'),false);assert.ok(pdf.includes('=2+2'));assert.ok(pdf.includes('Lectures independantes'));assert.ok(pdf.includes('50,00 %'));
 const start=Number(/startxref\n(\d+)\n%%EOF/.exec(pdf)[1]);assert.equal(pdf.slice(start,start+4),'xref');
 const entries=pdf.slice(start).split('\n');const count=Number(entries[1].split(' ')[1]);for(let i=1;i<count;i++){const offset=Number(entries[i+2].slice(0,10));assert.ok(pdf.slice(offset).startsWith(i+' 0 obj\n'))}
 await assert.rejects(()=>run('report-pdf',d,{...learner,capabilities:[]},{preview}),/FORBIDDEN/);
});

await check('scheduled reports are versioned, slot-bound and reauthorize each download',async()=>{
 const anchor='2026-12-10T08:00:00.000Z',value={profile:'commercial',catalog:[{id:'one',label:'Allowed indicator',type:'target',subjectId:'learner',scope:{productId:'P'}},{id:'two',label:'Hidden indicator',type:'target',subjectId:'stranger',scope:{productId:'P'}}],schedule:{anchor,intervalDays:7,format:'pdf'}};
 await assert.rejects(()=>run('policy-save',{id:'bad-schedule',kind:'kpi',version:1,value:{...value,schedule:{...value.schedule,intervalDays:0}}}),/INVALID_INPUT/);
 await publish('scheduled','kpi',value);
 const query={policyId:'scheduled',version:1,profile:'commercial',asOf:anchor},late={...learner,now:'2026-12-17T08:00:00.000Z'};
 await assert.rejects(()=>run('report-scheduled',query,learner,{preview}),/INVALID_INPUT/);
 await assert.rejects(()=>run('report-scheduled',{...query,asOf:'2026-12-11T08:00:00.000Z'},late,{preview}),/INVALID_REPORT_SLOT/);
 await assert.rejects(()=>run('report-scheduled',query,{...late,capabilities:[]},{preview}),/FORBIDDEN/);
 const r=await run('report-scheduled',query,late,{preview});assert.equal(r.delivery,'SELF_SERVICE');assert.equal(r.scheduledAt,anchor);assert.equal(r.rowCount,1);assert.equal(r.excludedCount,1);assert.equal(Buffer.from(r.base64,'base64').toString('ascii').includes('Hidden indicator'),false);
 const restricted=await run('report-scheduled',query,late,{preview:async()=>({code:403})});assert.equal(restricted.rowCount,0);
 await run('policy-save',{id:'scheduled',kind:'kpi',version:2,value:{...value,schedule:{...value.schedule,format:'csv'}}});await run('policy-publish',{id:'scheduled',version:2},approver);
 await assert.rejects(()=>run('report-scheduled',query,late,{preview}),/STALE_REVISION/);
 const csv=await run('report-scheduled',{...query,version:2,asOf:late.now},late,{preview});assert.equal(csv.delivery,'SELF_SERVICE');assert.equal(csv.csv.includes('Hidden indicator'),false);
});

console.log('NAXA360_PILOTAGE_PASS '+n);
