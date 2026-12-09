import assert from 'node:assert/strict';
import {applyPortalCommand} from './customer-portal.mjs';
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
await check('closed-ticket survey requires current scoped ticket and one consented declared response per cycle',async()=>{
 await publish('ticket-feedback','ticket-survey',{scaleMax:5,satisfiedAt:4,maxDays:7});
 const support={...ctx,accessMode:'scoped',capabilities:['support'],objectGrants:[{partyId:'org',capability:'support'}]},d={id:'ticket',policyId:'ticket-feedback',version:1,cycle:1,score:4,respondedAt:now,consentRef:'declared-consent',evidenceRef:'feedback-proof'};
 assert.equal((await run('ticket-survey-record',d,support)).status,'RECORDED');assert.equal(businessView(s,support).ticketSurveys[0].satisfied,true);
 await assert.rejects(()=>run('ticket-survey-record',{...d,evidenceRef:'other-proof'},support),/ALREADY_EXISTS/);
 assert.equal(businessView(s,{...support,objectGrants:[]}).ticketSurveys.length,0);
 await assert.rejects(()=>run('ticket-survey-record',d,{...support,objectGrants:[]}),/FORBIDDEN/);
});
await check('direct authenticated portal survey is invitation scoped, consented and idempotent',async()=>{
 const support={...ctx,accessMode:'scoped',capabilities:['support'],objectGrants:[{partyId:'org',capability:'support'}]};
 await run('ticket-create',{id:'direct-feedback',partyId:'org',subject:'Portal feedback',category:'billing',priority:'normal',policyId:'sla',version:1});
 await run('ticket-close',{id:'direct-feedback',reason:'Resolved'});
 await run('ticket-survey-invite',{id:'direct-feedback',policyId:'ticket-feedback',version:1,cycle:1},support);
 const portal={partyId:'org',actorId:'customer',now},d={requestId:'direct-response',action:'portal-ticket-survey',data:{ticketId:'direct-feedback',cycle:1,score:5,consent:true}};
 assert.equal(applyPortalCommand(s,portal,null).result.surveyInvitations[0].ticketId,'direct-feedback');
 assert.throws(()=>applyPortalCommand(s,portal,{...d,data:{...d.data,consent:false}}),/INVALID_INPUT/);
 s=applyPortalCommand(s,portal,d).state;assert.equal(applyPortalCommand(s,portal,d).result.replayed,true);
 assert.equal(applyPortalCommand(s,portal,null).result.surveyInvitations.length,0);
 assert.equal(businessView(s,support).ticketSurveys.find(x=>x.ticketId==='direct-feedback').classification,'DIRECT_AUTHENTICATED_PORTAL_FEEDBACK');
 assert.throws(()=>applyPortalCommand(s,portal,{...d,requestId:'another'}),/ALREADY_EXISTS/);
});
await check('commission requires canonical port',()=>assert.rejects(()=>run('commission-estimate',input),/DATA_UNAVAILABLE/));
await check('estimate and dual finance validation',async()=>{const r=await run('commission-estimate',input,ctx,{project});assert.equal(r.estimate.estimatedMinor,'200');await assert.rejects(()=>run('commission-validate',{id:'estimate',reason:'Reviewed'}),/SELF_APPROVAL/);await run('commission-validate',{id:'estimate',reason:'Reviewed'},other);assert.equal(s.commissions[0].status,'validated')});
await check('commission payment reconciliation requires complete current scoped source',async()=>{
 const f={...ctx,accessMode:'scoped',capabilities:['finance-estimate']},d={id:'estimate',asOf:now,knownAt:now};
 const read=async(c,q)=>({status:'OK',tenantId:c.tenantId,workspaceId:c.workspaceId,actorId:c.actorId,...q,complete:true,sourceCoverageId:'payment-coverage',payments:[{referenceId:'pay1',amountMinor:'150',occurredAt:now,verifiedAt:now,status:'CONFIRMED_NET_PAYMENT'}]});
 const r=await run('commission-reconcile-read',d,f,{commissionPayments:read});assert.equal(r.reconciliation,'UNDERPAID');assert.equal(r.differenceMinor,'50');assert.equal(s.commissions[0].status,'validated');
 assert.equal((await run('commission-reconcile-read',d,f)).status,'DATA_UNAVAILABLE');
 assert.equal((await run('commission-reconcile-read',d,f,{commissionPayments:async(c,q)=>({...await read(c,q),complete:false})})).status,'DATA_UNAVAILABLE');
 assert.equal((await run('commission-reconcile-read',d,f,{commissionPayments:async(c,q)=>({...await read(c,q),tenantId:'B'})})).status,'DATA_UNAVAILABLE');
});
await check('duplicate commission period refused and contest logged',async()=>{await assert.rejects(()=>run('commission-estimate',{...input,id:'duplicate'},ctx,{project}),/PERIOD_ALREADY_ESTIMATED/);await run('commission-contest',{id:'estimate',reason:'Recheck'},other);assert.equal(s.commissions[0].history.length,2)});
const workflow={productId:'P',validFrom:'2026-01-01T00:00:00.000Z',validTo:null,maxSourceAgeDays:1,rules:[{ruleId:'owner',state:'dormant',delayDays:0,channel:'internal',recipient:'owner'},{ruleId:'email',state:'dormant',delayDays:0,channel:'email',recipient:'customer'}]};
const customerContext=async()=>({customer:{tenantId:'A',customerId:'org',productId:'P',ownerId:'a',supervisorId:null,sourceAsOf:now,relationship:{referenceId:'act',at:'2026-10-01T00:00:00.000Z'},billing:null,consent:{email:false},paused:false,closed:false},policies:[{tenantId:'A',policyId:'life',version:1,type:'lifecycle',scope:{productId:'P'},priority:0,validFrom:'2026-01-01T00:00:00.000Z',validTo:null,status:'published',payload:{dormantAfter:30,inactiveAfter:90,unit:'elapsed_days',reference:'last_significant_activity'}}],existing:[]});
await check('workflow publication and simulation use current consent',async()=>{await publish('workflow','workflow',workflow);const r=await run('workflow-simulate',{id:'simulation',partyId:'org',policyId:'workflow',version:1,asOf:now},ctx,{customerContext});assert.equal(r.plan.jobs.length,1);assert.equal(r.plan.jobs[0].channel,'internal');assert.equal(r.status,'SIMULATED')});
for(const profile of ['commercial','supervisor','manager','director']){
 await check('KPI catalog and cockpit '+profile,async()=>{const catalog=[{id:'sales',label:'Sales',type:'target',subjectId:'alice',scope:{productId:'P'}}];await publish('kpi-'+profile,'kpi',{profile,catalog});const d={policyId:'kpi-'+profile,version:1,profile,asOf:cut};const r=await run('cockpit-read',d,ctx,{preview:async()=>({code:200,body:{status:'PREVIEW',policyId:'target',policyVersion:1,calculation:{status:'OK',achievementBps:'5000',met:false,remaining:5}}})});assert.equal(r.rows[0].value.achievementBps,'5000');await assert.rejects(()=>run('cockpit-read',d,{...ctx,capabilities:[]}),/FORBIDDEN/)});
}

await check('declared omnichannel history is configured, scoped, filtered and paginated',async()=>{
 await publish('interaction-cat','interaction-catalogue',{channels:[{id:'phone',label:'Phone'},{id:'email',label:'Email'}],outcomes:[{id:'contacted',label:'Contacted'}]});
 const crm={...ctx,accessMode:'scoped',objectGrants:[{partyId:'org',capability:'crm'}]},d={id:'interaction-one',partyId:'org',policyId:'interaction-cat',version:1,channelId:'phone',outcomeId:'contacted',direction:'outbound',occurredAt:start,evidenceRef:'call-1',summary:'Declared call'};
 await run('interaction-record',d,crm);await run('interaction-record',{...d,id:'interaction-two',channelId:'email',evidenceRef:'email-1'},crm);
 const q={partyId:'org',channelId:'phone',from:start,until:now,afterId:null,limit:1},r=await run('interaction-timeline',q,crm);assert.equal(r.items.length,1);assert.equal(r.items[0].channelId,'phone');assert.equal(r.items[0].classification,'DECLARED_INTERACTION_NOT_PROVIDER_DELIVERY');const timeline=await run('party-timeline',{partyId:'org'},crm);const interactions=timeline.crmEvents.filter(x=>x.type==='interaction');assert.equal(interactions.length,2);assert.ok(interactions.every(x=>x.classification==='DECLARED_INTERACTION_NOT_PROVIDER_DELIVERY'&&!Object.hasOwn(x,'evidenceRef')));
 await assert.rejects(()=>run('interaction-record',{...d,id:'interaction-duplicate'},crm),/ALREADY_EXISTS/);
 await assert.rejects(()=>run('interaction-timeline',q,{...crm,objectGrants:[]}),/FORBIDDEN/);
});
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

await check('capacity allocation accounts for absence and potential with exact total and stable roster',async()=>{
 const capCtx={...ctx,accessMode:'scoped',eligibleLearners:[{actorId:'a',profile:'commercial'},{actorId:'b',profile:'commercial'}]};
 await publish('cap-plan','organization-plan',{nodes:[{id:'cap-root',parentId:null,label:'Root'}],delegations:[]});
 await publish('cap-roster','organization-assignments',{planId:'cap-plan',planVersion:1,assignments:['a','b'].map(actorId=>({id:'cap-'+actorId,actorId,profile:'commercial',unitId:'cap-root',start:'2026-11-01T00:00:00.000Z',end:null}))});
 const v={assignmentsId:'cap-roster',assignmentsVersion:1,rootId:'cap-root',productId:'P',periodStart:'2026-12-01T00:00:00.000Z',periodEnd:'2027-01-01T00:00:00.000Z',members:[{actorId:'a',plannedMinutes:100,absenceMinutes:50,potentialBps:10000},{actorId:'b',plannedMinutes:100,absenceMinutes:0,potentialBps:10000}]};
 await publish('capacity','capacity-allocation',v);
 const q={policyId:'capacity',version:1,total:'10'},r=await run('capacity-simulate',q,capCtx);
 assert.deepEqual(r.rows.map(x=>x.target),['3','7']);assert.equal(r.rows.reduce((a,x)=>a+BigInt(x.target),0n),10n);
 assert.equal(r.classification,'CONFIGURED_CAPACITY_SIMULATION_NOT_PUBLISHED_TARGET');
 const draft=await run('capacity-objective-draft',{...q,priorityBase:100},capCtx);
 assert.deepEqual(draft.plan,[{kind:'unit',id:'cap-root',target:10,priority:100},{kind:'personal',id:'a',target:3,priority:101},{kind:'personal',id:'b',target:7,priority:102}]);
 assert.equal(draft.classification,'CANONICAL_OBJECTIVE_DRAFT_CANDIDATE_NOT_PUBLISHED');
 await assert.rejects(()=>run('capacity-simulate',q,{...capCtx,eligibleLearners:[capCtx.eligibleLearners[0]]}),/CONFIGURATION_REQUIRED/);
 await assert.rejects(()=>run('capacity-simulate',q,{...capCtx,capabilities:['commercial']}),/FORBIDDEN/);
});

