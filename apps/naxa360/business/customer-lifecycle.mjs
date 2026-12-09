// CRM-02/06, AUTO-07: source-linked CRM, onboarding and explainable health.
// Scores are assessments, not native sales or verified purchase eligibility.
import {activeParty} from './business-extension.mjs';
import {crmActivity} from './crm-activity.mjs';
import {qualifyParty} from './crm-decision.mjs';
import {satisfactionSummary} from './customer-success.mjs';
import {roundRatio} from '../domain/domain.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const latest=(rows)=>[...rows].sort((a,b)=>b.assessedAt.localeCompare(a.assessedAt)||a.id.localeCompare(b.id))[0];
export function validateLifecyclePlan(v){
 need(exact(v,['productId','steps','satisfactionPolicyId','satisfactionVersion','weights','riskAtOrBelowBps','healthyAtBps','offers'])&&id(v.productId)&&id(v.satisfactionPolicyId)&&uint(v.satisfactionVersion)&&v.satisfactionVersion>0);
 need(Array.isArray(v.steps)&&v.steps.length>=1&&v.steps.length<=32);const seen=new Set();
 for(const x of v.steps){need(exact(x,['id','label','delayDays'])&&id(x.id)&&!seen.has(x.id)&&txt(x.label,120)&&uint(x.delayDays)&&x.delayDays<=366);seen.add(x.id)}
 need(exact(v.weights,['onboarding','satisfaction'])&&Object.values(v.weights).every(x=>uint(x)&&x>0&&x<=10000)&&v.weights.onboarding+v.weights.satisfaction===10000);
 need(uint(v.riskAtOrBelowBps)&&uint(v.healthyAtBps)&&v.riskAtOrBelowBps<v.healthyAtBps&&v.healthyAtBps<=10000&&Array.isArray(v.offers)&&v.offers.length<=32);
 const targets=new Set();for(const o of v.offers){need(exact(o,['productId','minHealthBps','reason'])&&id(o.productId)&&o.productId!==v.productId&&!targets.has(o.productId)&&uint(o.minHealthBps)&&o.minHealthBps<=10000&&txt(o.reason,200));targets.add(o.productId)}
}
export async function readNativeProspect(ctx,d,read){
 need(id(d.prospectId)&&typeof read==='function','DATA_UNAVAILABLE');
 const q=await read(ctx,{prospectId:d.prospectId});need(q?.status==='OK'&&q.tenantId===ctx.tenantId&&q.ownerId===ctx.actorId&&q.id===d.prospectId&&id(q.productId)&&id(q.sourceEventId)&&txt(q.label,200),'FORBIDDEN');return q;
}
export function importProspect(s,ctx,d,q){
 need(exact(d,['id','prospectId'])&&id(d.id)&&id(d.prospectId));need(!(s.nativeProspectLinks??[]).some(x=>x.prospectId===q.id)&&!s.parties.some(x=>x.id===d.id||x.sourceRef==='prospect:'+q.id),'ALREADY_EXISTS');
 need(id('prospect:'+q.id));const row={id:d.id,kind:'person',name:q.label,sourceRef:'prospect:'+q.id,createdAt:ctx.now,createdBy:ctx.actorId,notes:[]};s.parties.push(row);
 if(ctx.accessMode==='scoped')(s.portfolio??=[]).push({partyId:d.id,ownerId:ctx.actorId,sharedWith:[],revision:1,history:[{action:'created',by:ctx.actorId,at:ctx.now,revision:1}]});
 (s.nativeProspectLinks??=[]).push({partyId:d.id,prospectId:q.id,productId:q.productId,sourceEventId:q.sourceEventId,linkedAt:ctx.now});
 return {status:'CREATED',id:d.id};
}
export function recordNativeQualification(s,ctx,d,p,q){
 need(exact(d,['id','partyId','prospectId','policyId','version','scoresBps','evidenceRef']));
 const l=(s.nativeProspectLinks??[]).find(x=>x.partyId===d.partyId&&x.prospectId===q.id&&x.productId===q.productId&&x.sourceEventId===q.sourceEventId);need(l,'FORBIDDEN');
 const {prospectId,...input}=d;const r=qualifyParty(s,ctx,input,p);const row=s.qualifications.find(x=>x.id===d.id);row.nativeProspectId=q.id;row.classification='DECLARED_ASSESSMENT_NATIVE_PROSPECT';return {...r,classification:row.classification};
}
export function applySuggestedSegment(s,ctx,d,qualification,catalogue){
 need(exact(d,['partyId','qualificationId','policyId','version','catalogueId','catalogueVersion','expectedRevision','reason'])&&id(d.qualificationId));
 const row=latest((s.qualifications??[]).filter(x=>x.partyId===d.partyId&&x.policyId===qualification.id&&x.version===qualification.version));
 need(row?.id===d.qualificationId,'STALE_REVISION');
 return crmActivity(s,ctx,'segment-set',{partyId:d.partyId,policyId:catalogue.id,version:catalogue.version,segmentId:row.recommendedSegmentId,expectedRevision:d.expectedRevision,reason:d.reason},catalogue);
}
export function onboardingCommand(s,ctx,a,d,p){
 activeParty(s,d.partyId);const rows=s.onboardingPlans??=[];
 if(a==='onboarding-start'){
  need(exact(d,['id','partyId','policyId','version'])&&id(d.id)&&id(d.partyId)&&id(d.policyId)&&uint(d.version));
  need(!rows.some(x=>x.id===d.id||x.partyId===d.partyId&&x.productId===p.value.productId&&x.status!=='cancelled'),'ALREADY_EXISTS');
  rows.push({...d,productId:p.value.productId,status:'active',revision:1,startedAt:ctx.now,steps:p.value.steps.map(x=>({...x,status:'open',dueAt:new Date(Date.parse(ctx.now)+x.delayDays*86400000).toISOString()})),history:[{decision:'start',actorId:ctx.actorId,at:ctx.now}]});return {status:'CREATED',id:d.id,revision:1};
 }
 need(exact(d,['id','partyId','policyId','version','expectedRevision','stepId','decision','evidenceRef'])&&id(d.id)&&uint(d.expectedRevision)&&['complete','cancel'].includes(d.decision)&&id(d.evidenceRef));
 const r=rows.find(x=>x.id===d.id&&x.partyId===d.partyId);need(r,'NOT_FOUND');need(r.policyId===p.id&&r.version===p.version,'STALE_REVISION');need(r.revision===d.expectedRevision&&r.revision<Number.MAX_SAFE_INTEGER,'STALE_REVISION');need(r.status==='active','INVALID_TRANSITION');
 if(d.decision==='cancel'){need(d.stepId===null);r.status='cancelled'}else{const step=r.steps.find(x=>x.id===d.stepId);need(step?.status==='open','INVALID_TRANSITION');step.status='completed';step.evidenceRef=d.evidenceRef;step.completedAt=ctx.now;if(r.steps.every(x=>x.status==='completed'))r.status='completed'}
 r.revision++;r.history.push({decision:d.decision,stepId:d.stepId,evidenceRef:d.evidenceRef,actorId:ctx.actorId,at:ctx.now});return {status:'UPDATED',id:r.id,revision:r.revision};
}
export function healthRead(s,ctx,d,p,sat){
 need(exact(d,['partyId','policyId','version']));activeParty(s,d.partyId);
 need(sat.value.productId===p.value.productId,'CONFIGURATION_REQUIRED');
 const plan=(s.onboardingPlans??[]).find(x=>x.partyId===d.partyId&&x.policyId===p.id&&x.version===p.version&&x.status!=='cancelled');
 const feedback=satisfactionSummary(s,ctx,d.partyId,sat);
 if(!plan||feedback.status!=='OK')return {status:'DATA_UNAVAILABLE',missing:[...(!plan?['onboarding']:[]),...(feedback.status!=='OK'?['satisfaction']:[])]};
 const progress=roundRatio(BigInt(plan.steps.filter(x=>x.status==='completed').length)*10000n,BigInt(plan.steps.length),'half_up');
 const satisfaction=roundRatio(BigInt(feedback.score)*10000n,BigInt(feedback.scaleMax),'half_up');
 const score=Number(roundRatio(progress*BigInt(p.value.weights.onboarding)+satisfaction*BigInt(p.value.weights.satisfaction),10000n,'half_up'));
 return {status:'OK',classification:'DECLARED_FEEDBACK_AND_INTERNAL_PROGRESS',scoreBps:score,signal:score<=p.value.riskAtOrBelowBps?'AT_RISK':score>=p.value.healthyAtBps?'HEALTHY':'WATCH',components:{onboardingBps:Number(progress),satisfactionBps:Number(satisfaction)},references:{planId:plan.id,planRevision:plan.revision,feedbackId:feedback.feedbackId},suggestions:p.value.offers.filter(o=>score>=o.minHealthBps).map(o=>({...o,classification:'REVIEW_ONLY_PURCHASE_ELIGIBILITY_UNVERIFIED'}))};
}
export function lifecycleView(s,allowed,now){
 const visible=x=>allowed(x.partyId)&&!(s.partyLinks??[]).some(l=>l.sourceId===x.partyId&&l.status==='active');
 return {onboardingPlans:(s.onboardingPlans??[]).filter(visible).map(p=>p.title===undefined?p:{...p,startedAt:p.startedAt??p.createdAt,steps:p.steps.map(t=>({...t,overdue:t.status!=='approved'&&typeof now==='string'&&now>t.dueAt}))})};
}
