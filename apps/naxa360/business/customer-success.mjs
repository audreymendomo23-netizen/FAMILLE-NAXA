// AUTO-07: consented staff-recorded customer feedback and internal retention follow-up.
// No outbound delivery, verified source assertion, financial mutation or predictive churn score.
import {activeParty} from './business-extension.mjs';
import {crmActivity} from './crm-activity.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const consent=(s,partyId,productId)=>(s.satisfactionConsents??[]).find(x=>x.partyId===partyId&&x.productId===productId);
export function validateSatisfaction(v){
 need(exact(v,['productId','scaleMax','satisfiedAt','riskAtOrBelow','maxAgeDays','followUp'])&&id(v.productId)&&uint(v.scaleMax)&&v.scaleMax>=2&&v.scaleMax<=100&&uint(v.satisfiedAt)&&v.satisfiedAt<=v.scaleMax&&uint(v.riskAtOrBelow)&&v.riskAtOrBelow<v.satisfiedAt&&uint(v.maxAgeDays)&&v.maxAgeDays>=1&&v.maxAgeDays<=366);
 const f=v.followUp;need(exact(f,['catalogueId','catalogueVersion','kindId','priorityId','delayDays'])&&[f.catalogueId,f.kindId,f.priorityId].every(id)&&uint(f.catalogueVersion)&&f.catalogueVersion>0&&uint(f.delayDays)&&f.delayDays<=366);
}
export function setSatisfactionConsent(s,ctx,d){
 need(exact(d,['partyId','productId','granted','expectedRevision','evidenceRef'])&&[d.partyId,d.productId,d.evidenceRef].every(id)&&typeof d.granted==='boolean'&&uint(d.expectedRevision)&&d.expectedRevision<Number.MAX_SAFE_INTEGER);
 activeParty(s,d.partyId);const rows=s.satisfactionConsents??=[];let row=consent(s,d.partyId,d.productId);
 need((row?.revision??0)===d.expectedRevision,'STALE_REVISION');
 if(!row){row={partyId:d.partyId,productId:d.productId,revision:0,granted:false,history:[]};rows.push(row)}
 row.granted=d.granted;row.revision++;row.updatedAt=ctx.now;
 row.history.push({granted:d.granted,evidenceRef:d.evidenceRef,revision:row.revision,recordedBy:ctx.actorId,at:ctx.now});
 return {status:'UPDATED',revision:row.revision};
}
export function checkSatisfactionConsent(s,partyId,productId){
 const c=consent(s,partyId,productId);need(c?.granted===true,'FORBIDDEN');return c;
}
export function recordSatisfaction(s,ctx,d,p){
 need(exact(d,['id','partyId','policyId','version','score','evidenceRef','respondedAt'])&&[d.id,d.partyId,d.policyId,d.evidenceRef].every(id)&&uint(d.version)&&uint(d.score)&&d.score<=p.value.scaleMax&&iso(d.respondedAt)&&d.respondedAt<=ctx.now&&d.respondedAt>=p.publishedAt);
 activeParty(s,d.partyId);const c=checkSatisfactionConsent(s,d.partyId,p.value.productId);need(d.respondedAt>=c.updatedAt,'FORBIDDEN');
 const rows=s.satisfactionFeedback??=[];need(!rows.some(x=>x.id===d.id||x.partyId===d.partyId&&x.productId===p.value.productId&&x.evidenceRef===d.evidenceRef),'ALREADY_EXISTS');
 const row={...d,productId:p.value.productId,scaleMax:p.value.scaleMax,classification:'DECLARED_FEEDBACK',consentRevision:c.revision,recordedBy:ctx.actorId,recordedAt:ctx.now};rows.push(row);
 return {status:'RECORDED',id:d.id};
}
function latestFeedback(s,partyId,p,ctx){
 const c=consent(s,partyId,p.value.productId);if(c?.granted!==true)return null;
 const rows=(s.satisfactionFeedback??[]).filter(x=>x.partyId===partyId&&x.productId===p.value.productId&&x.policyId===p.id&&x.version===p.version&&x.consentRevision===c.revision&&x.respondedAt<=ctx.now);
 rows.sort((a,b)=>b.respondedAt.localeCompare(a.respondedAt)||b.recordedAt.localeCompare(a.recordedAt)||a.id.localeCompare(b.id));
 const x=rows[0];return x&&Date.parse(ctx.now)-Date.parse(x.respondedAt)<=p.value.maxAgeDays*86400000?x:null;
}
export function satisfactionSummary(s,ctx,partyId,p){
 const x=latestFeedback(s,partyId,p,ctx);if(!x)return {partyId,policyId:p.id,version:p.version,productId:p.value.productId,status:'DATA_UNAVAILABLE'};
 const signal=x.score<=p.value.riskAtOrBelow?'AT_RISK':x.score>=p.value.satisfiedAt?'SATISFIED':'WATCH';
 return {partyId,policyId:p.id,version:p.version,productId:p.value.productId,status:'OK',signal,score:x.score,scaleMax:x.scaleMax,feedbackId:x.id,respondedAt:x.respondedAt,classification:x.classification};
}
export function createRetentionTask(s,ctx,d,p,catalogue){
 need(exact(d,['id','partyId','policyId','version','feedbackId'])&&[d.id,d.partyId,d.policyId,d.feedbackId].every(id)&&uint(d.version));
 activeParty(s,d.partyId);const summary=satisfactionSummary(s,ctx,d.partyId,p);
 need(summary.status==='OK'&&summary.feedbackId===d.feedbackId,'DATA_UNAVAILABLE');need(summary.signal==='AT_RISK','INVALID_TRANSITION');
 const rows=s.retentionActions??=[];need(!rows.some(x=>x.partyId===d.partyId&&x.feedbackId===d.feedbackId),'ALREADY_EXISTS');
 const f=p.value.followUp;
 const task=crmActivity(s,ctx,'task-create',{id:d.id,partyId:d.partyId,policyId:catalogue.id,version:catalogue.version,kindId:f.kindId,priorityId:f.priorityId,title:'Suivi client',dueAt:new Date(Date.parse(ctx.now)+f.delayDays*86400000).toISOString()},catalogue);
 rows.push({partyId:d.partyId,taskId:d.id,feedbackId:d.feedbackId,policyId:p.id,version:p.version,createdAt:ctx.now,createdBy:ctx.actorId});return task;
}
export function satisfactionView(s,ctx,allowed){
 const visible=x=>allowed(x.partyId)&&!(s.partyLinks??[]).some(l=>l.sourceId===x.partyId&&l.status==='active');
 const consents=(s.satisfactionConsents??[]).filter(visible);
 const policies=s.policies.filter(p=>p.kind==='satisfaction'&&p.status==='published'&&!s.policies.some(q=>q.id===p.id&&q.kind===p.kind&&q.status==='published'&&q.version>p.version));
 const summaries=consents.filter(c=>c.granted).flatMap(c=>policies.filter(p=>p.value.productId===c.productId).map(p=>satisfactionSummary(s,ctx,c.partyId,p)));
 return {satisfactionConsents:consents.map(({partyId,productId,granted,revision,updatedAt})=>({partyId,productId,granted,revision,updatedAt})),satisfactionSummaries:summaries};
}