await check('temporal capacity allocates transfer segments without double counting',async()=>{
 const admin={...ctx,accessMode:'scoped',eligibleLearners:[{actorId:'a',profile:'commercial'}]};
 const mid='2026-11-15T00:00:00.000Z';
 await publish('transfer-plan','organization-plan',{nodes:[{id:'transfer-root',parentId:null,label:'Root'},{id:'unit-a',parentId:'transfer-root',label:'A'},{id:'unit-b',parentId:'transfer-root',label:'B'}],delegations:[]});
 await publish('transfer-roster','organization-assignments',{planId:'transfer-plan',planVersion:1,assignments:[{id:'before',actorId:'a',profile:'commercial',unitId:'unit-a',start,end:mid},{id:'after',actorId:'a',profile:'commercial',unitId:'unit-b',start:mid,end:null}]});
 const v={assignmentsId:'transfer-roster',assignmentsVersion:1,rootId:'transfer-root',productId:'P',periodStart:start,periodEnd:end,segments:[{assignmentId:'before',plannedMinutes:100,absenceMinutes:0,potentialBps:10000},{assignmentId:'after',plannedMinutes:100,absenceMinutes:50,potentialBps:10000}]};
 await publish('temporal','temporal-capacity',v);const q={policyId:'temporal',version:1,total:'11'},r=await run('temporal-capacity-simulate',q,admin);assert.deepEqual(r.people,[{id:'a',target:'11'}]);assert.deepEqual(r.units,[{id:'unit-a',target:'7'},{id:'unit-b',target:'4'}]);
 await assert.rejects(()=>run('temporal-capacity-simulate',q,{...admin,eligibleLearners:[]}),/CONFIGURATION_REQUIRED/);
 const fact=async(c,q)=>({status:'OK',tenantId:c.tenantId,commercialId:q.commercialId,productId:q.productId,currency:q.currency,coverageId:'cover-'+(q.periodStart===start?'before':'after'),netCount:'2',netMinor:'100',eventRefs:[['billing',q.periodStart===start?'before-sale':'after-sale','sale.confirmed']]});
 const actualQ={...q,currency:'XAF',asOf:now,knownAt:now,metric:'net_count'},actual=await run('temporal-actuals-read',actualQ,admin,{project:fact});assert.equal(actual.totalActual,'4');assert.deepEqual(actual.people,[{id:'a',target:'11',actual:'4'}]);assert.equal(actual.consistency,'SEPARATE_READS');const atomic=await run('temporal-actuals-read',actualQ,admin,{project:async()=>{throw Error('must not fallback')},projectBatch:async(c,qs)=>({status:'OK',consistency:'REPEATABLE_READ',facts:await Promise.all(qs.map(q=>fact(c,q)))})});assert.equal(atomic.consistency,'REPEATABLE_READ');assert.equal(atomic.totalActual,'4');assert.equal((await run('temporal-actuals-read',actualQ,admin,{project:fact,projectBatch:async()=>({status:'DATA_UNAVAILABLE'})})).status,'DATA_UNAVAILABLE');assert.equal((await run('temporal-actuals-read',actualQ,admin,{project:async(c,q)=>({...await fact(c,q),eventRefs:[['billing','same','sale.confirmed']]})})).status,'DATA_UNAVAILABLE');
 await publish('incomplete-temporal','temporal-capacity',{...v,segments:v.segments.slice(0,1)});await assert.rejects(()=>run('temporal-capacity-simulate',{...q,policyId:'incomplete-temporal'},admin),/CONFIGURATION_REQUIRED/);
});
await check('round robin capacity and declared prospect response SLA use current owner and revision',async()=>{
 const admin={...ctx,accessMode:'scoped',capabilities:[...ctx.capabilities,'portfolio-admin'],eligibleOwners:['a','b','c']};
 await publish('round-robin','territory-routing',{territories:[{id:'north',label:'North',owners:['b','c','a']}],strategy:'round-robin',responseMinutes:60,maxPortfolio:10000});
 for(const x of ['rr-1','rr-2'])await run('party-create',{id:x,kind:'person',name:x,sourceRef:null},admin);
 const route=partyId=>run('territory-route',{partyId,policyId:'round-robin',version:1,territoryId:'north',expectedRevision:1,reason:'Qualified prospect'},admin);
 assert.equal((await route('rr-1')).ownerId,'b');assert.equal((await route('rr-2')).ownerId,'c');
 const response={partyId:'rr-1',expectedRevision:2,evidenceRef:'call-declared'};
 await assert.rejects(()=>run('territory-response',response,admin),/FORBIDDEN/);
 const owner={...admin,actorId:'b',capabilities:['crm'],now:'2026-12-06T02:00:00.000Z'};
 assert.equal((await run('territory-response',response,owner)).sla,'LATE');
 await assert.rejects(()=>run('territory-response',response,owner),/ALREADY_EXISTS/);
});
await check('duplicate detection uses published weights and current object grants without merging or contact leakage',async()=>{
 await publish('duplicate-policy','duplicate-detection',{nameWeight:4000,emailWeight:4000,phoneWeight:2000,threshold:4000,limit:1});
 const admin={...ctx,accessMode:'scoped',capabilities:[...ctx.capabilities,'portfolio-admin'],eligibleOwners:['a','b']};
 for(const [id,name] of [['dup-1','Café Example'],['dup-2','Cafe Example'],['dup-3','Cafe Example']])await run('party-create',{id,kind:'organization',name,sourceRef:null},admin);
 const q={partyId:'dup-1',policyId:'duplicate-policy',version:1,afterId:null};
 const first=await run('duplicate-candidates',q,admin);assert.equal(first.items[0].partyId,'dup-2');assert.equal(first.nextAfterId,'dup-2');
 assert.equal((await run('duplicate-candidates',{...q,afterId:first.nextAfterId},admin)).items[0].partyId,'dup-3');
 await run('portfolio-transfer',{partyId:'dup-2',expectedRevision:1,actorId:'b',reason:'Transfer'},admin);
 const limited={...admin,capabilities:['crm']};assert.equal((await run('duplicate-candidates',q,limited)).items[0].partyId,'dup-3');
 assert.equal(s.parties.filter(x=>x.id.startsWith('dup-')).length,3);assert.ok(!JSON.stringify(first).includes('@'));
});

const satisfaction={productId:'P',scaleMax:10,satisfiedAt:8,riskAtOrBelow:4,maxAgeDays:5,followUp:{catalogueId:'crm-cat',catalogueVersion:1,kindId:'visit',priorityId:'normal',delayDays:2}};
const feedback={id:'feedback-one',partyId:'org',policyId:'sat',version:1,score:3,evidenceRef:'response-1',respondedAt:now};
const consentData={partyId:'org',productId:'P',granted:true,expectedRevision:0,evidenceRef:'consent-1'};
await check('satisfaction policy and consent are required for declared feedback',async()=>{
 await assert.rejects(()=>run('policy-save',{id:'bad-sat',kind:'satisfaction',version:1,value:{...satisfaction,riskAtOrBelow:8}}),/INVALID_INPUT/);
 await publish('sat','satisfaction',satisfaction);
 await assert.rejects(()=>run('satisfaction-record',feedback),/FORBIDDEN/);
 await run('satisfaction-consent',consentData);
 await assert.rejects(()=>run('satisfaction-record',{...feedback,score:11}),/INVALID_INPUT/);
 await run('satisfaction-record',feedback,ctx,{},'feedback-replay');
 await assert.rejects(()=>run('satisfaction-record',{...feedback,id:'feedback-duplicate'}),/ALREADY_EXISTS/);
 const summary=businessView(s,ctx).satisfactionSummaries[0];assert.equal(summary.signal,'AT_RISK');assert.equal(summary.classification,'DECLARED_FEEDBACK');
 assert.equal(businessView(s,{...ctx,now:'2026-12-12T00:00:00.000Z'}).satisfactionSummaries[0].status,'DATA_UNAVAILABLE');
 assert.equal(businessView(s,{...ctx,accessMode:'scoped',objectGrants:[]}).satisfactionSummaries.length,0);
});
await check('retention task uses published CRM catalogue and deduplicates evidence',async()=>{
 const d={id:'retention-one',partyId:'org',policyId:'sat',version:1,feedbackId:'feedback-one'};
 await run('retention-task',d);
 assert.equal(s.crmTasks.find(x=>x.id===d.id).dueAt,'2026-12-08T00:00:00.000Z');
 await assert.rejects(()=>run('retention-task',{...d,id:'retention-two'}),/ALREADY_EXISTS/);
 await run('satisfaction-consent',{...consentData,granted:false,expectedRevision:1,evidenceRef:'withdrawal-1'});
 assert.equal(businessView(s,ctx).satisfactionSummaries.length,0);
 await assert.rejects(()=>run('satisfaction-record',feedback,ctx,{},'feedback-replay'),/FORBIDDEN/);
 await assert.rejects(()=>run('retention-task',{...d,id:'retention-three'}),/FORBIDDEN/);
 await run('satisfaction-consent',{...consentData,expectedRevision:2,evidenceRef:'consent-2'});
 assert.equal(businessView(s,ctx).satisfactionSummaries[0].status,'DATA_UNAVAILABLE');
});

const alertStart='2026-12-01',alertEnd='2026-12-11',alertAsOf='2026-12-06T00:00:00.000Z';
const alertCalendar={productId:'P',currency:'XAF',metric:'net_count',start:alertStart,end:alertEnd,days:Array.from({length:10},(_,i)=>({date:new Date(Date.parse(alertStart)+i*86400000).toISOString().slice(0,10),working:true})),alertBelowBps:10000};
const targetFor=(scope)=>({tenantId:'A',policyId:'target-alert',version:1,type:'target',scope:{...scope,productId:'P'},priority:0,validFrom:'2026-12-01T00:00:00.000Z',validTo:null,status:'published',payload:{target:10,direction:'higher'}});
const pacePort={pace:async(c)=>({status:'OK',policy:targetFor({assignmentId:c.actorId}),fact:{status:'OK',tenantId:'A',commercialId:c.actorId,productId:'P',currency:'XAF',coverageId:'alert-cover',netCount:'2'}})};
const scenarioBps={low:5000,central:10000,high:15000};
await check('personal alerts and scenarios use verified pace, never client actuals',async()=>{
 await publish('alert-cal','personal-pace',alertCalendar);
 const v={paceKind:'personal-pace',pacePolicyId:'alert-cal',paceVersion:1,steps:[{actorId:'a',profile:'commercial',delayHours:2}],scenarioBps};
 await assert.rejects(()=>run('policy-save',{id:'invalid-alert',kind:'performance-actions',version:1,value:{...v,scenarioBps:{low:20000,central:10000,high:15000}}}),/INVALID_INPUT/);
 await publish('alert-person','performance-actions',v);
 const d={id:'personal-alert',policyId:'alert-person',version:1,asOf:alertAsOf,knownAt:alertAsOf};
 await assert.rejects(()=>run('performance-alert-register',{...d,actual:999},ctx,pacePort),/INVALID_INPUT/);
 const r=await run('performance-alert-register',d,ctx,pacePort,'alert-once');assert.equal(r.status,'CREATED');
 await assert.rejects(()=>run('performance-alert-register',{...d,id:'duplicate-alert'},ctx,pacePort),/ALREADY_EXISTS/);
 await assert.rejects(()=>run('performance-alert-register',d,{...ctx,capabilities:[]},pacePort,'alert-once'),/FORBIDDEN/);
 const {id,...query}=d;const scenarios=await run('performance-scenarios',query,ctx,pacePort);
 assert.equal(scenarios.scenarios.central.numerator,'200000');assert.equal(scenarios.scenarios.central.denominator,'50000');
 assert.equal(scenarios.confidence,'NOT_ESTIMATED');
 const listing={policyId:d.policyId,version:1,afterId:null};assert.equal((await run('performance-alert-list',listing,ctx,pacePort)).alerts.length,1);
 assert.equal((await run('performance-alert-list',listing,ctx,{pace:async()=>({status:'FORBIDDEN'})})).alerts.length,0);
 const update={id:d.id,policyId:d.policyId,version:1,expectedRevision:1,decision:'acknowledge',reason:'Review',plan:null};
 await run('performance-alert-update',update,ctx,pacePort);await run('performance-alert-update',{...update,expectedRevision:2,decision:'plan',plan:{description:'Visit',dueAt:'2026-12-07T00:00:00.000Z'}},ctx,pacePort);
 await run('performance-alert-update',{...update,expectedRevision:3,decision:'complete'},ctx,pacePort);
 assert.equal((await run('performance-alert-list',listing,ctx,pacePort)).alerts[0].status,'completed');
});
await check('collective escalation requires elapsed delay and independent destination grant',async()=>{
 await publish('alert-team-cal','collective-pace',{...alertCalendar,profile:'supervisor',rootId:'unit'});
 await publish('alert-team','performance-actions',{paceKind:'collective-pace',pacePolicyId:'alert-team-cal',paceVersion:1,steps:[{actorId:'a',profile:'supervisor',delayHours:1},{actorId:'b',profile:'manager',delayHours:2},{actorId:'director',profile:'director',delayHours:3}],scenarioBps});
 const teamPort={cascade:async(c,q)=>({status:'OK',rootId:'unit',consistency:'REPEATABLE_READ',asOf:q.asOf,knownAt:alertAsOf,periodStart:'2026-12-01T00:00:00.000Z',periodEnd:q.asOf,metric:'net_count',currency:'XAF',rows:[{kind:'unit',id:'unit',target:'10',actual:'2',coverageId:'team-cover',calculation:{policy:targetFor({unitId:'unit'})}}]})};
 const d={id:'team-alert',policyId:'alert-team',version:1,asOf:alertAsOf,knownAt:alertAsOf};
 await run('performance-alert-register',d,ctx,teamPort);
 const u={id:d.id,policyId:d.policyId,version:1,expectedRevision:1,decision:'escalate',reason:'Deadline',plan:null};
 await assert.rejects(()=>run('performance-alert-update',u,ctx,teamPort),/INVALID_TRANSITION/);
 const later={...ctx,now:'2026-12-06T02:00:00.000Z'};
 await run('performance-alert-update',u,later,teamPort);
 const list={policyId:d.policyId,version:1,afterId:null},manager={...later,actorId:'b',capabilities:['manager']};
 assert.equal((await run('performance-alert-list',list,later,teamPort)).alerts.length,0);
 assert.equal((await run('performance-alert-list',list,manager,{cascade:async()=>({status:'FORBIDDEN'})})).alerts.length,0);
 assert.equal((await run('performance-alert-list',list,manager,teamPort)).alerts[0].stage,1);
 await assert.rejects(()=>run('performance-alert-update',{...u,expectedRevision:2,decision:'acknowledge'},later,teamPort),/FORBIDDEN/);
 await run('performance-alert-update',{...u,expectedRevision:2,decision:'acknowledge'},manager,teamPort);
});

