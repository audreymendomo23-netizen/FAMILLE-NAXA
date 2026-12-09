// Completion tranche: KYC review, governed product catalogue, support knowledge.
// KYC supports declared review and optional mandatory trusted server attestation. No identity document bytes, biometrics or automated activation.
import {activeParty,workingDeadline} from './business-extension.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const ver=x=>uint(x)&&x>0;
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const money=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,39})$/.test(x);
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
export const completionKinds=['kyc-checklist','product-catalogue','support-knowledge'];
export function validateCompletion(kind,v){
 if(kind==='kyc-checklist'){
  need((exact(v,['productId','requiredEvidence','validDays'])||exact(v,['productId','requiredEvidence','validDays','verificationMode'])&&['declared','source-required'].includes(v.verificationMode))&&id(v.productId)&&ver(v.validDays)&&v.validDays<=3660&&Array.isArray(v.requiredEvidence)&&v.requiredEvidence.length>0&&v.requiredEvidence.length<=32);
  const seen=new Set();for(const e of v.requiredEvidence){need(exact(e,['id','label'])&&id(e.id)&&!seen.has(e.id)&&txt(e.label,120));seen.add(e.id)}
 }else if(kind==='product-catalogue'){
  need(exact(v,['currency','items'])&&typeof v.currency==='string'&&/^[A-Z]{3}$/.test(v.currency)&&Array.isArray(v.items)&&v.items.length>0&&v.items.length<=100);
  const seen=new Set();for(const e of v.items){need(exact(e,['id','label','unitMinor','active'])&&id(e.id)&&!seen.has(e.id)&&txt(e.label,200)&&money(e.unitMinor)&&typeof e.active==='boolean');seen.add(e.id)}
 }else if(kind==='support-knowledge'){
  need(exact(v,['articles'])&&Array.isArray(v.articles)&&v.articles.length>0&&v.articles.length<=100);
  const seen=new Set();for(const e of v.articles){need(exact(e,['id','category','title','body'])&&id(e.id)&&!seen.has(e.id)&&id(e.category)&&txt(e.title,200)&&txt(e.body,4000));seen.add(e.id)}
 }else throw Error('INVALID_CONFIGURATION');
}
export async function kycCommand(s,ctx,a,d,p,verify){
 need(ctx.accessMode==='scoped','FORBIDDEN');activeParty(s,d.partyId);
 const rows=s.kycCases??=[];
 if(a==='kyc-submit'){
  need(exact(d,['id','partyId','policyId','version','evidence'])&&id(d.id)&&Array.isArray(d.evidence)&&d.evidence.length===p.value.requiredEvidence.length);
  const keys=new Set();for(const e of d.evidence){need(exact(e,['kindId','referenceId'])&&id(e.referenceId)&&p.value.requiredEvidence.some(x=>x.id===e.kindId)&&!keys.has(e.kindId));keys.add(e.kindId)}
  need(!rows.some(x=>x.id===d.id||x.partyId===d.partyId&&x.productId===p.value.productId&&x.status==='pending'),'ALREADY_EXISTS');
  rows.push({...d,productId:p.value.productId,status:'pending',revision:1,submittedBy:ctx.actorId,submittedAt:ctx.now,history:[{decision:'submit',actorId:ctx.actorId,at:ctx.now}]});
  return {status:'CREATED',id:d.id,revision:1};
 }
 need(exact(d,['id','partyId','policyId','version','expectedRevision','decision','reason'])&&id(d.id)&&uint(d.expectedRevision)&&['approve','reject','return'].includes(d.decision)&&txt(d.reason,500));
 const row=rows.find(x=>x.id===d.id&&x.partyId===d.partyId);need(row,'NOT_FOUND');need(row.policyId===p.id&&row.version===p.version&&row.revision===d.expectedRevision,'STALE_REVISION');need(row.status==='pending','INVALID_TRANSITION');need(row.submittedBy!==ctx.actorId,'SELF_APPROVAL');
 let attestations=null,validUntil=d.decision==='approve'?new Date(Date.parse(ctx.now)+p.value.validDays*86400000).toISOString():null;
 if(d.decision==='approve'&&p.value.verificationMode==='source-required'){
  need(typeof verify==='function','DATA_UNAVAILABLE');
  attestations=[];
  for(const e of row.evidence){
   const q={partyId:row.partyId,productId:row.productId,caseId:row.id,kindId:e.kindId,referenceId:e.referenceId};
   const v=await verify(ctx,q);
   need(v?.status==='VERIFIED',v?.status==='FORBIDDEN'?'FORBIDDEN':'DATA_UNAVAILABLE');
   need(exact(v,['status','tenantId','workspaceId','partyId','productId','caseId','kindId','referenceId','attestationId','verifiedAt','validUntil'])&&v.tenantId===ctx.tenantId&&v.workspaceId===ctx.workspaceId&&Object.entries(q).every(([k,x])=>v[k]===x)&&id(v.attestationId)&&iso(v.verifiedAt)&&iso(v.validUntil)&&v.verifiedAt<=ctx.now&&v.validUntil>ctx.now&&v.verifiedAt<v.validUntil,'DATA_UNAVAILABLE');
   need(!attestations.some(x=>x.attestationId===v.attestationId),'DATA_UNAVAILABLE');
   attestations.push({kindId:e.kindId,referenceId:e.referenceId,attestationId:v.attestationId,verifiedAt:v.verifiedAt,validUntil:v.validUntil});if(v.validUntil<validUntil)validUntil=v.validUntil;
  }
 }
 row.status={approve:'approved',reject:'rejected',return:'returned'}[d.decision];row.revision++;row.reviewedBy=ctx.actorId;row.reviewedAt=ctx.now;row.validUntil=validUntil;
 if(d.decision==='approve'){row.verificationClassification=attestations?'TRUSTED_SOURCE_ATTESTATION_OBSERVED':'DECLARED_REVIEW_ONLY';if(attestations)row.sourceAttestations=attestations;}
 row.history.push({decision:d.decision,actorId:ctx.actorId,at:ctx.now,reason:d.reason});return {status:'UPDATED',id:d.id,revision:row.revision};
}
export function completionView(s,ctx,allowed){
 const can=x=>ctx.accessMode==='scoped'&&(allowed(x.partyId,'kyc-submit')||allowed(x.partyId,'kyc-review'))&&!(s.partyLinks??[]).some(l=>l.sourceId===x.partyId&&l.status==='active');
 return {kycCases:(s.kycCases??[]).filter(can).map(x=>({...x,verificationClassification:x.status==='approved'?(x.verificationClassification??'DECLARED_REVIEW_ONLY'):null,effectiveStatus:x.status==='approved'&&x.validUntil<=ctx.now?'expired':x.status}))};
}
export function catalogueQuote(s,ctx,d,p,total){
 need(exact(d,['id','partyId','policyId','version','title','items'])&&id(d.id)&&txt(d.title,200)&&Array.isArray(d.items)&&d.items.length>0&&d.items.length<=100);activeParty(s,d.partyId);
 need(!s.documents.some(x=>x.id===d.id),'ALREADY_EXISTS');const seen=new Set(),lines=[];
 for(const q of d.items){need(exact(q,['itemId','quantity'])&&id(q.itemId)&&ver(q.quantity)&&!seen.has(q.itemId));seen.add(q.itemId);const item=p.value.items.find(x=>x.id===q.itemId&&x.active);need(item,'CONFIGURATION_REQUIRED');lines.push({label:item.label,quantity:q.quantity,unitMinor:item.unitMinor})}
 const totalMinor=total(lines);s.documents.push({id:d.id,partyId:d.partyId,kind:'quote',version:1,title:d.title,currency:p.value.currency,lines,totalMinor,status:'draft',createdAt:ctx.now,createdBy:ctx.actorId,catalogueRef:{id:p.id,version:p.version,items:d.items}});
 return {status:'DRAFT',id:d.id,version:1,totalMinor};
}
export function knowledgeSearch(ctx,d,p){
 need(exact(d,['policyId','version','query','category'])&&typeof d.query==='string'&&d.query.length<=200&&(d.category===null||id(d.category)));
 const q=d.query.trim().toLocaleLowerCase('fr');return {status:'OK',articles:p.value.articles.filter(x=>(d.category===null||x.category===d.category)&&(!q||(x.title+' '+x.body).toLocaleLowerCase('fr').includes(q))).slice(0,30).map(x=>({...x,policyId:p.id,version:p.version}))};
}
export function reopenTicket(s,ctx,d,p){
 need(exact(d,['id','reason','policyId','version','expectedCycle'])&&id(d.id)&&txt(d.reason,500)&&ver(d.expectedCycle));
 const t=s.tickets.find(x=>x.id===d.id);need(t,'NOT_FOUND');activeParty(s,t.partyId);need(t.status==='closed','INVALID_TRANSITION');need((t.cycle??1)===d.expectedCycle&&d.expectedCycle<Number.MAX_SAFE_INTEGER,'STALE_REVISION');need(p.value.category===t.category&&p.value.priority===t.priority,'CONFIGURATION_REQUIRED');
 (t.closedCycles??=[]).push({cycle:t.cycle??1,policyId:t.policyId,version:t.version,openedAt:t.reopenedAt??t.createdAt,responseDueAt:t.responseDueAt,resolutionDueAt:t.resolutionDueAt,firstResponseAt:t.firstResponseAt??null,closedAt:t.closedAt,closeReason:t.closeReason,assigneeId:t.assigneeId,escalations:t.escalations??[]});
 t.cycle=d.expectedCycle+1;t.policyId=p.id;t.version=p.version;t.status='open';t.reopenedAt=ctx.now;t.reopenedBy=ctx.actorId;t.reopenReason=d.reason;
 const deadline=m=>p.value.calendar?workingDeadline(p.value.calendar,ctx.now,m):new Date(Date.parse(ctx.now)+m*60000).toISOString();
 t.responseDueAt=deadline(p.value.responseMinutes);t.resolutionDueAt=deadline(p.value.resolutionMinutes);delete t.firstResponseAt;delete t.closedAt;delete t.closeReason;delete t.assignedAt;t.assigneeId=null;t.escalations=[];
 return {status:'UPDATED',id:t.id,cycle:t.cycle};
}
