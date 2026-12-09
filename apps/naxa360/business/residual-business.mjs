// BULK1 staff reporting and commercial review reference. No payroll, employment decision, or automatic source assertion.
import {calculate,validatePolicy,roundRatio} from '../domain/domain.mjs';
import {authorizedReviewPair} from './organization-contract.mjs';
import {activeParty} from './business-extension.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const ver=x=>uint(x)&&x>0;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const profiles=['commercial','supervisor','manager','director'];
const scorePolicy=(tenant,p)=>({tenantId:tenant,policyId:p.id,version:p.version,type:'score',scope:{},priority:0,validFrom:p.publishedAt,validTo:null,status:'published',payload:{weights:p.value.weights}});
export const residualKinds=['staff-review','discount-policy'];
export function validateResidual(kind,v){
 if(kind==='staff-review'){
  need((exact(v,['mode','subjectId','subjectProfile','reviewerId','reviewerProfile','weights','metrics','maxPeriodDays'])||exact(v,['mode','subjectId','subjectProfile','reviewerId','reviewerProfile','weights','metrics','maxPeriodDays','organization'])&&exact(v.organization,['id','version'])&&id(v.organization.id)&&ver(v.organization.version))&&['field','score'].includes(v.mode)&&id(v.subjectId)&&id(v.reviewerId)&&v.subjectId!==v.reviewerId&&profiles.includes(v.subjectProfile)&&profiles.indexOf(v.reviewerProfile)>profiles.indexOf(v.subjectProfile)&&ver(v.maxPeriodDays)&&v.maxPeriodDays<=366);
  if(v.mode==='score'){
   need(v.metrics===null&&v.weights&&typeof v.weights==='object'&&!Array.isArray(v.weights)&&Object.keys(v.weights).length<=32&&Object.entries(v.weights).every(([k,w])=>id(k)&&ver(w)&&w<=10000));
   try{validatePolicy(scorePolicy('validation',{id:'validation',version:1,publishedAt:'2026-01-01T00:00:00.000Z',value:v}))}catch{throw Error('INVALID_INPUT')}
  }else need(v.weights===null&&Array.isArray(v.metrics)&&v.metrics.length>=1&&v.metrics.length<=32&&v.metrics.every(id)&&new Set(v.metrics).size===v.metrics.length);
 }else if(kind==='discount-policy'){
  need(exact(v,['catalogueId','catalogueVersion','maxBps'])&&id(v.catalogueId)&&ver(v.catalogueVersion)&&ver(v.maxBps)&&v.maxBps<=10000);
 }else throw Error('INVALID_CONFIGURATION');
}
function staffAccess(s,ctx,p){
 const v=p.value,roster=ctx.eligibleLearners??[];
 return authorizedReviewPair(s,ctx,p)&&ctx.accessMode==='scoped'&&roster.some(x=>x.actorId===v.subjectId&&x.profile===v.subjectProfile)&&roster.some(x=>x.actorId===v.reviewerId&&x.profile===v.reviewerProfile)&&((ctx.actorId===v.subjectId&&ctx.capabilities.includes(v.subjectProfile))||(ctx.actorId===v.reviewerId&&ctx.capabilities.includes(v.reviewerProfile)));
}
export function reviewPolicyVisible(s,ctx,p){return staffAccess(s,ctx,p)}
function currentPolicy(s,row){const p=s.policies.find(x=>x.kind==='staff-review'&&x.id===row.policyId&&x.version===row.version&&x.status==='published');return p&&!s.policies.some(x=>x.id===p.id&&x.kind===p.kind&&x.status==='published'&&x.version>p.version)?p:null}
export function staffReviewView(s,ctx){return (s.staffReviews??[]).filter(x=>{const p=currentPolicy(s,x);return p&&staffAccess(s,ctx,p)})}
export function checkStaffReview(s,ctx,a,d,p){
 need(staffAccess(s,ctx,p),'FORBIDDEN');
 if(a==='staff-review-submit'){need(ctx.actorId===p.value.subjectId,'FORBIDDEN');return}
 const row=(s.staffReviews??[]).find(x=>x.id===d.id&&x.policyId===p.id&&x.version===p.version);need(row,'FORBIDDEN');
 need(ctx.actorId===(['staff-review-dispute','staff-review-resubmit','staff-review-attach-source'].includes(a)?p.value.subjectId:p.value.reviewerId),'FORBIDDEN');
}
function reviewInput(s,ctx,d,p){
 const v=p.value;need(d.values&&typeof d.values==='object'&&!Array.isArray(d.values)&&id(d.evidenceRef));
 let scoreBps=null;
 if(v.mode==='score'){try{scoreBps=calculate(scorePolicy(ctx.tenantId,p),{scoresBps:d.values}).scoreBps}catch{throw Error('INVALID_INPUT')}}
 else need(exact(d.values,v.metrics)&&Object.values(d.values).every(uint));
 const appointments=v.mode==='field'?(s.appointments??[]).filter(x=>x.actorId===v.subjectId&&x.status==='completed'&&x.start>=d.periodStart&&x.start<d.periodEnd).map(x=>x.id):[];
 return {values:d.values,evidenceRef:d.evidenceRef,scoreBps,completedAppointmentCount:appointments.length};
}
export function staffReviewCommand(s,ctx,a,d,p){
 checkStaffReview(s,ctx,a,d,p);const v=p.value,rows=s.staffReviews??=[];
 if(a==='staff-review-submit'){
  need(exact(d,['id','policyId','version','periodStart','periodEnd','values','evidenceRef'])&&id(d.id)&&iso(d.periodStart)&&iso(d.periodEnd)&&d.periodStart<d.periodEnd&&d.periodEnd<=ctx.now&&Date.parse(d.periodEnd)-Date.parse(d.periodStart)<=v.maxPeriodDays*86400000);
  need(!rows.some(x=>x.id===d.id||x.subjectId===v.subjectId&&x.mode===v.mode&&x.periodStart<d.periodEnd&&d.periodStart<x.periodEnd),'ALREADY_EXISTS');
  const input=reviewInput(s,ctx,d,p);rows.push({...d,...input,subjectId:v.subjectId,reviewerId:v.reviewerId,mode:v.mode,status:'submitted',revision:1,submittedAt:ctx.now,classification:'DECLARED_ASSESSMENT_NO_HR_DECISION',history:[{decision:'submit',at:ctx.now,actorId:ctx.actorId}]});return {status:'CREATED',id:d.id,revision:1};
 }
 const row=rows.find(x=>x.id===d.id&&x.policyId===p.id&&x.version===p.version);
 need(uint(d.expectedRevision)&&d.expectedRevision===row.revision&&row.revision<Number.MAX_SAFE_INTEGER,'STALE_REVISION');
 if(a==='staff-review-resubmit'){
  need(exact(d,['id','policyId','version','expectedRevision','values','evidenceRef'])&&row.status==='returned','INVALID_TRANSITION');
  const input=reviewInput(s,ctx,{...d,periodStart:row.periodStart,periodEnd:row.periodEnd},p);
  row.history.push({decision:'resubmit',at:ctx.now,actorId:ctx.actorId,previous:{values:row.values,evidenceRef:row.evidenceRef,scoreBps:row.scoreBps,completedAppointmentCount:row.completedAppointmentCount,sourceEvidence:row.sourceEvidence??null}});delete row.sourceEvidence;delete row.certification;Object.assign(row,input,{status:'submitted'});
 }else{
  need(exact(d,['id','policyId','version','expectedRevision','decision','reason'])&&txt(d.reason,500));
  if(a==='staff-review-dispute'){need(row.status==='accepted'&&d.decision==='dispute','INVALID_TRANSITION');row.status='disputed'}
  else{need(['submitted','disputed'].includes(row.status)&&['accept','return'].includes(d.decision),'INVALID_TRANSITION');row.status=d.decision==='accept'?'accepted':'returned'}
  row.history.push({decision:d.decision,at:ctx.now,actorId:ctx.actorId,reason:d.reason});
 }
 row.revision++;return {status:'UPDATED',id:row.id,revision:row.revision};
}
export function discountView(s,allowed){return (s.discountRequests??[]).filter(x=>allowed(x.partyId,'documents')&&!(s.partyLinks??[]).some(l=>l.status==='active'&&l.sourceId===x.partyId))}
export function discountCommand(s,ctx,a,d,p,c,total){
 activeParty(s,d.partyId);const rows=s.discountRequests??=[];
 need(c.id===p.value.catalogueId&&c.version===p.value.catalogueVersion,'CONFIGURATION_REQUIRED');
 if(a==='discount-request'){
  need(exact(d,['id','partyId','policyId','version','title','items','discountBps','reason'])&&id(d.id)&&txt(d.title,200)&&ver(d.discountBps)&&d.discountBps<=p.value.maxBps&&txt(d.reason,500)&&Array.isArray(d.items)&&d.items.length>=1&&d.items.length<=100);
  need(!rows.some(x=>x.id===d.id)&&!s.documents.some(x=>x.id===d.id),'ALREADY_EXISTS');
  const seen=new Set(),gross=[],net=[];
  for(const q of d.items){need(exact(q,['itemId','quantity'])&&id(q.itemId)&&ver(q.quantity)&&!seen.has(q.itemId));seen.add(q.itemId);const item=c.value.items.find(x=>x.id===q.itemId&&x.active);need(item,'CONFIGURATION_REQUIRED');gross.push({label:item.label,quantity:q.quantity,unitMinor:item.unitMinor});net.push({label:item.label,quantity:q.quantity,unitMinor:roundRatio(BigInt(item.unitMinor)*BigInt(10000-d.discountBps),10000n,'half_up').toString()})}
  rows.push({...d,status:'pending',revision:1,requestedBy:ctx.actorId,requestedAt:ctx.now,catalogueId:c.id,catalogueVersion:c.version,currency:c.value.currency,grossMinor:total(gross),netMinor:total(net),lines:net});
  return {status:'CREATED',id:d.id,revision:1};
 }
 need(exact(d,['id','partyId','policyId','version','expectedRevision','decision','reason'])&&['approve','reject'].includes(d.decision)&&txt(d.reason,500));
 const row=rows.find(x=>x.id===d.id&&x.partyId===d.partyId);need(row,'NOT_FOUND');need(row.requestedBy!==ctx.actorId,'SELF_APPROVAL');need(row.policyId===p.id&&row.version===p.version&&row.catalogueId===c.id&&row.catalogueVersion===c.version&&row.revision===d.expectedRevision,'STALE_REVISION');need(row.status==='pending','INVALID_TRANSITION');
 if(d.decision==='approve'){need(!s.documents.some(x=>x.id===row.id),'ALREADY_EXISTS');s.documents.push({id:row.id,partyId:row.partyId,kind:'quote',version:1,title:row.title,currency:row.currency,lines:structuredClone(row.lines),totalMinor:row.netMinor,status:'draft',createdAt:ctx.now,createdBy:ctx.actorId,catalogueRef:{id:c.id,version:c.version,items:row.items},discountRef:{id:row.id,policyId:p.id,version:p.version,grossMinor:row.grossMinor,discountBps:row.discountBps,approvedBy:ctx.actorId}})}
 row.status=d.decision==='approve'?'approved':'rejected';row.revision++;row.reviewedBy=ctx.actorId;row.reviewedAt=ctx.now;row.reviewReason=d.reason;return {status:'UPDATED',id:row.id,revision:row.revision};
}