await check('native prospect import and qualification retain provenance and revalidate access',async()=>{
 const source={status:'OK',tenantId:'A',ownerId:'a',id:'native-1',productId:'P',label:'Native prospect',sourceEventId:'event-1'},ports={prospect:async()=>source};
 const d={id:'native-party',prospectId:'native-1'};
 await run('prospect-import',d,ctx,ports,'import-native');
 await assert.rejects(()=>run('prospect-import',d,ctx,{prospect:async()=>({status:'FORBIDDEN'})},'import-native'),/FORBIDDEN/);
 const q={id:'native-score',partyId:d.id,prospectId:d.prospectId,policyId:'qual',version:1,scoresBps:{need:10000,budget:2500},evidenceRef:'visit-native'};
 const r=await run('qualification-native',q,ctx,ports);assert.equal(r.classification,'DECLARED_ASSESSMENT_NATIVE_PROSPECT');
 await assert.rejects(()=>run('qualification-native',{...q,id:'forged',partyId:'org'},ctx,ports),/FORBIDDEN/);
 assert.equal(s.nativeProspectLinks[0].sourceEventId,'event-1');
});
await check('suggested segmentation applies only latest score and published catalogue',async()=>{
 await publish('segment-catalogue','crm-catalogue',{segments:[{id:'high',label:'High'}],taskKinds:[{id:'visit',label:'Visit'}],priorities:[{id:'p',label:'Priority'}]});
 const d={partyId:'native-party',qualificationId:'native-score',policyId:'qual',version:1,catalogueId:'segment-catalogue',catalogueVersion:1,expectedRevision:0,reason:'Reviewed'};
 await assert.rejects(()=>run('segment-suggested',{...d,qualificationId:'assessment'}),/STALE_REVISION/);
 await run('segment-suggested',d);assert.equal(s.segments.find(x=>x.partyId==='native-party').segmentId,'high');
});
await check('onboarding and health use published checklist and consented feedback',async()=>{
 const value={productId:'P',steps:[{id:'welcome',label:'Welcome',delayDays:1},{id:'training',label:'Training',delayDays:2}],satisfactionPolicyId:'sat',satisfactionVersion:1,weights:{onboarding:5000,satisfaction:5000},riskAtOrBelowBps:3000,healthyAtBps:7000,offers:[{productId:'Q',minHealthBps:7000,reason:'Review potential'}]};
 await publish('lifecycle','customer-lifecycle',value);
 const d={id:'onboarding',partyId:'org',policyId:'lifecycle',version:1},read={partyId:d.partyId,policyId:d.policyId,version:1};
 await run('onboarding-start',d);assert.equal((await run('health-read',read)).status,'DATA_UNAVAILABLE');
 const u={...d,expectedRevision:1,stepId:'welcome',decision:'complete',evidenceRef:'welcome-proof'};
 await run('onboarding-update',u);await assert.rejects(()=>run('onboarding-update',u),/STALE_REVISION/);
 await run('satisfaction-record',{...feedback,id:'new-feedback',score:9,evidenceRef:'new-response'});
 let health=await run('health-read',read);assert.equal(health.scoreBps,7000);assert.equal(health.suggestions[0].classification,'REVIEW_ONLY_PURCHASE_ELIGIBILITY_UNVERIFIED');
 await run('onboarding-update',{...u,expectedRevision:2,stepId:'training'});health=await run('health-read',read);assert.equal(health.scoreBps,9500);
 assert.equal((await run('party-timeline',{partyId:'org'})).crmEvents.some(x=>x.type==='onboarding'),true);
 await assert.rejects(()=>run('health-read',read,{...ctx,accessMode:'scoped',objectGrants:[]}),/FORBIDDEN/);
 await run('satisfaction-consent',{...consentData,granted:false,expectedRevision:3,evidenceRef:'withdraw-again'});
 assert.equal((await run('health-read',read)).status,'DATA_UNAVAILABLE');
});

await check('marketing audience enforces separate consent and current published segments',async()=>{
 const v={productId:'P',catalogue:{id:'segment-catalogue',version:1},segmentIds:['high'],kindId:'visit',priorityId:'p',title:'Review offer',delayDays:1};
 await publish('marketing','marketing-plan',v);const q={policyId:'marketing',version:1,afterId:null},d={id:'marketing-task',partyId:'native-party',policyId:'marketing',version:1};
 assert.equal((await run('marketing-audience',q)).parties.length,0);
 const c={partyId:d.partyId,productId:'P',granted:true,expectedRevision:0,evidenceRef:'marketing-consent'};
 await run('marketing-consent',c);assert.equal((await run('marketing-audience',q)).parties[0].id,d.partyId);
 assert.equal((await run('marketing-audience',q,{...ctx,accessMode:'scoped',objectGrants:[]})).parties.length,0);
 await run('marketing-stage',d,ctx,{},'marketing-once');
 const batchCtx={...ctx,accessMode:'scoped',objectGrants:[{partyId:d.partyId,capability:'crm'}]},batch={policyId:'marketing',version:1,partyIds:[d.partyId]};
 assert.equal((await run('marketing-stage-batch',batch,batchCtx,{},'batch-once')).existing,1);
 await assert.rejects(()=>run('marketing-stage-batch',{...batch,partyIds:[d.partyId,'org']},batchCtx),/FORBIDDEN/);await assert.rejects(()=>run('marketing-stage',{...d,id:'duplicate-marketing'}),/ALREADY_EXISTS/);
 await run('marketing-consent',{...c,granted:false,expectedRevision:1,evidenceRef:'withdraw-marketing'});
 const metrics={policyId:'marketing',version:1,from:start,until:'2026-12-06T01:00:00.000Z'},scoped={...ctx,now:metrics.until,accessMode:'scoped',objectGrants:[{partyId:d.partyId,capability:'crm'}]};
 const m=await run('marketing-metrics',metrics,scoped);assert.equal(m.staged,1);assert.equal(m.withdrawn,1);assert.equal(m.cancelled,1);assert.equal(m.open,0);assert.equal((await run('marketing-metrics',metrics,{...scoped,actorId:'unrelated',objectGrants:[]})).staged,0);
 assert.equal((await run('marketing-audience',q)).parties.length,0);await assert.rejects(()=>run('marketing-stage',d,ctx,{},'marketing-once'),/FORBIDDEN/);await assert.rejects(()=>run('marketing-stage-batch',batch,batchCtx,{},'batch-once'),/FORBIDDEN/);
});
await check('enriched health requires workflow scope and consented current feedback',async()=>{
 const c={...consentData,expectedRevision:4,evidenceRef:'consent-again'};await run('satisfaction-consent',c);
 await run('satisfaction-record',{...feedback,id:'health-fb',score:8,evidenceRef:'health-response'});
 const v={lifecycle:{id:'lifecycle',version:1},weights:{base:5000,lifecycle:5000},stateScoresBps:{active:10000,dormant:5000,inactive:0},maxSourceAgeDays:5,riskAtOrBelowBps:3000,healthyAtBps:7000};await publish('health-enriched','health-enriched',v);
 const q={partyId:'org',policyId:'health-enriched',version:1};
 const native=await customerContext();const ports={customerContext:async()=>native};
 const result=await run('health-enriched-read',q,ctx,ports);assert.equal(result.status,'OK');assert.equal(result.scoreBps,7000);assert.equal(result.references.lifecycleState,'dormant');
 assert.equal((await run('health-enriched-read',q,ctx,{customerContext:async()=>({...native,customer:{...native.customer,sourceAsOf:'2026-11-01T00:00:00.000Z'}})})).status,'DATA_UNAVAILABLE');
 await assert.rejects(()=>run('health-enriched-read',q,{...ctx,capabilities:['crm']},ports),/FORBIDDEN/);
});
await check('organization plan rejects cycles and grants no authority',async()=>{
 const value={nodes:[{id:'root',parentId:null,label:'Root'},{id:'unit',parentId:'root',label:'Unit'}],delegations:[{id:'d',unitId:'unit',fromActor:'a',toActor:'b',validFrom:'2026-12-01T00:00:00.000Z',validTo:'2026-12-07T00:00:00.000Z'}]};
 await assert.rejects(()=>run('policy-save',{id:'bad-org',kind:'organization-plan',version:1,value:{...value,nodes:[...value.nodes,{id:'loop',parentId:'loop',label:'Loop'}]}}),/INVALID_INPUT/);
 await publish('org-plan','organization-plan',value);const q={policyId:'org-plan',version:1,asOf:now};
 assert.equal((await run('organization-plan-preview',q)).classification,'PLAN_ONLY_NO_IAM_GRANT');assert.equal((await run('organization-plan-preview',q)).delegations.length,1);
 await assert.rejects(()=>run('organization-plan-preview',q,{...ctx,capabilities:['crm']}),/FORBIDDEN/);
});
await check('dashboard layout orders authorized canonical KPI results without denied labels',async()=>{
 const catalog=[{id:'a',label:'Visible',type:'target',subjectId:'a',scope:{productId:'P'}},{id:'b',label:'Secret',type:'target',subjectId:'b',scope:{productId:'P'}}];await publish('layout-kpi','kpi',{profile:'commercial',catalog});
 await publish('layout','dashboard-layout',{profile:'commercial',kpi:{id:'layout-kpi',version:1},sections:[{id:'main',label:'Main',metricIds:['b','a']}]});
 const result=await run('dashboard-layout-read',{policyId:'layout',version:1,asOf:now},ctx,{preview:async (_ctx,q)=>q.subjectId==='b'?{code:403}:{code:200,body:{status:'PREVIEW',policyId:'target',policyVersion:1,calculation:{status:'OK',achievementBps:'5000',met:false,remaining:5}}}});
 assert.equal(result.excludedCount,1);assert.equal(result.sections[0].rows[0].id,'a');assert.equal(JSON.stringify(result).includes('Secret'),false);
});
await check('integration diagnostic rechecks native read and rule briefs respect CRM scope',async()=>{
 const q={partyId:'native-party'},source={status:'OK',tenantId:'A',ownerId:'a',id:'native-1',productId:'P',label:'Native prospect',sourceEventId:'event-1'};
 assert.equal((await run('integration-prospect-check',q,ctx,{prospect:async()=>source})).classification,'REFERENCE_SOURCE_READ');
 await assert.rejects(()=>run('integration-prospect-check',q,ctx,{prospect:async()=>({...source,sourceEventId:'other'})}),/FORBIDDEN/);
 const brief={partyId:'org',assistant:'Customer Intelligence'};assert.equal((await run('decision-brief',brief)).classification,'DETERMINISTIC_RULES_NOT_AI_MODEL');
 await assert.rejects(()=>run('decision-brief',brief,{...ctx,accessMode:'scoped',objectGrants:[]}),/FORBIDDEN/);
});

await check('KYC evidence checklist requires scoped independent review and expiry',async()=>{
 await publish('kyc','kyc-checklist',{productId:'P',requiredEvidence:[{id:'identity',label:'Identity reference'}],validDays:30});
 const c={...ctx,accessMode:'scoped',capabilities:['kyc-submit','kyc-review'],objectGrants:[{partyId:'org',capability:'kyc-submit'},{partyId:'org',capability:'kyc-review'}]};
 const d={id:'kyc-case',partyId:'org',policyId:'kyc',version:1,evidence:[{kindId:'identity',referenceId:'synthetic-proof'}]};
 await assert.rejects(()=>run('kyc-submit',d,{...c,accessMode:'workspace'}),/FORBIDDEN/);
 await assert.rejects(()=>run('kyc-submit',{...d,evidence:[]},c),/INVALID_INPUT/);
 await run('kyc-submit',d,c,{},'kyc-once');
 const review={id:d.id,partyId:d.partyId,policyId:d.policyId,version:1,expectedRevision:1,decision:'approve',reason:'Reviewed'};
 await assert.rejects(()=>run('kyc-review',review,c),/SELF_APPROVAL/);
 const reviewer={...c,actorId:'b',capabilities:['kyc-review'],objectGrants:[{partyId:'org',capability:'kyc-review'}]};
 await run('kyc-review',review,reviewer);
 assert.equal(businessView(s,ctx).kycCases.length,0);assert.equal(businessView(s,{...reviewer,objectGrants:[]}).kycCases.length,0);
 assert.equal(businessView(s,{...reviewer,now:'2027-01-06T00:00:00.000Z'}).kycCases[0].effectiveStatus,'expired');
 await assert.rejects(()=>run('kyc-submit',d,{...c,objectGrants:[]},{},'kyc-once'),/FORBIDDEN/);
});
await check('catalogue quote uses published prices not client prices and preserves provenance',async()=>{
 await publish('products','product-catalogue',{currency:'XAF',items:[{id:'service',label:'Service',unitMinor:'1250',active:true},{id:'retired',label:'Retired',unitMinor:'1',active:false}]});
 const d={id:'catalogue-quote',partyId:'org',policyId:'products',version:1,title:'Proposal',items:[{itemId:'service',quantity:3}]};
 await assert.rejects(()=>run('catalogue-quote',{...d,items:[{itemId:'service',quantity:3,unitMinor:'1'}]}),/INVALID_INPUT/);
 await assert.rejects(()=>run('catalogue-quote',{...d,items:[{itemId:'retired',quantity:1}]}),/CONFIGURATION_REQUIRED/);
 assert.equal((await run('catalogue-quote',d)).totalMinor,'3750');
 assert.equal(s.documents.find(x=>x.id===d.id).catalogueRef.id,'products');
});
await check('published support knowledge is searchable only with support rights',async()=>{
 await publish('faq','support-knowledge',{articles:[{id:'faq1',category:'general',title:'Renewal',body:'Review the authorized source.'}]});
 const d={policyId:'faq',version:1,query:'renewal',category:null};
 assert.equal((await run('knowledge-search',d)).articles.length,1);
 await assert.rejects(()=>run('knowledge-search',d,{...ctx,capabilities:['crm']}),/FORBIDDEN/);
});
await check('ticket reopening preserves the original closed SLA cycle and starts new clocks',async()=>{
 await publish('reopen-sla','sla',{category:'general',priority:'normal',responseMinutes:30,resolutionMinutes:60});
 const d={id:'reopen-ticket',partyId:'org',subject:'Issue',category:'general',priority:'normal',policyId:'reopen-sla',version:1};
 await run('ticket-create',d);await run('ticket-reply',{id:d.id,body:'Answer'});await run('ticket-close',{id:d.id,reason:'Resolved'});
 const next={...ctx,now:'2026-12-07T00:00:00.000Z'},u={id:d.id,reason:'New evidence',policyId:d.policyId,version:1,expectedCycle:1};
 await run('ticket-reopen',u,next);const t=s.tickets.find(x=>x.id===d.id);assert.equal(t.cycle,2);assert.equal(t.closedCycles[0].closedAt,now);assert.equal(t.responseDueAt,'2026-12-07T00:30:00.000Z');assert.equal(t.firstResponseAt,undefined);assert.equal(t.messages.length,1);
 await assert.rejects(()=>run('ticket-reopen',u,next),/INVALID_TRANSITION/);
});

