import assert from 'node:assert/strict';
import {emptyBusinessState,applyBusinessCommand,businessView} from './business-core.mjs';
const now='2026-12-06T00:00:00.000Z',start='2026-11-01T00:00:00.000Z',end='2026-12-01T00:00:00.000Z',cut='2026-12-03T00:00:00.000Z',known='2026-12-05T00:00:00.000Z';
const ctx={tenantId:'A',workspaceId:'W',actorId:'a',now,capabilities:['crm','support','documents','config-author','config-approve','finance-estimate','finance-approve','workflow','commercial','supervisor','manager','director']},other={...ctx,actorId:'b'};
let s=emptyBusinessState(),seq=0,n=0;
const run=async(action,data,c=ctx,ports={},requestId='req'+(++seq))=>{const r=await applyBusinessCommand(s,c,{requestId,action,data},ports);s=r.state;return r.result};
async function check(name,f){await f();n++;console.log('PASS',name)}
const party={id:'org',kind:'organization',name:'Synthetic organisation',sourceRef:'source1'};
await check('create organization and replay',async()=>{assert.equal((await run('party-create',party,ctx,{},'party-create')).status,'CREATED');assert.equal((await run('party-create',party,ctx,{},'party-create')).replayed,true);assert.equal(s.parties.length,1)});
await check('idempotency binds payload',()=>assert.rejects(()=>run('party-create',{...party,name:'Other'},ctx,{},'party-create'),/IDEMPOTENCY_CONFLICT/));
await check('duplicate source blocked',()=>assert.rejects(()=>run('party-create',{...party,id:'org2'}),/DUPLICATE_SOURCE/));
await check('contact links to existing party',async()=>{await run('contact-create',{id:'contact',partyId:'org',name:'Synthetic contact',email:'a@example.test',phone:null});assert.equal(s.contacts[0].partyId,'org')});
await check('timeline note',async()=>{await run('party-note',{partyId:'org',note:'Appointment'});assert.equal(s.parties[0].notes.length,1)});
await check('scope capabilities deny other modules',async()=>{const c={...ctx,capabilities:['commercial']};await assert.rejects(()=>run('party-note',{partyId:'org',note:'x'},c),/FORBIDDEN/);assert.equal(businessView(s,c).contacts.length,0)});
const publish=async(id,kind,value)=>{await run('policy-save',{id,kind,version:1,value});await run('policy-publish',{id,version:1},other)};
const sla={category:'billing',priority:'normal',responseMinutes:60,resolutionMinutes:120};
await check('configuration cannot self approve',async()=>{await run('policy-save',{id:'sla',kind:'sla',version:1,value:sla});await assert.rejects(()=>run('policy-publish',{id:'sla',version:1}),/SELF_APPROVAL/);await run('policy-publish',{id:'sla',version:1},other)});
await check('ticket uses published SLA',async()=>{await run('ticket-create',{id:'ticket',partyId:'org',subject:'Synthetic ticket',category:'billing',priority:'normal',policyId:'sla',version:1});assert.equal(s.tickets[0].resolutionDueAt,'2026-12-06T02:00:00.000Z')});
await check('ticket reply and close',async()=>{await run('ticket-reply',{id:'ticket',body:'Response'});await run('ticket-close',{id:'ticket',reason:'Resolved'});assert.equal(s.tickets[0].status,'closed');await assert.rejects(()=>run('ticket-reply',{id:'ticket',body:'late'}),/TICKET_CLOSED/)});
await check('quote exact decimal minor totals and issue',async()=>{const d={id:'quote',partyId:'org',kind:'quote',version:1,title:'Synthetic quote',currency:'XAF',lines:[{label:'Service',quantity:3,unitMinor:'9007199254740993'}]};assert.equal((await run('document-draft',d)).totalMinor,'27021597764222979');await run('document-issue',{id:'quote',version:1});await assert.rejects(()=>run('document-draft',d),/STALE_REVISION/);await run('document-draft',{...d,version:2});assert.equal(s.documents[0].status,'issued')});
const config={commercialId:'alice',productId:'P',currency:'XAF',rounding:'half_up',bands:[{upToMinor:null,rateBps:1000}],minimumNetCount:'1',bonusMinor:'0',bonusNetCount:'1',capMinor:null,validFrom:start,validTo:null};
await check('commission configuration published',()=>publish('commission','commission',config));
const input={id:'estimate',policyId:'commission',version:1,periodStart:start,periodEnd:end,asOf:cut,knownAt:known};
const project=async()=>({status:'OK',tenantId:'A',commercialId:'alice',productId:'P',currency:'XAF',coverageId:'coverage',netMinor:'2000',netCount:'1',eventRefs:[['billing','s2','sale.confirmed']]});
await check('commission requires canonical port',()=>assert.rejects(()=>run('commission-estimate',input),/DATA_UNAVAILABLE/));
await check('estimate and dual finance validation',async()=>{const r=await run('commission-estimate',input,ctx,{project});assert.equal(r.estimate.estimatedMinor,'200');await assert.rejects(()=>run('commission-validate',{id:'estimate',reason:'Reviewed'}),/SELF_APPROVAL/);await run('commission-validate',{id:'estimate',reason:'Reviewed'},other);assert.equal(s.commissions[0].status,'validated')});
await check('duplicate commission period refused and contest logged',async()=>{await assert.rejects(()=>run('commission-estimate',{...input,id:'duplicate'},ctx,{project}),/PERIOD_ALREADY_ESTIMATED/);await run('commission-contest',{id:'estimate',reason:'Recheck'},other);assert.equal(s.commissions[0].history.length,2)});
const workflow={productId:'P',validFrom:'2026-01-01T00:00:00.000Z',validTo:null,maxSourceAgeDays:1,rules:[{ruleId:'owner',state:'dormant',delayDays:0,channel:'internal',recipient:'owner'},{ruleId:'email',state:'dormant',delayDays:0,channel:'email',recipient:'customer'}]};
const customerContext=async()=>({customer:{tenantId:'A',customerId:'org',productId:'P',ownerId:'a',supervisorId:null,sourceAsOf:now,relationship:{referenceId:'act',at:'2026-10-01T00:00:00.000Z'},billing:null,consent:{email:false},paused:false,closed:false},policies:[{tenantId:'A',policyId:'life',version:1,type:'lifecycle',scope:{productId:'P'},priority:0,validFrom:'2026-01-01T00:00:00.000Z',validTo:null,status:'published',payload:{dormantAfter:30,inactiveAfter:90,unit:'elapsed_days',reference:'last_significant_activity'}}],existing:[]});
await check('workflow publication and simulation use current consent',async()=>{await publish('workflow','workflow',workflow);const r=await run('workflow-simulate',{id:'simulation',partyId:'org',policyId:'workflow',version:1,asOf:now},ctx,{customerContext});assert.equal(r.plan.jobs.length,1);assert.equal(r.plan.jobs[0].channel,'internal');assert.equal(r.status,'SIMULATED')});
for(const profile of ['commercial','supervisor','manager','director']){
 await check('KPI catalog and cockpit '+profile,async()=>{const catalog=[{id:'sales',label:'Sales',type:'target',subjectId:'alice',scope:{productId:'P'}}];await publish('kpi-'+profile,'kpi',{profile,catalog});const d={policyId:'kpi-'+profile,version:1,profile,asOf:cut};const r=await run('cockpit-read',d,ctx,{preview:async()=>({code:200,body:{status:'PREVIEW',policyId:'target',policyVersion:1,calculation:{status:'OK',achievementBps:'5000',met:false,remaining:5}}})});assert.equal(r.rows[0].value.achievementBps,'5000');await assert.rejects(()=>run('cockpit-read',d,{...ctx,capabilities:[]}),/FORBIDDEN/)});
}

