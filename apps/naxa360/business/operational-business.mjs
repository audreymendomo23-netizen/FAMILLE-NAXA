// B1/B3/SUP-02 completion reference: appointments and documentary disposition review.
// No geolocation tracking, external calendar, automatic deletion, legal signature or legal retention determination.
import {activeParty} from './business-extension.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
export const operationalKinds=['portfolio-delegation','appointment-catalogue','document-retention'];
export function validateOperational(kind,v){
 if(kind==='portfolio-delegation'){need(exact(v,['maxDays'])&&uint(v.maxDays)&&v.maxDays>=1&&v.maxDays<=366)}
 else if(kind==='appointment-catalogue'){
  need(exact(v,['types','maxDurationMinutes'])&&uint(v.maxDurationMinutes)&&v.maxDurationMinutes>=1&&v.maxDurationMinutes<=1440&&Array.isArray(v.types)&&v.types.length>=1&&v.types.length<=32);
  const seen=new Set();for(const t of v.types){need(exact(t,['id','label'])&&id(t.id)&&!seen.has(t.id)&&txt(t.label,120));seen.add(t.id)}
 }else if(kind==='document-retention')need(exact(v,['kind','reviewAfterDays'])&&['quote','contract'].includes(v.kind)&&uint(v.reviewAfterDays)&&v.reviewAfterDays>=1&&v.reviewAfterDays<=36500);
 else throw Error('INVALID_CONFIGURATION');
}
export function appointmentCommand(s,ctx,a,d,p){
 activeParty(s,d.partyId);const rows=s.appointments??=[];
 const interval=(start,end)=>need(iso(start)&&iso(end)&&start>=ctx.now&&start<end&&Date.parse(end)-Date.parse(start)<=p.value.maxDurationMinutes*60000);
 const checkConflict=(start,end,exclude)=>need(!rows.some(x=>x.id!==exclude&&x.actorId===ctx.actorId&&x.status==='scheduled'&&x.start<end&&start<x.end),'INVALID_TRANSITION');
 if(a==='appointment-create'){
  need(exact(d,['id','partyId','policyId','version','typeId','title','start','end'])&&id(d.id)&&txt(d.title,200)&&p.value.types.some(t=>t.id===d.typeId));
  interval(d.start,d.end);checkConflict(d.start,d.end,null);need(!rows.some(x=>x.id===d.id),'ALREADY_EXISTS');
  rows.push({...d,actorId:ctx.actorId,status:'scheduled',revision:1,createdAt:ctx.now,history:[{decision:'create',at:ctx.now,actorId:ctx.actorId}]});return {status:'CREATED',id:d.id,revision:1};
 }
 need(exact(d,['id','partyId','policyId','version','expectedRevision','decision','start','end','reason'])&&id(d.id)&&uint(d.expectedRevision)&&['reschedule','complete','cancel','missed'].includes(d.decision)&&txt(d.reason,500));
 const row=rows.find(x=>x.id===d.id&&x.partyId===d.partyId);need(row,'NOT_FOUND');need(row.actorId===ctx.actorId,'FORBIDDEN');need(row.policyId===p.id&&row.version===p.version&&row.revision===d.expectedRevision&&row.revision<Number.MAX_SAFE_INTEGER,'STALE_REVISION');need(row.status==='scheduled','INVALID_TRANSITION');
 if(d.decision==='reschedule'){interval(d.start,d.end);checkConflict(d.start,d.end,row.id);row.history.push({decision:'reschedule',at:ctx.now,actorId:ctx.actorId,reason:d.reason,previous:{start:row.start,end:row.end}});row.start=d.start;row.end=d.end}
 else{need(d.start===null&&d.end===null);if(d.decision==='complete')need(ctx.now>=row.start,'INVALID_TRANSITION');if(d.decision==='missed')need(ctx.now>=row.end,'INVALID_TRANSITION');row.status={complete:'completed',cancel:'cancelled',missed:'missed'}[d.decision];row.history.push({decision:d.decision,at:ctx.now,actorId:ctx.actorId,reason:d.reason})}
 row.revision++;return {status:'UPDATED',id:row.id,revision:row.revision};
}
export function documentDisposition(s,ctx,a,d,p){
 need(exact(d,['id','documentVersion','policyId','version','expectedRevision','decision','reason'])&&id(d.id)&&uint(d.documentVersion)&&d.documentVersion>0&&uint(d.expectedRevision)&&d.expectedRevision<Number.MAX_SAFE_INTEGER&&['hold','release','review'].includes(d.decision)&&txt(d.reason,500));
 const doc=s.documents.find(x=>x.id===d.id&&x.version===d.documentVersion);need(doc,'NOT_FOUND');need(doc.kind===p.value.kind&&doc.issuedAt&&doc.issuedDigest,'CONFIGURATION_REQUIRED');
 const rows=s.documentDispositions??=[];let row=rows.find(x=>x.documentId===doc.id&&x.documentVersion===doc.version);
 need((row?.revision??0)===d.expectedRevision,'STALE_REVISION');if(!row){row={documentId:doc.id,documentVersion:doc.version,partyId:doc.partyId,revision:0,held:false,history:[]};rows.push(row)}
 const reviewAt=new Date(Date.parse(doc.issuedAt)+p.value.reviewAfterDays*86400000).toISOString();
 if(d.decision==='hold'){need(!row.held,'INVALID_TRANSITION');row.held=true;row.heldBy=ctx.actorId}
 if(d.decision==='release'){need(row.held,'INVALID_TRANSITION');need(row.heldBy!==ctx.actorId,'SELF_APPROVAL');row.held=false}
 if(d.decision==='review'){need(!row.held&&ctx.now>=reviewAt,'INVALID_TRANSITION');need(!row.history.some(x=>x.decision==='review'&&x.policyId===p.id&&x.version===p.version),'ALREADY_EXISTS')}
 row.revision++;row.history.push({decision:d.decision,policyId:p.id,version:p.version,reviewAt,at:ctx.now,actorId:ctx.actorId,reason:d.reason});return {status:'UPDATED',id:doc.id,revision:row.revision,classification:'REVIEW_ONLY_NO_DELETION'};
}
export function operationalView(s,ctx,allowed){
 return {appointments:(s.appointments??[]).filter(x=>allowed(x.partyId,'crm')&&!(s.partyLinks??[]).some(l=>l.sourceId===x.partyId&&l.status==='active')),
 documentDispositions:(s.documentDispositions??[]).filter(x=>allowed(x.partyId,'documents'))};
}