await check('temporary CRM delegation is bounded by role, expiry, owner revision and revocation',async()=>{
 await publish('delegation','portfolio-delegation',{maxDays:7});
 const owner={...ctx,accessMode:'scoped',capabilities:['crm','portfolio-admin'],eligibleOwners:['a','b']},delegate={...owner,actorId:'b',capabilities:['crm']};
 await run('party-create',{id:'delegated-party',kind:'person',name:'Synthetic delegate',sourceRef:null},owner);
 const d={id:'del-1',partyId:'delegated-party',policyId:'delegation',version:1,delegateId:'b',start:now,end:'2026-12-08T00:00:00.000Z',expectedPortfolioRevision:1,reason:'Coverage'};
 await assert.rejects(()=>run('party-note',{partyId:d.partyId,note:'Test'},delegate),/FORBIDDEN/);
 await run('delegation-create',d,owner);
 await run('party-note',{partyId:d.partyId,note:'Delegated action'},delegate,{},'delegate-action');
 await assert.rejects(()=>run('delegation-create',{...d,id:'regrant',delegateId:'a'},delegate),/FORBIDDEN/);
 assert.equal(businessView(s,{...delegate,now:d.end}).parties.some(x=>x.id===d.partyId),false);
 await assert.rejects(()=>run('party-note',{partyId:d.partyId,note:'Test'},{...delegate,eligibleOwners:['b']}),/FORBIDDEN/);
 await run('delegation-revoke',{id:d.id,partyId:d.partyId,reason:'Return'},owner);
 await assert.rejects(()=>run('party-note',{partyId:d.partyId,note:'Delegated action'},delegate,{},'delegate-action'),/FORBIDDEN/);
 await run('delegation-create',{...d,id:'del-2'},owner);
 await run('portfolio-transfer',{partyId:d.partyId,expectedRevision:1,actorId:'b',reason:'Transfer'},owner);
 assert.equal(businessView(s,owner).portfolioDelegations.find(x=>x.id==='del-2').effective,false);
});
await check('appointment agenda uses configured types, avoids overlap and protects history',async()=>{
 await publish('agenda','appointment-catalogue',{types:[{id:'visit',label:'Visit'}],maxDurationMinutes:120});
 const d={id:'visit-1',partyId:'org',policyId:'agenda',version:1,typeId:'visit',title:'Visit',start:'2026-12-07T09:00:00.000Z',end:'2026-12-07T10:00:00.000Z'};
 await run('appointment-create',d);await assert.rejects(()=>run('appointment-create',{...d,id:'visit-2'}),/INVALID_TRANSITION/);
 const u={id:d.id,partyId:d.partyId,policyId:d.policyId,version:1,expectedRevision:1,decision:'complete',start:null,end:null,reason:'Visit done'};
 await assert.rejects(()=>run('appointment-update',u),/INVALID_TRANSITION/);
 await assert.rejects(()=>run('appointment-update',u,{...other,now:d.end}),/FORBIDDEN/);
 await run('appointment-update',u,{...ctx,now:d.end});assert.equal(s.appointments[0].status,'completed');
});
await check('document retention hold and independent release preserve immutable document',async()=>{
 await publish('retention-doc','document-retention',{kind:'quote',reviewAfterDays:1});
 const d={id:'retention-quote',partyId:'org',kind:'quote',version:1,title:'Document',currency:'XAF',lines:[{label:'Service',quantity:1,unitMinor:'100'}]};
 await run('document-draft',d);await run('document-issue',{id:d.id,version:1});const digest=s.documents.find(x=>x.id===d.id).issuedDigest;
 const u={id:d.id,documentVersion:1,policyId:'retention-doc',version:1,expectedRevision:0,decision:'hold',reason:'Review'};
 await run('document-disposition',u);
 await assert.rejects(()=>run('document-disposition',{...u,expectedRevision:1,decision:'release'}),/SELF_APPROVAL/);
 await run('document-disposition',{...u,expectedRevision:1,decision:'release'},other);
 await assert.rejects(()=>run('document-disposition',{...u,expectedRevision:2,decision:'review'}),/INVALID_TRANSITION/);
 await run('document-disposition',{...u,expectedRevision:2,decision:'review'},{...ctx,now:'2026-12-07T00:00:00.000Z'});
 assert.equal(s.documents.find(x=>x.id===d.id).issuedDigest,digest);assert.equal(s.documents.find(x=>x.id===d.id).status,'issued');
});

await check('staff field review is scoped, independent and preserves corrections',async()=>{
 const v={mode:'field',subjectId:'a',subjectProfile:'commercial',reviewerId:'b',reviewerProfile:'supervisor',weights:null,metrics:['visits','calls'],maxPeriodDays:7};await publish('field-review','staff-review',v);
 const roster=[{actorId:'a',profile:'commercial'},{actorId:'b',profile:'supervisor'}],author={...ctx,accessMode:'scoped',eligibleLearners:roster,capabilities:['commercial']},reviewer={...author,actorId:'b',capabilities:['supervisor']};
 const d={id:'field-report',policyId:'field-review',version:1,periodStart:'2026-12-05T00:00:00.000Z',periodEnd:now,values:{visits:2,calls:3},evidenceRef:'declared-report'};
 await run('staff-review-submit',d,author);assert.equal(businessView(s,author).staffReviews.length,1);assert.equal(businessView(s,{...reviewer,eligibleLearners:[]}).staffReviews.length,0);
 const u={id:d.id,policyId:d.policyId,version:1,expectedRevision:1,decision:'return',reason:'Clarify'};
 await assert.rejects(()=>run('staff-review-decide',u,author),/FORBIDDEN/);await run('staff-review-decide',u,reviewer);
 await run('staff-review-resubmit',{id:d.id,policyId:d.policyId,version:1,expectedRevision:2,values:{visits:1,calls:3},evidenceRef:'corrected-report'},author);
 await run('staff-review-decide',{...u,expectedRevision:3,decision:'accept'},reviewer,{},'accepted-report');
 await assert.rejects(()=>run('staff-review-decide',{...u,expectedRevision:3,decision:'accept'},{...reviewer,eligibleLearners:[]},{},'accepted-report'),/FORBIDDEN/);
 assert.equal(s.staffReviews[0].history.find(x=>x.decision==='resubmit').previous.values.visits,2);
});
await check('declared commercial scorecard uses published weights and permits dispute',async()=>{
 const v={mode:'score',subjectId:'a',subjectProfile:'commercial',reviewerId:'b',reviewerProfile:'supervisor',weights:{results:7000,reporting:3000},metrics:null,maxPeriodDays:31};await publish('score-review','staff-review',v);
 const roster=[{actorId:'a',profile:'commercial'},{actorId:'b',profile:'supervisor'}],author={...ctx,accessMode:'scoped',eligibleLearners:roster,capabilities:['commercial']},reviewer={...author,actorId:'b',capabilities:['supervisor']};
 const d={id:'staff-score',policyId:'score-review',version:1,periodStart:'2026-11-06T00:00:00.000Z',periodEnd:now,values:{results:8000,reporting:4000},evidenceRef:'declared-assessment'};
 await assert.rejects(()=>run('staff-review-submit',{...d,values:{results:8000}},author),/INVALID_INPUT/);await run('staff-review-submit',d,author);
 const u={id:d.id,policyId:d.policyId,version:1,expectedRevision:1,decision:'accept',reason:'Reviewed'};await run('staff-review-decide',u,reviewer);await run('staff-review-dispute',{...u,expectedRevision:2,decision:'dispute'},author);
 const r=s.staffReviews.find(x=>x.id===d.id);assert.equal(r.scoreBps,'6800');assert.equal(r.status,'disputed');assert.equal(r.classification,'DECLARED_ASSESSMENT_NO_HR_DECISION');
});
await check('discount requires governed catalogue and independent finance approval',async()=>{
 await publish('discount','discount-policy',{catalogueId:'products',catalogueVersion:1,maxBps:2000});
 const d={id:'discount-quote',partyId:'org',policyId:'discount',version:1,title:'Proposal',items:[{itemId:'service',quantity:2}],discountBps:1000,reason:'Negotiation'};
 await assert.rejects(()=>run('discount-request',{...d,discountBps:2001}),/INVALID_INPUT/);await run('discount-request',d);
 const u={id:d.id,partyId:d.partyId,policyId:d.policyId,version:1,expectedRevision:1,decision:'approve',reason:'Authorized'};
 await assert.rejects(()=>run('discount-decide',u,ctx),/SELF_APPROVAL/);await assert.rejects(()=>run('discount-decide',u,{...other,capabilities:['documents']}),/FORBIDDEN/);
 assert.equal(s.documents.some(x=>x.id===d.id),false);await run('discount-decide',u,other);
 const q=s.documents.find(x=>x.id===d.id);assert.equal(q.totalMinor,'2250');assert.equal(q.discountRef.grossMinor,'2500');assert.equal(q.discountRef.approvedBy,'b');
});

await check('temporal organization scopes a review to current authorized ancestor',async()=>{
 await publish('org-assignment','organization-assignments',{planId:'org-plan',planVersion:1,assignments:[{id:'a1',actorId:'a',profile:'commercial',unitId:'unit',start:'2026-12-01T00:00:00.000Z',end:null},{id:'a2',actorId:'b',profile:'supervisor',unitId:'root',start:'2026-12-01T00:00:00.000Z',end:'2026-12-07T00:00:00.000Z'}]});
 const roster=[{actorId:'a',profile:'commercial'},{actorId:'b',profile:'supervisor'}];
 const admin={...ctx,eligibleLearners:roster};
 assert.equal((await run('organization-active-read',{policyId:'org-assignment',version:1,asOf:now},admin)).assignments.length,2);
 const v={mode:'score',subjectId:'a',subjectProfile:'commercial',reviewerId:'b',reviewerProfile:'supervisor',weights:{results:10000},metrics:null,maxPeriodDays:7,organization:{id:'org-assignment',version:1}};
 await publish('scoped-score','staff-review',v);
 const author={...ctx,accessMode:'scoped',eligibleLearners:roster,capabilities:['commercial']},reviewer={...author,actorId:'b',capabilities:['supervisor']};
 assert.ok(businessView(s,author).availablePolicies.some(x=>x.id==='scoped-score'));assert.ok(!businessView(s,{...reviewer,now:'2026-12-07T00:00:00.000Z'}).availablePolicies.some(x=>x.id==='scoped-score'));
});
await check('D01 matrix reporting uses primary roster and conserves weight without IAM changes',async()=>{
 const admin={...ctx,accessMode:'scoped',eligibleLearners:[{actorId:'a',profile:'commercial'}]};
 await publish('matrix-plan','organization-plan',{nodes:[{id:'matrix-root',parentId:null,label:'Root'},{id:'matrix-unit',parentId:'matrix-root',label:'Unit'}],delegations:[]});
 await publish('matrix-assignment','organization-assignments',{planId:'matrix-plan',planVersion:1,assignments:[{id:'matrix-a',actorId:'a',profile:'commercial',unitId:'matrix-root',start,end:null}]});
 const value={assignmentsId:'matrix-assignment',assignmentsVersion:1,links:[{id:'secondary',actorId:'a',unitId:'matrix-unit',start,end:null,weightBps:2500}]};
 await publish('matrix','organization-matrix',value);const d={policyId:'matrix',version:1,asOf:now},r=await run('organization-matrix-read',d,admin);
 assert.equal(r.rows[0].primary.weightBps,7500);assert.equal(r.rows[0].secondary[0].weightBps,2500);
 await assert.rejects(()=>run('organization-matrix-read',d,{...admin,capabilities:['commercial']}),/FORBIDDEN/);
 await assert.rejects(()=>run('organization-matrix-read',d,{...admin,eligibleLearners:[]}),/CONFIGURATION_REQUIRED/);
 await assert.rejects(()=>run('policy-save',{id:'bad-matrix',kind:'organization-matrix',version:1,value:{...value,links:[...value.links,{...value.links[0],id:'overlap'}]}}),/INVALID_INPUT/);
});
await check('matrix capacity preserves exact totals across direct units and blocks missing coverage',async()=>{
 const admin={...ctx,accessMode:'scoped',eligibleLearners:[{actorId:'a',profile:'commercial'}]};
 await publish('matrix-cap','capacity-allocation',{assignmentsId:'matrix-assignment',assignmentsVersion:1,rootId:'matrix-root',productId:'P',periodStart:start,periodEnd:end,members:[{actorId:'a',plannedMinutes:100,absenceMinutes:0,potentialBps:10000}]});
 const d={policyId:'matrix-cap',version:1,matrixId:'matrix',matrixVersion:1,total:'11'};
 const r=await run('matrix-capacity-simulate',d,admin);assert.deepEqual(r.units.map(x=>x.target),['8','3']);assert.equal(r.total,'11');
 await assert.rejects(()=>run('matrix-capacity-simulate',d,{...admin,eligibleLearners:[]}),/CONFIGURATION_REQUIRED/);
});
await check('recurring revenue requires complete scoped source with exact annual normalization',async()=>{
 await publish('rr-revenue','recurring-revenue',{productId:'P',currency:'XAF',maxAgeMinutes:60});
 const finance={...ctx,accessMode:'scoped',capabilities:['finance-estimate']},d={policyId:'rr-revenue',version:1,asOf:now};
 const rows=[{subscriptionId:'monthly',revision:1,status:'ACTIVE_RECURRING',recurringNetMinor:'100',intervalMonths:1,effectiveFrom:start,effectiveUntil:null},{subscriptionId:'annual',revision:1,status:'ACTIVE_RECURRING',recurringNetMinor:'1001',intervalMonths:12,effectiveFrom:start,effectiveUntil:null}];
 const snapshot={status:'OK',tenantId:'A',workspaceId:'W',actorId:'a',productId:'P',currency:'XAF',asOf:now,observedAt:now,coverageId:'coverage',complete:true,consistency:'REPEATABLE_READ',subscriptions:rows};
 const read=async()=>snapshot;
 const r=await run('recurring-revenue-read',d,finance,{recurringRevenue:read});assert.equal(r.arrMinor,'2201');assert.equal(r.mrrMinorFloor,'183');assert.equal(r.mrrRemainderTwelfths,5);
 for(const patch of [{complete:false},{tenantId:'B'},{subscriptions:[rows[0],rows[0]]},{subscriptions:[{...rows[0],intervalMonths:5}]}])assert.equal((await run('recurring-revenue-read',d,finance,{recurringRevenue:async()=>({...snapshot,...patch})})).status,'DATA_UNAVAILABLE');
 assert.equal((await run('recurring-revenue-read',d,finance)).status,'DATA_UNAVAILABLE');
 await assert.rejects(()=>run('recurring-revenue-read',d,{...finance,capabilities:['crm']},{recurringRevenue:read}),/FORBIDDEN/);
});