const catalogue={segments:[{id:'s1',label:'Segment 1'}],taskKinds:[{id:'visit',label:'Visite'}],priorities:[{id:'normal',label:'Normale'}]};
await check('CRM catalogue requires independent publication and unique options',async()=>{
 await assert.rejects(()=>run('policy-save',{id:'invalid-catalogue',kind:'crm-catalogue',version:1,value:{...catalogue,segments:[...catalogue.segments,...catalogue.segments]}}),/INVALID_INPUT/);
 await publish('crm-cat','crm-catalogue',catalogue);
});
await check('segment history, stale revision and configured options',async()=>{
 const d={partyId:'org',policyId:'crm-cat',version:1,segmentId:'s1',expectedRevision:0,reason:'Qualification'};
 await assert.rejects(()=>run('segment-set',{...d,segmentId:'unknown'}),/CONFIGURATION_REQUIRED/);
 assert.equal((await run('segment-set',d)).revision,1);await assert.rejects(()=>run('segment-set',d),/STALE_REVISION/);
 await run('segment-set',{...d,segmentId:null,expectedRevision:1});
 assert.equal(businessView(s,ctx).segments.find(x=>x.partyId==='org').history.length,2);
});
await check('follow-up task lifecycle, authorization, and revision',async()=>{
 const d={id:'crm-task',partyId:'org',policyId:'crm-cat',version:1,kindId:'visit',priorityId:'normal',title:'Follow up',dueAt:'2026-12-07T00:00:00.000Z'};
 await assert.rejects(()=>run('task-create',{...d,priorityId:'unknown'}),/CONFIGURATION_REQUIRED/);
 await run('task-create',d,ctx,{},'task-once');
 const denied={...ctx,accessMode:'scoped',objectGrants:[]};await assert.rejects(()=>run('task-create',d,denied,{},'task-once'),/FORBIDDEN/);
 assert.equal(businessView(s,denied).crmTasks.length,0);
 assert.equal(businessView(s,{...ctx,now:'2026-12-08T00:00:00.000Z'}).crmTasks.find(x=>x.id===d.id).overdue,true);
 const u={id:d.id,partyId:d.partyId,expectedRevision:1,decision:'reschedule',dueAt:'2026-12-09T00:00:00.000Z',reason:'Reschedule'};
 await run('task-update',u);await assert.rejects(()=>run('task-update',u),/STALE_REVISION/);
 await run('task-update',{...u,expectedRevision:2,decision:'complete',dueAt:null});await assert.rejects(()=>run('task-update',{...u,expectedRevision:3}),/INVALID_TRANSITION/);
 assert.equal(businessView(s,ctx).crmTasks.find(x=>x.id===d.id).status,'completed');
});