await check('reviewed declared cost joins only matching scoped sales projection, no official accounting claim',async()=>{
 const finance={...ctx,accessMode:'scoped',capabilities:['finance-estimate','finance-approve']},reviewer={...finance,actorId:'b'};
 const d={id:'cost1',commercialId:'alice',productId:'P',currency:'XAF',periodStart:start,periodEnd:end,costMinor:'500',evidenceRef:'declared-cost-proof'};
 await run('cost-propose',d,finance);
 const decision={id:d.id,expectedRevision:1,decision:'approve',reason:'Reviewed declaration'};
 await assert.rejects(()=>run('cost-decide',decision,finance),/SELF_APPROVAL/);
 await run('cost-decide',decision,reviewer);
 const q={id:d.id,asOf:now,knownAt:now},r=await run('margin-read',q,finance,{project});
 assert.equal(r.marginMinor,'1500');assert.equal(r.marginBps,'7500');assert.equal(r.classification,'CONFIRMED_SALES_MINUS_REVIEWED_DECLARED_COST_NOT_ACCOUNTING_MARGIN');
 assert.equal((await run('margin-read',q,finance,{project:async()=>({...await project(),tenantId:'other'})})).status,'DATA_UNAVAILABLE');
 assert.equal((await run('margin-read',q,finance)).status,'DATA_UNAVAILABLE');
 await assert.rejects(()=>run('cost-propose',{...d,id:'cost2'},finance),/ALREADY_EXISTS/);
});
await check('D01 configuration bundle roundtrip is atomic, draft-only and independently approved',async()=>{
 const admin={...ctx,accessMode:'scoped'},r=await run('configuration-bundle-export',{ids:['matrix','crm-cat']},admin);
 assert.equal(r.bundle.policies.length,2);const bundle=structuredClone(r.bundle);bundle.policies.forEach(x=>x.id='copy-'+x.id);
 const invalid=structuredClone(bundle);invalid.policies[1].value={};
 await assert.rejects(()=>run('configuration-bundle-import',{bundle:invalid},admin),/INVALID_INPUT/);
 assert.ok(!s.policies.some(x=>x.id==='copy-matrix'));
 assert.equal((await run('configuration-bundle-import',{bundle},admin)).count,2);
 assert.equal(s.policies.find(x=>x.id==='copy-matrix').status,'draft');
 await assert.rejects(()=>run('policy-publish',{id:'copy-matrix',version:1},admin),/SELF_APPROVAL/);
 const dangling=structuredClone(bundle);dangling.policies=[{...dangling.policies[0],id:'unresolved-matrix',value:{...dangling.policies[0].value,assignmentsId:'missing-assignment'}}];
 await run('configuration-bundle-import',{bundle:dangling},admin);
 await assert.rejects(()=>run('policy-publish',{id:'unresolved-matrix',version:1},{...admin,actorId:'b'}),/CONFIGURATION_REQUIRED/);
 assert.equal((await run('policy-publish',{id:'copy-matrix',version:1},{...admin,actorId:'b'})).status,'PUBLISHED');
 await assert.rejects(()=>run('configuration-bundle-import',{bundle},admin),/ALREADY_EXISTS/);
});

await check('contract recurrence anchors month end without payment or invoice',async()=>{
 await publish('recurrence','contract-recurrence',{intervalMonths:1,maxOccurrences:12});
 const d={id:'rec-contract',partyId:'org',kind:'contract',version:1,title:'Contract',currency:'XAF',lines:[{label:'Service',quantity:1,unitMinor:'500'}]};
 await run('document-draft',d);await run('document-issue',{id:d.id,version:1});const q={id:'schedule',documentId:d.id,documentVersion:1,policyId:'recurrence',version:1,anchor:'2026-12-31T00:00:00.000Z',count:4};
 await run('contract-schedule-create',q);const r=s.contractSchedules[0];assert.deepEqual(r.occurrences.map(x=>x.at.slice(0,10)),['2026-12-31','2027-01-31','2027-02-28','2027-03-31']);assert.equal(r.classification,'CONTRACTUAL_FORECAST_NOT_INVOICE_OR_PAYMENT');
 const scoped={...ctx,accessMode:'scoped',objectGrants:[{partyId:'org',capability:'documents'}]},range={from:'2026-12-01T00:00:00.000Z',until:'2027-04-01T00:00:00.000Z',currency:'XAF'};
 const forecast=await run('contract-revenue-read',range,scoped);assert.equal(forecast.totalMinor,'2000');assert.equal(forecast.occurrences,4);assert.equal((await run('contract-revenue-read',range,{...scoped,objectGrants:[]})).totalMinor,'0');
 await assert.rejects(()=>run('contract-schedule-create',{...q,id:'duplicate'}),/ALREADY_EXISTS/);
});
await check('restore policy is new draft and requires independent publication',async()=>{
 await run('policy-save',{id:'recurrence',kind:'contract-recurrence',version:2,value:{intervalMonths:3,maxOccurrences:12}});await run('policy-publish',{id:'recurrence',version:2},other);
 await run('policy-restore-draft',{id:'recurrence',sourceVersion:1,newVersion:3,reason:'Restore monthly'});const p=s.policies.find(x=>x.id==='recurrence'&&x.version===3);assert.equal(p.status,'draft');assert.equal(p.value.intervalMonths,1);assert.equal(p.restoredFrom,1);
 await assert.rejects(()=>run('policy-publish',{id:'recurrence',version:3}),/SELF_APPROVAL/);await run('policy-publish',{id:'recurrence',version:3},other);assert.equal(s.policies.find(x=>x.id==='recurrence'&&x.version===1).value.intervalMonths,1);
});

await check('CRM multisite and relations require access to both endpoints',async()=>{
 await publish('relationships','relationship-catalogue',{siteKinds:[{id:'branch',label:'Branch'}],relationKinds:[{id:'partner',label:'Partner'}]});
 const owner={...ctx,accessMode:'scoped',capabilities:['crm'],eligibleOwners:['a','b']},outsider={...owner,actorId:'b'};
 await run('party-create',{id:'site-owner',kind:'organization',name:'Owner',sourceRef:null},owner);
 await run('party-create',{id:'related-client',kind:'organization',name:'Related',sourceRef:null},outsider);
 const d={id:'site-1',partyId:'site-owner',policyId:'relationships',version:1,kindId:'branch',label:'Branch',address:'Synthetic address',expectedRevision:0,active:true};
 await run('site-save',d,owner);await assert.rejects(()=>run('site-save',{...d,expectedRevision:1},outsider),/FORBIDDEN/);
 const l={id:'rel-1',partyId:d.partyId,relatedPartyId:'related-client',policyId:d.policyId,version:1,kindId:'partner',expectedRevision:0,active:true,reason:'Review'};
 await assert.rejects(()=>run('relation-save',l,owner),/FORBIDDEN/);
 const granted={...owner,objectGrants:[{partyId:l.relatedPartyId,capability:'crm'}]};await run('relation-save',l,granted,{},'rel-once');
 assert.equal(businessView(s,owner).partyRelations.length,0);assert.equal(businessView(s,granted).partyRelations.length,1);
 await assert.rejects(()=>run('relation-save',l,owner,{},'rel-once'),/FORBIDDEN/);
 assert.equal((await run('party-timeline',{partyId:d.partyId},granted)).sites[0].id,d.id);
});
await check('scoped CSV import is atomic and export protects denied rows and formulas',async()=>{
 const c={...ctx,accessMode:'scoped',capabilities:['crm'],eligibleOwners:['a','b']};
 const csv='id,kind,name,sourceRef\r\nimport-a,organization,"A, Ltd",source-a\r\nimport-b,person,=FORMULA,\r\n';
 const d={csv};assert.equal((await run('crm-import',d,c,{},'csv-import')).count,2);
 assert.equal((await run('crm-import',d,c,{},'csv-import')).replayed,true);
 await assert.rejects(()=>run('crm-import',{csv:'id,kind,name,sourceRef\nnew-c,person,New,\nimport-a,person,Duplicate,\n'},c),/ALREADY_EXISTS/);assert.equal(s.parties.some(x=>x.id==='new-c'),false);
 const e=await run('crm-export',{afterId:null,limit:100},c);assert.ok(e.csv.includes("'=FORMULA"));assert.ok(e.csv.includes('"A, Ltd"'));assert.ok(!e.csv.includes('related-client'));
 const admin={...c,capabilities:['crm','portfolio-admin']};await run('portfolio-transfer',{partyId:'import-a',expectedRevision:1,actorId:'b',reason:'Transfer'},admin);
 await assert.rejects(()=>run('crm-import',d,c,{},'csv-import'),/FORBIDDEN/);
});
await check('configuration preview compares draft and published without mutation',async()=>{
 await run('policy-save',{id:'relationships',kind:'relationship-catalogue',version:2,value:{siteKinds:[{id:'branch',label:'New label'}],relationKinds:[{id:'partner',label:'Partner'}]}});
 const d={id:'relationships',version:2},r=await run('policy-preview',d);assert.equal(r.classification,'SCHEMA_DIFF_ONLY_NO_EFFECT_SIMULATION');assert.deepEqual(r.changes.map(x=>x.key),['siteKinds']);
 assert.equal(s.policies.find(x=>x.id===d.id&&x.version===2).status,'draft');await assert.rejects(()=>run('policy-preview',d,{...ctx,capabilities:['crm']}),/FORBIDDEN/);
});

await check('field source report uses trusted actor and period and never invents zero',async()=>{
 await publish('field-source','field-source-report',{productId:'P',formId:'report',formVersion:1,maxDays:7});
 const d={policyId:'field-source',version:1,periodStart:'2026-12-05T00:00:00.000Z',periodEnd:now};
 const read=async(c,q)=>({status:'OK',tenantId:c.tenantId,actorId:c.actorId,...q,count:'2'});
 const r=await run('field-source-read',d,ctx,{collectEvidence:read});assert.equal(r.count,'2');assert.equal(r.classification,'ACCEPTED_SMART_COLLECT_DECLARATIONS_ONLY');
 assert.equal((await run('field-source-read',d,ctx,{collectEvidence:async(c,q)=>({...await read(c,q),actorId:'other'})})).status,'DATA_UNAVAILABLE');
 assert.equal((await run('field-source-read',d,ctx,{collectEvidence:async(c,q)=>({...await read(c,q),count:'0'})})).status,'DATA_UNAVAILABLE');
 await assert.rejects(()=>run('field-source-read',{...d,actorId:'other'},ctx,{collectEvidence:read}),/INVALID_INPUT/);
});
await check('source score uses authorized KPI previews and configured normalization',async()=>{
 await publish('source-score','score-source-preview',{kpiId:'layout-kpi',kpiVersion:1,criteria:[{metricId:'a',weightBps:10000,fullScoreAtBps:8000}]});
 const d={policyId:'source-score',version:1,asOf:now},preview=async()=>({code:200,body:{status:'PREVIEW',policyId:'target',policyVersion:1,calculation:{status:'OK',achievementBps:'6000',met:false,remaining:4}}});
 const r=await run('score-source-read',d,ctx,{preview});assert.equal(r.scoreBps,'7500');assert.equal(r.consistency,'INDEPENDENT_PREVIEWS');
 assert.equal((await run('score-source-read',d,ctx,{preview:async()=>({code:403})})).status,'FORBIDDEN');
 assert.equal((await run('score-source-read',d,ctx,{})).status,'DATA_UNAVAILABLE');
 await assert.rejects(()=>run('score-source-read',d,other,{preview}),/FORBIDDEN/);
});

await check('field source is persisted on submitted report and independent acceptance requires binding',async()=>{
 const v={mode:'field',subjectId:'a',subjectProfile:'commercial',reviewerId:'b',reviewerProfile:'supervisor',weights:null,metrics:['visits'],maxPeriodDays:7};await publish('bound-field','staff-review',v);
 await publish('field-binding','staff-evidence-binding',{reviewPolicyId:'bound-field',reviewVersion:1,sourcePolicyId:'field-source',sourceVersion:1,mode:'field',required:true});
 const roster=[{actorId:'a',profile:'commercial'},{actorId:'b',profile:'supervisor'}],author={...ctx,accessMode:'scoped',eligibleLearners:roster,capabilities:['commercial']},reviewer={...author,actorId:'b',capabilities:['supervisor']};
 const d={id:'bound-report',policyId:'bound-field',version:1,periodStart:'2026-12-03T00:00:00.000Z',periodEnd:'2026-12-04T00:00:00.000Z',values:{visits:3},evidenceRef:'declared-evidence'};
 await run('staff-review-submit',d,author);
 const accept={id:d.id,policyId:d.policyId,version:1,expectedRevision:1,decision:'accept',reason:'Reviewed'};
 await assert.rejects(()=>run('staff-review-decide',accept,reviewer),/DATA_UNAVAILABLE/);
 const a={id:d.id,policyId:d.policyId,version:1,expectedRevision:1,bindingId:'field-binding',bindingVersion:1};
 const ports={collectEvidence:async(c,q)=>({status:'OK',tenantId:c.tenantId,actorId:c.actorId,...q,count:'2'})};
 await assert.rejects(()=>run('staff-review-attach-source',a,reviewer,ports),/FORBIDDEN/);
 await run('staff-review-attach-source',a,author,ports,'attach-field');
 assert.equal((await run('staff-review-attach-source',a,author,ports,'attach-field')).replayed,true);
 await run('staff-review-decide',{...accept,expectedRevision:2,decision:'return'},reviewer);
 await run('staff-review-resubmit',{id:d.id,policyId:d.policyId,version:1,expectedRevision:3,values:{visits:2},evidenceRef:'corrected-evidence'},author);
 assert.equal(s.staffReviews.find(x=>x.id===d.id).sourceEvidence,undefined);
 await assert.rejects(()=>run('staff-review-decide',{...accept,expectedRevision:4},reviewer),/DATA_UNAVAILABLE/);
 await run('staff-review-attach-source',{...a,expectedRevision:4},author,ports);
 await run('staff-review-decide',{...accept,expectedRevision:5},reviewer);
 const row=businessView(s,reviewer).staffReviews.find(x=>x.id===d.id);assert.equal(row.sourceEvidence.observation.count,'2');assert.equal(row.status,'accepted');assert.equal(row.history.find(x=>x.decision==='resubmit').previous.sourceEvidence.observation.count,'2');
});
await check('KPI observation attaches to scorecard without replacing declared score or claiming certification',async()=>{
 await publish('bound-score','staff-review',{mode:'score',subjectId:'a',subjectProfile:'commercial',reviewerId:'b',reviewerProfile:'supervisor',weights:{results:10000},metrics:null,maxPeriodDays:7});
 await publish('score-binding','staff-evidence-binding',{reviewPolicyId:'bound-score',reviewVersion:1,sourcePolicyId:'source-score',sourceVersion:1,mode:'score',required:true});
 const roster=[{actorId:'a',profile:'commercial'},{actorId:'b',profile:'supervisor'}],author={...ctx,accessMode:'scoped',eligibleLearners:roster,capabilities:['commercial']},reviewer={...author,actorId:'b',capabilities:['supervisor']};
 const d={id:'bound-scorecard',policyId:'bound-score',version:1,periodStart:'2026-10-25T00:00:00.000Z',periodEnd:'2026-10-31T00:00:00.000Z',values:{results:8000},evidenceRef:'self-assessment'};
 await run('staff-review-submit',d,author);const a={id:d.id,policyId:d.policyId,version:1,expectedRevision:1,bindingId:'score-binding',bindingVersion:1};
 const ports={preview:async()=>({code:200,body:{status:'PREVIEW',policyId:'target',policyVersion:1,calculation:{status:'OK',achievementBps:'6000',met:false,remaining:4}}})};
 await run('staff-review-attach-source',a,author,ports);await run('staff-review-decide',{id:d.id,policyId:d.policyId,version:1,expectedRevision:2,decision:'accept',reason:'Compared observations'},reviewer);
 const row=businessView(s,reviewer).staffReviews.find(x=>x.id===d.id);assert.equal(row.scoreBps,'8000');assert.equal(row.sourceEvidence.observation.scoreBps,'7500');assert.equal(row.sourceEvidence.observation.consistency,'INDEPENDENT_PREVIEWS');assert.equal(row.classification,'DECLARED_ASSESSMENT_NO_HR_DECISION');
});

await check('opportunity enrichment reuses native stage and refuses stale or revoked source',async()=>{
 await publish('opp-details','opportunity-enrichment',{productId:'P',currency:'XAF',stageProbabilities:[{stageId:'qualified',probabilityBps:5000,terminal:false},{stageId:'lost',probabilityBps:0,terminal:true}],lossReasons:['budget'],maxHorizonDays:90});
 const source={status:'OK',tenantId:'A',actorId:'a',prospectId:'native-1',sourceEventId:'event-1',productId:'P',opportunityId:'native-opp',stageId:'qualified',revision:2};
 const ports={opportunity:async()=>source},q={partyId:'native-party',opportunityId:'native-opp',policyId:'opp-details',version:1};
 const d={...q,expectedRevision:0,expectedNativeRevision:2,amountMinor:'1001',expectedCloseAt:'2026-12-31T00:00:00.000Z',nextStep:'Follow up',lossReason:null};
 await assert.rejects(()=>run('opportunity-detail-save',{...d,expectedNativeRevision:1},ctx,ports),/STALE_REVISION/);
 await run('opportunity-detail-save',d,ctx,ports,'opp-details-save');
 assert.equal((await run('opportunity-detail-read',q,ctx,ports)).weightedMinor,'501');
 const stale=await run('opportunity-detail-read',q,ctx,{opportunity:async()=>({...source,stageId:'lost',revision:3})});assert.equal(stale.details.stale,true);assert.equal(stale.weightedMinor,null);
 await assert.rejects(()=>run('opportunity-detail-save',d,ctx,{opportunity:async()=>({status:'FORBIDDEN'})},'opp-details-save'),/FORBIDDEN/);
 await assert.rejects(()=>run('opportunity-detail-read',q,{...ctx,accessMode:'scoped',objectGrants:[]},ports),/FORBIDDEN/);
});

await check('tax quote uses published catalogue rates and draft simulation cannot issue',async()=>{
 const value={catalogueId:'products',catalogueVersion:1,rates:[{itemId:'service',rateBps:1250,label:'Synthetic tax'}]};
 await run('policy-save',{id:'quote-tax-test',kind:'quote-tax',version:1,value});
 const d={partyId:'org',policyId:'quote-tax-test',version:1,items:[{itemId:'service',quantity:2}]};
 const estimate=await run('tax-quote-preview',d);assert.equal(estimate.netMinor,'2500');assert.equal(estimate.taxMinor,'313');assert.equal(estimate.totalMinor,'2813');assert.equal(estimate.configurationStatus,'draft');
 await assert.rejects(()=>run('tax-quote-preview',d,{...ctx,capabilities:['documents']}),/FORBIDDEN/);
 await assert.rejects(()=>run('tax-quote-create',{...d,id:'tax-draft',title:'Tax quote'}),/CONFIGURATION_REQUIRED/);
 await run('policy-publish',{id:d.policyId,version:1},other);
 const r=await run('tax-quote-create',{...d,id:'tax-draft',title:'Tax quote'});assert.equal(r.totalMinor,'2813');assert.equal(r.classification,'CONFIGURED_TAX_ESTIMATE_NOT_OFFICIAL_INVOICE');
 assert.equal(s.documents.find(x=>x.id==='tax-draft').lines[1].unitMinor,'313');
 await assert.rejects(()=>run('tax-quote-preview',{...d,items:[{itemId:'service',quantity:2,rateBps:0}]}),/INVALID_INPUT/);
});
await check('privacy request requires independent scoped review, no automatic data mutation',async()=>{
 const out=applyPortalCommand(s,{partyId:'org',actorId:'client',now},{requestId:'privacy-domain',action:'portal-data-request',data:{category:'correction'}});s=out.state;
 const support={...ctx,accessMode:'scoped',capabilities:['support','privacy-review'],objectGrants:[{partyId:'org',capability:'support'},{partyId:'org',capability:'privacy-review'}]},reviewer={...support,actorId:'b',capabilities:['privacy-review'],objectGrants:[{partyId:'org',capability:'privacy-review'}]};
 await assert.rejects(()=>run('portal-request-close',{partyId:'org',id:'privacy-domain',body:'Closed'},support),/FORBIDDEN/);
 const d={partyId:'org',id:'privacy-domain',expectedRevision:0,outcome:'fulfilled',evidenceRef:'declared-handling',customerMessage:'Request handled by authorized team'};
 await run('privacy-propose',d,support);
 const r={partyId:d.partyId,id:d.id,expectedRevision:1,decision:'accept',reason:'Reviewed'};
 await assert.rejects(()=>run('privacy-decide',r,support),/SELF_APPROVAL/);await assert.rejects(()=>run('privacy-decide',r,{...reviewer,objectGrants:[]}),/FORBIDDEN/);
 const before=JSON.stringify(s.parties);await run('privacy-decide',r,reviewer,{},'privacy-accepted');assert.equal(JSON.stringify(s.parties),before);
 assert.equal(s.portalRequests.find(x=>x.id===d.id).status,'closed');assert.equal(businessView(s,reviewer).privacyCases.find(x=>x.id===d.id).proposal.status,'accepted');
 await assert.rejects(()=>run('privacy-decide',r,{...reviewer,objectGrants:[]},{},'privacy-accepted'),/FORBIDDEN/);
 const v=applyPortalCommand(s,{partyId:'org',actorId:'client',now},null).result;assert.equal(v.requests.find(x=>x.id===d.id).replies[0].body,d.customerMessage);assert.ok(!JSON.stringify(v).includes('declared-handling'));
});

await check('local privacy copy is produced, reviewed, digest-bound and fails closed on scope or change',async()=>{
 const portal={partyId:'org',actorId:'client',now},request={requestId:'local-export',action:'portal-data-request',data:{category:'portability'}};
 s=applyPortalCommand(s,portal,request).state;
 const support={...ctx,accessMode:'scoped',capabilities:['support','privacy-review'],objectGrants:[{partyId:'org',capability:'support'},{partyId:'org',capability:'privacy-review'}]},reviewer={...support,actorId:'b',capabilities:['privacy-review'],objectGrants:[{partyId:'org',capability:'privacy-review'}]};
 const read={requestId:'local-read',action:'portal-data-export',data:{id:'local-export'}};
 assert.throws(()=>applyPortalCommand(s,portal,read),/FORBIDDEN/);
 await run('privacy-prepare-export',{partyId:'org',id:'local-export',expectedRevision:0},support);
 const d={partyId:'org',id:'local-export',expectedRevision:1,decision:'accept',reason:'Reviewed local copy'};
 await assert.rejects(()=>run('privacy-decide',d,support),/SELF_APPROVAL/);
 const before=structuredClone(s);s.parties.find(x=>x.id==='org').name='Changed';
 await assert.rejects(()=>run('privacy-decide',d,reviewer),/STALE_REVISION/);s=before;
 await run('privacy-decide',d,reviewer);
 const r=applyPortalCommand(s,portal,read).result;assert.equal(r.status,'OK');assert.equal(r.classification,'LOCAL_PORTAL_COPY_NOT_EXHAUSTIVE');assert.equal(r.data.customer.id,'org');assert.equal(r.digest.length,64);
 assert.ok(!Object.hasOwn(r.data,'notes'));assert.ok(!Object.hasOwn(r.data,'kycCases'));assert.ok(!Object.hasOwn(r.data,'contacts'));
 assert.throws(()=>applyPortalCommand(s,{...portal,partyId:'missing'},read),/FORBIDDEN/);
 const altered=structuredClone(s);altered.parties.find(x=>x.id==='org').name='Changed after approval';assert.throws(()=>applyPortalCommand(altered,portal,read),/STALE_REVISION/);
 assert.equal(applyPortalCommand(altered,portal,null).result.requests.find(x=>x.id==='local-export').localExportAvailable,false);
 assert.equal(applyPortalCommand(s,portal,null).result.requests.find(x=>x.id==='local-export').localExportAvailable,true);
});