await check('declared qualification uses published weighted score and deterministic segment thresholds',async()=>{
 const value={weights:{need:6000,budget:4000},bands:[{minBps:0,segmentId:'low'},{minBps:7000,segmentId:'high'}]};
 await assert.rejects(()=>run('policy-save',{id:'bad-qual',kind:'crm-qualification',version:1,value:{...value,weights:{need:9999}}}),/INVALID_INPUT/);
 await publish('qual','crm-qualification',value);
 const d={id:'assessment',partyId:'org',policyId:'qual',version:1,scoresBps:{need:10000,budget:2500},evidenceRef:'visit-1'};
 await assert.rejects(()=>run('qualification-record',{...d,scoresBps:{need:10000}}),/INVALID_INPUT/);
 const result=await run('qualification-record',d);assert.equal(result.scoreBps,'7000');assert.equal(result.recommendedSegmentId,'high');assert.equal(result.classification,'DECLARED_ASSESSMENT');
 const denied={...ctx,accessMode:'scoped',objectGrants:[]};assert.equal(businessView(s,denied).qualifications.length,0);await assert.rejects(()=>run('qualification-record',d,denied),/FORBIDDEN/);
 assert.equal(businessView(s,ctx).qualifications.length,1);
});
await check('territory routing uses only eligible actors and existing versioned transfer',async()=>{
 await publish('territory','territory-routing',{territories:[{id:'north',label:'North',owners:['a','b','revoked']}]});
 const admin={...ctx,accessMode:'scoped',capabilities:[...ctx.capabilities,'portfolio-admin'],eligibleOwners:['a','b']};
 await run('party-create',{id:'route-client',kind:'person',name:'Route',sourceRef:null},admin);
 await run('party-create',{id:'other-client',kind:'person',name:'Other',sourceRef:null},admin);
 const d={partyId:'route-client',policyId:'territory',version:1,territoryId:'north',expectedRevision:1,reason:'Verified territory'};
 await assert.rejects(()=>run('territory-route',d,ctx),/FORBIDDEN/);
 const r=await run('territory-route',d,admin);assert.equal(r.ownerId,'b');assert.equal(r.revision,2);
 await assert.rejects(()=>run('territory-route',d,admin),/STALE_REVISION/);
 assert.equal(businessView(s,{...ctx,accessMode:'scoped'}).territoryRouting.length,0);
 assert.equal(businessView(s,{...admin,actorId:'b',capabilities:['crm']}).territoryRouting.length,1);
});
console.log('NAXA360_BUSINESS_CORE_PASS '+n);