await check('invoice observation requires complete matching source and reconciled amounts',async()=>{
 await publish('invoice-observation','invoice-source',{productId:'P',currency:'XAF',maxAgeMinutes:60});
 const doc={...ctx,accessMode:'scoped',capabilities:['documents'],objectGrants:[{partyId:'org',capability:'documents'}]},q={partyId:'org',policyId:'invoice-observation',version:1,from:start,until:end};
 const source=async(c,q)=>({status:'OK',tenantId:c.tenantId,workspaceId:c.workspaceId,actorId:c.actorId,...q,observedAt:now,coverageId:'source-invoices',complete:true,invoices:[{invoiceId:'invoice1',number:'F-1',issuedAt:start,netMinor:'100',taxMinor:'19',totalMinor:'119',status:'ISSUED_CURRENT'}]});
 const r=await run('invoice-source-read',q,doc,{invoiceSource:source});assert.equal(r.totalMinor,'119');
 assert.equal((await run('invoice-source-read',q,doc)).status,'DATA_UNAVAILABLE');
 assert.equal((await run('invoice-source-read',q,doc,{invoiceSource:async(c,q)=>({...await source(c,q),complete:false})})).status,'DATA_UNAVAILABLE');
 await assert.rejects(()=>run('invoice-source-read',q,{...doc,objectGrants:[]},{invoiceSource:source}),/FORBIDDEN/);
});
await check('KYC source-required fails closed and bounds validity by trusted evidence',async()=>{
 const policy={productId:'P-SOURCE',requiredEvidence:[{id:'identity',label:'Identity reference'}],validDays:30,verificationMode:'source-required'};
 await publish('kyc-source','kyc-checklist',policy);
 const submitter={...ctx,accessMode:'scoped',capabilities:['kyc-submit','kyc-review'],objectGrants:[{partyId:'org',capability:'kyc-submit'},{partyId:'org',capability:'kyc-review'}]},reviewer={...submitter,actorId:'b',capabilities:['kyc-review'],objectGrants:[{partyId:'org',capability:'kyc-review'}]};
 const d={id:'kyc-source-case',partyId:'org',policyId:'kyc-source',version:1,evidence:[{kindId:'identity',referenceId:'source-reference'}]};await run('kyc-submit',d,submitter);
 const r={id:d.id,partyId:d.partyId,policyId:d.policyId,version:1,expectedRevision:1,decision:'approve',reason:'Reviewed'};
 await assert.rejects(()=>run('kyc-review',r,reviewer),/DATA_UNAVAILABLE/);
 const verify=async(c,q)=>({status:'VERIFIED',tenantId:c.tenantId,workspaceId:c.workspaceId,...q,attestationId:'synthetic-attestation',verifiedAt:now,validUntil:'2026-12-08T00:00:00.000Z'});
 await assert.rejects(()=>run('kyc-review',r,submitter,{kycEvidence:verify}),/SELF_APPROVAL/);
 await assert.rejects(()=>run('kyc-review',r,reviewer,{kycEvidence:async(c,q)=>({...await verify(c,q),partyId:'wrong'})}),/DATA_UNAVAILABLE/);
 await assert.rejects(()=>run('kyc-review',r,reviewer,{kycEvidence:async(c,q)=>({...await verify(c,q),validUntil:now})}),/DATA_UNAVAILABLE/);
 await run('kyc-review',r,reviewer,{kycEvidence:verify});const row=businessView(s,reviewer).kycCases.find(x=>x.id===d.id);
 assert.equal(row.verificationClassification,'TRUSTED_SOURCE_ATTESTATION_OBSERVED');assert.equal(row.validUntil,'2026-12-08T00:00:00.000Z');assert.equal(row.sourceAttestations[0].attestationId,'synthetic-attestation');
 const q={id:d.id,partyId:d.partyId,policyId:d.policyId,version:1};
 assert.equal((await run('kyc-source-recheck',q,reviewer,{kycEvidence:verify})).status,'OK');
 assert.equal((await run('kyc-source-recheck',q,reviewer,{kycEvidence:async()=>({status:'REVOKED'})})).status,'DATA_UNAVAILABLE');
 assert.equal((await run('kyc-source-recheck',q,{...reviewer,now:row.validUntil},{kycEvidence:verify})).status,'EXPIRED');assert.equal(businessView(s,{...reviewer,now:row.validUntil}).kycCases.find(x=>x.id===d.id).effectiveStatus,'expired');
});

await check('organization projection checks temporal assignments against authorized source cohort',async()=>{
 await publish('org-projection','organization-projection',{assignmentsId:'org-assignment',assignmentsVersion:1,rootId:'root',productId:'P',profile:'supervisor'});
 const roster=[{actorId:'a',profile:'commercial'},{actorId:'b',profile:'supervisor'}],supervisor={...other,accessMode:'scoped',capabilities:['supervisor'],eligibleLearners:roster};
 const row=(kind,id,parentId)=>({kind,id,parentId,actual:'2',target:'10',coverageId:'cover',calculation:{policy:{tenantId:'A',scope:{productId:'P',[kind==='unit'?'unitId':'assignmentId']:id}}}});
 const source={status:'OK',rootId:'root',asOf:now,knownAt:now,periodStart:'2026-12-01T00:00:00.000Z',periodEnd:now,consistency:'REPEATABLE_READ',metric:'net_count',currency:'XAF',cohortVersion:1,rows:[row('unit','root',null),row('unit','unit','root'),row('personal','a','unit')]};
 const d={policyId:'org-projection',version:1,asOf:now},ports={cascade:async()=>source};
 const r=await run('organization-projection-read',d,supervisor,ports);assert.equal(r.status,'OK');assert.equal(r.commercials,1);
 assert.equal((await run('organization-projection-read',d,supervisor,{cascade:async()=>({...source,rows:source.rows.slice(0,2)})})).status,'ALLOCATION_MISMATCH');
 assert.equal((await run('organization-projection-read',d,supervisor,{cascade:async()=>({status:'FORBIDDEN'})})).status,'FORBIDDEN');
 await assert.rejects(()=>run('organization-projection-read',d,{...supervisor,now:'2026-12-07T00:00:00.000Z'},ports),/FORBIDDEN/);
});

await check('pipeline forecast sums only enriched authorized current open opportunities',async()=>{
 const c={...ctx,accessMode:'scoped',capabilities:['crm'],objectGrants:[{partyId:'native-party',capability:'crm'}]};
 const source={status:'OK',tenantId:'A',actorId:'a',prospectId:'native-1',sourceEventId:'event-1',productId:'P',opportunityId:'native-opp',stageId:'qualified',revision:2};
 const d={policyId:'opp-details',version:1,throughExclusive:'2027-01-01T00:00:00.000Z'},ports={opportunity:async()=>source};
 const r=await run('pipeline-forecast',d,c,ports);assert.equal(r.grossMinor,'1001');assert.equal(r.weightedMinor,'501');assert.equal(r.openCount,1);assert.equal(r.consistency,'INDEPENDENT_SOURCE_READS');
 assert.equal((await run('pipeline-forecast',d,c,{opportunity:async()=>({...source,revision:3})})).status,'DATA_UNAVAILABLE');
 assert.equal((await run('pipeline-forecast',d,c,{opportunity:async()=>({status:'FORBIDDEN'})})).status,'DATA_UNAVAILABLE');
 assert.equal((await run('pipeline-forecast',d,{...c,actorId:'b',objectGrants:[]},ports)).status,'DATA_UNAVAILABLE');
 await assert.rejects(()=>run('pipeline-forecast',d,ctx,ports),/FORBIDDEN/);
});
await check('native-atomic forecast refuses missing coverage and enrichment, never falls back',async()=>{
 const old=s.policies.find(x=>x.id==='opp-details'&&x.version===1);
 await publish('opp-atomic','opportunity-enrichment',{...old.value,coverageMode:'native-atomic-required'});
 const c={...ctx,accessMode:'scoped',capabilities:['crm'],objectGrants:[{partyId:'native-party',capability:'crm'}]};
 const source={status:'OK',tenantId:'A',actorId:'a',prospectId:'native-1',sourceEventId:'event-1',productId:'P',opportunityId:'native-opp',stageId:'qualified',revision:2};
 const d={policyId:'opp-atomic',version:1,throughExclusive:'2027-01-01T00:00:00.000Z'};
 let calls=0;const read=async()=>{calls++;return source};
 assert.equal((await run('pipeline-forecast',d,c,{opportunity:read})).reason,'ATOMIC_NATIVE_SOURCE_REQUIRED');
 read.snapshot=async()=>({status:'OK',tenantId:'A',actorId:'a',productId:'P',asOf:now,consistency:'REPEATABLE_READ_SINGLE_TRANSACTION',rows:[source]});
 assert.equal((await run('pipeline-forecast',d,c,{opportunity:read})).reason,'NATIVE_ENRICHMENT_INCOMPLETE');
 const row=s.opportunityDetails.find(x=>x.opportunityId==='native-opp');
 await run('opportunity-detail-save',{partyId:'native-party',opportunityId:'native-opp',policyId:'opp-atomic',version:1,expectedRevision:row.revision,expectedNativeRevision:2,amountMinor:'1001',expectedCloseAt:row.expectedCloseAt,nextStep:'Review',lossReason:null},c,{opportunity:read});
 calls=0;const result=await run('pipeline-forecast',d,c,{opportunity:read});assert.equal(result.status,'OK');assert.equal(result.weightedMinor,'501');assert.equal(result.coverage,'AUTHORIZED_NATIVE_ACTOR_PRODUCT_SCOPE');assert.equal(calls,0);
 read.snapshot=async()=>({status:'OK',tenantId:'A',actorId:'a',productId:'P',asOf:now,consistency:'REPEATABLE_READ_SINGLE_TRANSACTION',rows:[source,{...source,opportunityId:'missing-native'}]});
 assert.equal((await run('pipeline-forecast',d,c,{opportunity:read})).reason,'NATIVE_ENRICHMENT_INCOMPLETE');
});
await check('bounded formula studio validates units and simulates exact integer values without mutation',async()=>{
 const input=id=>({op:'input',id}),constant=value=>({op:'constant',value});
 const value={inputs:[{id:'amount',unit:'XAF'},{id:'rate',unit:'scalar'}],outputUnit:'XAF',rounding:'half_up',expression:{op:'div',left:{op:'mul',left:input('amount'),right:input('rate')},right:constant('10000')}};
 await run('policy-save',{id:'formula',kind:'formula-studio',version:1,value});
 const d={id:'formula',version:1,values:{amount:'1001',rate:'5000'}};
 const r=await run('formula-simulate',d);assert.equal(r.value,'501');assert.equal(r.configurationStatus,'draft');assert.equal(s.policies.find(x=>x.id==='formula').status,'draft');
 await assert.rejects(()=>run('formula-simulate',d,{...ctx,capabilities:['crm']}),/FORBIDDEN/);
 await assert.rejects(()=>run('formula-simulate',{...d,values:{amount:'1001'}},ctx),/INVALID_INPUT/);
 await assert.rejects(()=>run('policy-save',{id:'bad-formula',kind:'formula-studio',version:1,value:{...value,expression:{op:'add',left:input('amount'),right:input('rate')}}}),/INVALID_INPUT/);
 await assert.rejects(()=>run('policy-save',{id:'bad-op',kind:'formula-studio',version:1,value:{...value,expression:{op:'eval',left:input('amount'),right:input('rate')}}}),/INVALID_INPUT/);
 await run('policy-publish',{id:'formula',version:1},other);assert.equal((await run('formula-simulate',d)).configurationStatus,'published');
});

await check('published formula drives individual and aggregated forecast with exact provenance and no fallback',async()=>{
 const original=s.policies.find(x=>x.id==='opp-details'&&x.version===1);
 const policy={...original.value,forecastFormula:{id:'formula',version:1}};
 await publish('formula-pipeline','opportunity-enrichment',policy);
 const c={...ctx,accessMode:'scoped',capabilities:['crm'],objectGrants:[{partyId:'native-party',capability:'crm'}]};
 const source={status:'OK',tenantId:'A',actorId:'a',prospectId:'native-1',sourceEventId:'event-1',productId:'P',opportunityId:'native-opp',stageId:'qualified',revision:2},ports={opportunity:async()=>source};
 const row=s.opportunityDetails.find(x=>x.opportunityId==='native-opp');
 await run('opportunity-detail-save',{partyId:'native-party',opportunityId:'native-opp',policyId:'formula-pipeline',version:1,expectedRevision:row.revision,expectedNativeRevision:2,amountMinor:'1001',expectedCloseAt:row.expectedCloseAt,nextStep:'Review',lossReason:null},c,ports);
 const view={partyId:'native-party',opportunityId:'native-opp',policyId:'formula-pipeline',version:1},q={policyId:'formula-pipeline',version:1,throughExclusive:'2027-01-01T00:00:00.000Z'};
 const a=await run('opportunity-detail-read',view,c,ports),b=await run('pipeline-forecast',q,c,ports);
 assert.equal(a.weightedMinor,'501');assert.equal(b.weightedMinor,'501');assert.deepEqual(a.forecastFormula,{id:'formula',version:1});assert.deepEqual(b.forecastFormula,a.forecastFormula);
 const value=s.policies.find(x=>x.id==='formula'&&x.version===1).value;
 await run('policy-save',{id:'formula',kind:'formula-studio',version:2,value:{...value,rounding:'toward_zero'}});
 await run('policy-publish',{id:'formula',version:2},other);
 assert.equal((await run('opportunity-detail-read',view,c,ports)).reason,'FORECAST_FORMULA_UNAVAILABLE');
 assert.equal((await run('pipeline-forecast',q,c,ports)).reason,'FORECAST_FORMULA_UNAVAILABLE');
 await run('policy-save',{id:'formula-pipeline',kind:'opportunity-enrichment',version:2,value:{...policy,forecastFormula:{id:'formula',version:2}}});
 await run('policy-publish',{id:'formula-pipeline',version:2},other);
 const current=s.opportunityDetails.find(x=>x.opportunityId==='native-opp');
 await run('opportunity-detail-save',{partyId:'native-party',opportunityId:'native-opp',policyId:'formula-pipeline',version:2,expectedRevision:current.revision,expectedNativeRevision:2,amountMinor:'1001',expectedCloseAt:current.expectedCloseAt,nextStep:'Review',lossReason:null},c,ports);
 assert.equal((await run('pipeline-forecast',{...q,version:2},c,ports)).weightedMinor,'500');
});
await check('atomic score policy refuses independent fallback and retains canonical fact IDs',async()=>{
 await publish('atomic-score','score-source-preview',{kpiId:'layout-kpi',kpiVersion:1,criteria:[{metricId:'a',weightBps:10000,fullScoreAtBps:8000}],consistency:'atomic-required'});
 const d={policyId:'atomic-score',version:1,asOf:now},preview=async()=>({code:200,body:{status:'PREVIEW',policyId:'target',policyVersion:1,calculation:{status:'OK',achievementBps:'6000',met:false,remaining:4}}});
 assert.equal((await run('score-source-read',d,ctx,{preview})).status,'DATA_UNAVAILABLE');
 const atomicScore=async(c,q)=>({status:'OK',tenantId:c.tenantId,actorId:c.actorId,asOf:q.asOf,consistency:'SERIALIZABLE_SINGLE_TRANSACTION',rows:[{metricId:'a',response:await preview(),factIds:['coverage:synthetic','event:synthetic']}]});
 const r=await run('score-source-read',d,ctx,{atomicScore});assert.equal(r.scoreBps,'7500');assert.equal(r.consistency,'SERIALIZABLE_SINGLE_TRANSACTION');assert.equal(r.items[0].factIds.length,2);
 assert.equal((await run('score-source-read',d,ctx,{atomicScore:async(c,q)=>({...await atomicScore(c,q),actorId:'wrong'})})).status,'DATA_UNAVAILABLE');
 assert.equal((await run('score-source-read',d,ctx,{atomicScore:async()=>({status:'FORBIDDEN'})})).status,'FORBIDDEN');
});

await check('score source uses governed normalization formula and blocks obsolete formula versions',async()=>{
 const input=id=>({op:'input',id}),constant=value=>({op:'constant',value});
 const value={inputs:[{id:'achievement',unit:'bps'},{id:'threshold',unit:'scalar'}],outputUnit:'bps',rounding:'half_up',expression:{op:'div',left:{op:'mul',left:input('achievement'),right:constant('10000')},right:input('threshold')}};
 await publish('score-normalize','formula-studio',value);
 await publish('formula-score','score-source-preview',{kpiId:'layout-kpi',kpiVersion:1,criteria:[{metricId:'a',weightBps:10000,fullScoreAtBps:8000,normalizationFormula:{id:'score-normalize',version:1}}]});
 const q={policyId:'formula-score',version:1,asOf:now},ports={preview:async()=>({code:200,body:{status:'PREVIEW',policyId:'target',policyVersion:1,calculation:{status:'OK',achievementBps:'6000',met:false,remaining:4}}})};
 const a=await run('score-source-read',q,ctx,ports);assert.equal(a.scoreBps,'7500');assert.deepEqual(a.items[0].normalizationFormula,{id:'score-normalize',version:1});
 await run('policy-save',{id:'score-normalize',kind:'formula-studio',version:2,value:{...value,rounding:'toward_zero'}});
 await run('policy-publish',{id:'score-normalize',version:2},other);
 assert.equal((await run('score-source-read',q,ctx,ports)).reason,'SCORE_FORMULA_UNAVAILABLE');
});
await check('independent atomic score certification is required before accepting a configured scorecard',async()=>{
 await publish('cert-score','staff-review',{mode:'score',subjectId:'a',subjectProfile:'commercial',reviewerId:'b',reviewerProfile:'supervisor',weights:{results:10000},metrics:null,maxPeriodDays:7});
 await publish('cert-binding','staff-evidence-binding',{reviewPolicyId:'cert-score',reviewVersion:1,sourcePolicyId:'atomic-score',sourceVersion:1,mode:'score',required:true,certificationMode:'atomic-review-required'});
 const roster=[{actorId:'a',profile:'commercial'},{actorId:'b',profile:'supervisor'}],author={...ctx,accessMode:'scoped',eligibleLearners:roster,capabilities:['commercial']},reviewer={...author,actorId:'b',capabilities:['supervisor']};
 const d={id:'cert-scorecard',policyId:'cert-score',version:1,periodStart:'2026-09-01T00:00:00.000Z',periodEnd:'2026-09-02T00:00:00.000Z',values:{results:8000},evidenceRef:'declared'};
 await run('staff-review-submit',d,author);
 const atomicScore=async(c,q)=>({status:'OK',tenantId:c.tenantId,actorId:c.actorId,asOf:q.asOf,consistency:'SERIALIZABLE_SINGLE_TRANSACTION',rows:[{metricId:'a',response:{code:200,body:{status:'PREVIEW',policyId:'target',policyVersion:1,calculation:{status:'OK',achievementBps:'6000',met:false,remaining:4}}},factIds:['coverage:synthetic','event:synthetic']}]});
 const base={id:d.id,policyId:d.policyId,version:1};
 await run('staff-review-attach-source',{...base,expectedRevision:1,bindingId:'cert-binding',bindingVersion:1},author,{atomicScore});
 const accept={...base,expectedRevision:2,decision:'accept',reason:'Reviewed'};
 await assert.rejects(()=>run('staff-review-decide',accept,reviewer),/DATA_UNAVAILABLE/);
 const cert={...base,expectedRevision:2,sourceScoreBps:'7500',reason:'Compared historical source facts'};
 await assert.rejects(()=>run('staff-review-certify',cert,author),/FORBIDDEN/);
 await assert.rejects(()=>run('staff-review-certify',{...cert,sourceScoreBps:'8000'},reviewer),/DATA_UNAVAILABLE/);
 assert.equal((await run('staff-review-certify',cert,reviewer)).status,'CERTIFIED_REFERENCE');
 await run('staff-review-decide',{...accept,expectedRevision:3},reviewer,{},'accept-certified');
 assert.equal((await run('staff-review-decide',{...accept,expectedRevision:3},reviewer,{},'accept-certified')).replayed,true);
 const row=businessView(s,reviewer).staffReviews.find(x=>x.id===d.id);assert.equal(row.status,'accepted');assert.equal(row.certification.sourceScoreBps,'7500');assert.equal(row.certification.items[0].factIds.length,2);
});
await check('organization cohort candidate generated from live roster and independently approved without grants',async()=>{
 const roster=[{actorId:'a',profile:'commercial'},{actorId:'b',profile:'supervisor'}],author={...ctx,accessMode:'scoped',eligibleLearners:roster},approver={...other,accessMode:'scoped',eligibleLearners:roster};
 const d={id:'cohort-candidate',policyId:'org-projection',version:1,periodStart:'2026-12-01T00:00:00.000Z',periodEnd:now,asOf:now,knownAt:now,currency:'XAF',metric:'net_count'};
 await assert.rejects(()=>run('organization-cohort-propose',d,ctx),/FORBIDDEN/);
 await assert.rejects(()=>run('organization-cohort-propose',d,{...author,eligibleLearners:[roster[1]]}),/CONFIGURATION_REQUIRED/);
 await run('organization-cohort-propose',d,author);
 const proposal=businessView(s,author).organizationCohortProposals[0];assert.deepEqual(proposal.candidate.assignments,[{tenantId:'A',commercialId:'a',unitId:'unit'}]);assert.equal(proposal.candidate.nodes.length,2);
 const r={id:d.id,policyId:d.policyId,version:1,expectedRevision:1,decision:'approve',reason:'Reviewed'};
 await assert.rejects(()=>run('organization-cohort-decide',r,author),/SELF_APPROVAL/);
 await assert.rejects(()=>run('organization-cohort-decide',r,{...approver,eligibleLearners:[roster[1]]}),/CONFIGURATION_REQUIRED/);
 // Model the JSONB round trip, including nested objects, before approval.
 const reorder=x=>JSON.parse(JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().reverse().map(k=>[k,v[k]])):v));
 const original=s.organizationCohortProposals[0].candidate;s.organizationCohortProposals[0].candidate=reorder(original);
 const bad=structuredClone(s.organizationCohortProposals[0].candidate);bad.assignments[0].unitId='tampered-unit';s.organizationCohortProposals[0].candidate=bad;
 await assert.rejects(()=>run('organization-cohort-decide',r,approver),/STALE_REVISION/);
 s.organizationCohortProposals[0].candidate=reorder(original);
 await run('organization-cohort-decide',r,approver);
 assert.equal(businessView(s,approver).organizationCohortProposals[0].status,'approved');
 assert.equal(businessView(s,approver).organizationCohortProposals[0].exportEligible,true);
 const stale=businessView(s,{...approver,eligibleLearners:[roster[1]]}).organizationCohortProposals[0];assert.equal(stale.exportEligible,false);assert.equal(stale.classification,'COHORT_APPROVAL_STALE_NOT_PROVISIONABLE');
 await assert.rejects(()=>run('organization-cohort-propose',{...d,id:'cohort-duplicate'},author),/ALREADY_EXISTS/);
 assert.equal(businessView(s,{...author,capabilities:['commercial']}).organizationCohortProposals.length,0);
 assert.equal(s.organizationCohortProposals[0].classification,'COHORT_CANDIDATE_NOT_PROVISIONED');
 await run('policy-save',{id:'org-projection',kind:'organization-projection',version:2,value:{assignmentsId:'org-assignment',assignmentsVersion:1,rootId:'root',productId:'P',profile:'supervisor'}},ctx);
 await run('policy-publish',{id:'org-projection',version:2},other);
 assert.equal(businessView(s,approver).organizationCohortProposals[0].exportEligible,false);
 await run('organization-cohort-propose',{...d,id:'cohort-renewed',version:2},author);
 assert.equal(businessView(s,author).organizationCohortProposals.find(x=>x.id==='cohort-renewed').status,'pending');
});

// Requalify main's dual-control onboarding and classification in an isolated workspace fixture.
{
 let s=emptyBusinessState(),seq=0;
 const run=async(action,data,c=ctx,ports={},requestId='merge'+(++seq))=>{const r=await applyBusinessCommand(s,c,{requestId,action,data},ports);s=r.state;return r.result};
 const publish=async(id,kind,value)=>{await run('policy-save',{id,kind,version:1,value});await run('policy-publish',{id,version:1},other)};
 await run('party-create',party);
const cRule={pairs:[{segmentId:'sme',territoryId:'north'},{segmentId:'retail',territoryId:'south'}]};
const classification={partyId:'org',policyId:'classification',version:1,segmentId:'sme',territoryId:'north',expectedRevision:0,reason:'Synthetic qualification'};
await check('classification policy and permitted pair only',async()=>{await assert.rejects(()=>run('policy-save',{id:'bad-classification',kind:'classification',version:1,value:{pairs:[cRule.pairs[0],cRule.pairs[0]]}}),/INVALID_INPUT/);await publish('classification','classification',cRule);await assert.rejects(()=>run('party-classify',{...classification,territoryId:'south'}),/CONFIGURATION_REQUIRED/);assert.equal((await run('party-classify',classification,ctx,{},'classify')).revision,1);assert.equal((await run('party-classify',classification,ctx,{},'classify')).replayed,true);await assert.rejects(()=>run('party-classify',classification),/STALE_REVISION/)});
await check('classification scoped denial including replay',async()=>{await assert.rejects(()=>run('party-classify',classification,{...ctx,accessMode:'scoped',objectGrants:[]},{},'classify'),/FORBIDDEN/);assert.equal(businessView(s,{...ctx,capabilities:['support']}).parties[0].classification,undefined);assert.equal(s.parties[0].classificationHistory.length,1)});
const onboarding={productId:'P',title:'Synthetic onboarding',steps:[{id:'welcome',label:'Welcome',dueMinutes:60},{id:'setup',label:'Setup',dueMinutes:120}]};
const plan={id:'onboard',partyId:'org',policyId:'onboarding',version:1};
await check('onboarding published plan, exact deadlines and duplicate prevention',async()=>{await publish('onboarding','onboarding',onboarding);assert.equal((await run('onboarding-start',plan)).status,'STARTED');assert.equal(s.onboardingPlans[0].steps[0].dueAt,'2026-12-06T01:00:00.000Z');await assert.rejects(()=>run('onboarding-start',{...plan,id:'duplicate'}),/ALREADY_EXISTS/);assert.equal(businessView(s,{...ctx,now:'2026-12-06T01:01:00.000Z'}).onboardingPlans[0].steps[0].overdue,true)});
const step={id:'onboard',partyId:'org',stepId:'welcome',expectedRevision:1,evidenceRef:'proof'};
await check('onboarding dual control, return and revision',async()=>{await run('onboarding-submit',step);await assert.rejects(()=>run('onboarding-approve',{...step,expectedRevision:2}),/SELF_APPROVAL/);await run('onboarding-return',{...step,expectedRevision:2},other);await assert.rejects(()=>run('onboarding-submit',step),/STALE_REVISION/);await run('onboarding-submit',{...step,expectedRevision:3});await run('onboarding-approve',{...step,expectedRevision:4},other)});
await check('onboarding completes only with all independent approvals',async()=>{const next={...step,stepId:'setup',expectedRevision:5};await run('onboarding-submit',next);assert.equal((await run('onboarding-approve',{...next,expectedRevision:6},other)).status,'COMPLETED');assert.equal(s.onboardingPlans[0].history.length,6);assert.equal(businessView(s,{...ctx,capabilities:['support']}).onboardingPlans.length,0)});
await check('onboarding access revoked and forged party rejected',async()=>{await assert.rejects(()=>run('onboarding-start',{...plan,id:'blocked'},{...ctx,accessMode:'scoped',objectGrants:[]}),/FORBIDDEN/);await run('party-create',{id:'org3',kind:'organization',name:'Other synthetic',sourceRef:null});await assert.rejects(()=>run('onboarding-submit',{...step,partyId:'org3'}),/FORBIDDEN/)});

}
console.log('NAXA360_BUSINESS_CORE_PASS '+n);
