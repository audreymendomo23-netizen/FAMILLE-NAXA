// Closure pass 3: temporal allocation, native invoice observation, support feedback and KYC freshness.
import {organizationAt} from './organization-contract.mjs';
import {partyAccess} from './portfolio-reference.mjs';
import {activeParty} from './business-extension.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const money=x=>typeof x==='string'&&/^(0|[1-9]\d{0,29})$/.test(x);
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const missing=()=>({status:'DATA_UNAVAILABLE'});
export const closure3Kinds=['temporal-capacity','invoice-source','ticket-survey'];
export function validateClosure3(kind,v){
 if(kind==='temporal-capacity'){
  need(exact(v,['assignmentsId','assignmentsVersion','rootId','productId','periodStart','periodEnd','segments'])&&[v.assignmentsId,v.rootId,v.productId].every(id)&&uint(v.assignmentsVersion)&&v.assignmentsVersion>0&&iso(v.periodStart)&&iso(v.periodEnd)&&v.periodStart<v.periodEnd&&Array.isArray(v.segments)&&v.segments.length>0&&v.segments.length<=200);
  const seen=new Set();for(const x of v.segments){need(exact(x,['assignmentId','plannedMinutes','absenceMinutes','potentialBps'])&&id(x.assignmentId)&&!seen.has(x.assignmentId)&&uint(x.plannedMinutes)&&x.plannedMinutes<=525600&&uint(x.absenceMinutes)&&x.absenceMinutes<=x.plannedMinutes&&uint(x.potentialBps)&&x.potentialBps<=10000);seen.add(x.assignmentId)}
 }else if(kind==='invoice-source')need(exact(v,['productId','currency','maxAgeMinutes'])&&id(v.productId)&&typeof v.currency==='string'&&/^[A-Z]{3}$/.test(v.currency)&&uint(v.maxAgeMinutes)&&v.maxAgeMinutes>=1&&v.maxAgeMinutes<=1440);
 else if(kind==='ticket-survey')need(exact(v,['scaleMax','satisfiedAt','maxDays'])&&uint(v.scaleMax)&&v.scaleMax>=2&&v.scaleMax<=10&&uint(v.satisfiedAt)&&v.satisfiedAt>=1&&v.satisfiedAt<=v.scaleMax&&uint(v.maxDays)&&v.maxDays>=1&&v.maxDays<=365);
 else throw Error('INVALID_INPUT');
}
export function temporalCapacity(s,ctx,d,p){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.some(x=>['config-author','config-approve'].includes(x)),'FORBIDDEN');
 need(exact(d,['policyId','version','total'])&&money(d.total));
 const v=p.value,a=s.policies.find(x=>x.id===v.assignmentsId&&x.kind==='organization-assignments'&&x.version===v.assignmentsVersion&&x.status==='published');
 need(a&&!s.policies.some(x=>x.id===a.id&&x.kind===a.kind&&x.version>a.version&&x.status==='published'),'CONFIGURATION_REQUIRED');
 const {nodes}=organizationAt(s,ctx,a,v.periodStart);need(nodes.has(v.rootId),'CONFIGURATION_REQUIRED');
 const inside=x=>{let n=nodes.get(x);while(n){if(n.id===v.rootId)return true;n=nodes.get(n.parentId)}return false};
 const candidates=a.value.assignments.filter(x=>x.profile==='commercial'&&inside(x.unitId)&&x.start<v.periodEnd&&(x.end===null||v.periodStart<x.end));
 need(candidates.length===v.segments.length&&candidates.every(x=>v.segments.some(y=>y.assignmentId===x.id)&&(ctx.eligibleLearners??[]).some(y=>y.actorId===x.actorId&&y.profile==='commercial')),'CONFIGURATION_REQUIRED');
 const rows=candidates.map(x=>{const z=v.segments.find(y=>y.assignmentId===x.id),from=x.start>v.periodStart?x.start:v.periodStart,until=x.end!==null&&x.end<v.periodEnd?x.end:v.periodEnd;
  need(z.plannedMinutes<=Math.floor((Date.parse(until)-Date.parse(from))/60000),'INVALID_INPUT');
  return {assignmentId:x.id,actorId:x.actorId,unitId:x.unitId,from,until,availableMinutes:z.plannedMinutes-z.absenceMinutes,weight:BigInt(z.plannedMinutes-z.absenceMinutes)*BigInt(z.potentialBps)};
 });
 const sum=rows.reduce((a,x)=>a+x.weight,0n),total=BigInt(d.total);need(sum>0n,'CONFIGURATION_REQUIRED');
 for(const x of rows){x.target=total*x.weight/sum;x.remainder=total*x.weight%sum}
 let left=total-rows.reduce((a,x)=>a+x.target,0n);rows.sort((a,b)=>a.remainder>b.remainder?-1:a.remainder<b.remainder?1:a.assignmentId<b.assignmentId?-1:a.assignmentId>b.assignmentId?1:0);
 for(const x of rows){if(left===0n)break;x.target++;left--}need(left===0n,'DATA_UNAVAILABLE');
 const people=new Map(),units=new Map();for(const x of rows){people.set(x.actorId,(people.get(x.actorId)??0n)+x.target);units.set(x.unitId,(units.get(x.unitId)??0n)+x.target)}
 const output=m=>[...m.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([id,target])=>({id,target:target.toString()}));
 return {status:'OK',classification:'TEMPORAL_CAPACITY_SIMULATION_NOT_PUBLISHED_TARGET',total:d.total,productId:v.productId,periodStart:v.periodStart,periodEnd:v.periodEnd,segments:rows.sort((a,b)=>a.from.localeCompare(b.from)||a.assignmentId.localeCompare(b.assignmentId)).map(({assignmentId,actorId,unitId,from,until,availableMinutes,target})=>({assignmentId,actorId,unitId,from,until,availableMinutes,target:target.toString()})),people:output(people),units:output(units)};
}
export async function invoiceRead(s,ctx,d,p,read){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('documents')&&partyAccess(s,ctx,d.partyId,'documents'),'FORBIDDEN');
 need(exact(d,['partyId','policyId','version','from','until'])&&id(d.partyId)&&iso(d.from)&&iso(d.until)&&d.from<d.until&&d.until<=ctx.now&&Date.parse(d.until)-Date.parse(d.from)<=366*86400000);
 activeParty(s,d.partyId);if(typeof read!=='function')return missing();
 const q={partyId:d.partyId,productId:p.value.productId,currency:p.value.currency,from:d.from,until:d.until};let r;
 try{r=await read(ctx,q)}catch{return missing()}
 if(r?.status==='FORBIDDEN')return {status:'FORBIDDEN'};
 if(!exact(r,['status','tenantId','workspaceId','actorId',...Object.keys(q),'observedAt','coverageId','complete','invoices'])||r.status!=='OK'||r.tenantId!==ctx.tenantId||r.workspaceId!==ctx.workspaceId||r.actorId!==ctx.actorId||Object.entries(q).some(([k,v])=>r[k]!==v)||!iso(r.observedAt)||r.observedAt<d.until||r.observedAt>ctx.now||Date.parse(ctx.now)-Date.parse(r.observedAt)>p.value.maxAgeMinutes*60000||!id(r.coverageId)||r.complete!==true||!Array.isArray(r.invoices)||r.invoices.length>1000)return missing();
 const seen=new Set(),numbers=new Set();let net=0n,tax=0n;
 for(const x of r.invoices){if(!exact(x,['invoiceId','number','issuedAt','netMinor','taxMinor','totalMinor','status'])||!id(x.invoiceId)||seen.has(x.invoiceId)||!id(x.number)||numbers.has(x.number)||!iso(x.issuedAt)||x.issuedAt<d.from||x.issuedAt>=d.until||x.status!=='ISSUED_CURRENT'||![x.netMinor,x.taxMinor,x.totalMinor].every(money)||BigInt(x.netMinor)+BigInt(x.taxMinor)!==BigInt(x.totalMinor))return missing();seen.add(x.invoiceId);numbers.add(x.number);net+=BigInt(x.netMinor);tax+=BigInt(x.taxMinor)}
 return {status:'OK',classification:'SOURCE_ISSUED_INVOICE_OBSERVATION_NOT_PAYMENT_OR_LEDGER',currency:q.currency,coverageId:r.coverageId,observedAt:r.observedAt,count:seen.size,netMinor:net.toString(),taxMinor:tax.toString(),totalMinor:(net+tax).toString(),invoices:r.invoices};
}
export function ticketSurvey(s,ctx,d,p){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('support'),'FORBIDDEN');
 need(exact(d,['id','policyId','version','cycle','score','respondedAt','consentRef','evidenceRef'])&&id(d.id)&&uint(d.cycle)&&d.cycle>0&&uint(d.score)&&d.score<=p.value.scaleMax&&iso(d.respondedAt)&&d.respondedAt<=ctx.now&&id(d.consentRef)&&id(d.evidenceRef));
 const t=s.tickets.find(x=>x.id===d.id);need(t&&partyAccess(s,ctx,t.partyId,'support'),'FORBIDDEN');activeParty(s,t.partyId);
 need(t.status==='closed'&&(t.cycle??1)===d.cycle&&iso(t.closedAt)&&t.closedAt<=d.respondedAt&&Date.parse(d.respondedAt)-Date.parse(t.closedAt)<=p.value.maxDays*86400000,'INVALID_TRANSITION');
 const rows=s.ticketSurveys??=[];need(!rows.some(x=>x.ticketId===t.id&&x.cycle===d.cycle||x.partyId===t.partyId&&x.evidenceRef===d.evidenceRef),'ALREADY_EXISTS');
 rows.push({ticketId:t.id,partyId:t.partyId,cycle:d.cycle,policyId:p.id,version:p.version,score:d.score,scaleMax:p.value.scaleMax,satisfied:d.score>=p.value.satisfiedAt,respondedAt:d.respondedAt,consentRef:d.consentRef,evidenceRef:d.evidenceRef,recordedBy:ctx.actorId,recordedAt:ctx.now,classification:'DECLARED_TICKET_FEEDBACK'});
 return {status:'RECORDED',id:t.id,classification:'DECLARED_TICKET_FEEDBACK'};
}
export function surveyView(s,ctx){return ctx.accessMode==='scoped'&&ctx.capabilities.includes('support')?(s.ticketSurveys??[]).filter(x=>partyAccess(s,ctx,x.partyId,'support')&&!(s.partyLinks??[]).some(l=>l.sourceId===x.partyId&&l.status==='active')).map(({ticketId,partyId,cycle,score,scaleMax,satisfied,respondedAt,classification})=>({ticketId,partyId,cycle,score,scaleMax,satisfied,respondedAt,classification})):[]}
export async function recheckKyc(s,ctx,d,p,verify){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('kyc-review')&&partyAccess(s,ctx,d.partyId,'kyc-review'),'FORBIDDEN');
 need(exact(d,['id','partyId','policyId','version'])&&id(d.id)&&id(d.partyId));activeParty(s,d.partyId);
 const r=(s.kycCases??[]).find(x=>x.id===d.id&&x.partyId===d.partyId&&x.policyId===p.id&&x.version===p.version);
 need(r&&r.status==='approved'&&r.verificationClassification==='TRUSTED_SOURCE_ATTESTATION_OBSERVED','CONFIGURATION_REQUIRED');
 if(r.validUntil<=ctx.now)return {status:'EXPIRED',id:r.id};
 if(typeof verify!=='function'||!Array.isArray(r.sourceAttestations)||r.sourceAttestations.length!==p.value.requiredEvidence.length)return missing();
 for(const x of r.sourceAttestations){const q={partyId:r.partyId,productId:r.productId,caseId:r.id,kindId:x.kindId,referenceId:x.referenceId};let z;try{z=await verify(ctx,q)}catch{return missing()}
  if(z?.status==='FORBIDDEN')return {status:'FORBIDDEN'};
  if(!exact(z,['status','tenantId','workspaceId',...Object.keys(q),'attestationId','verifiedAt','validUntil'])||z.status!=='VERIFIED'||z.tenantId!==ctx.tenantId||z.workspaceId!==ctx.workspaceId||Object.entries(q).some(([k,v])=>z[k]!==v)||z.attestationId!==x.attestationId||z.verifiedAt!==x.verifiedAt||z.validUntil!==x.validUntil||!iso(z.validUntil)||z.validUntil<=ctx.now)return missing();
 }
 return {status:'OK',classification:'CURRENT_SOURCE_ATTESTATIONS_REOBSERVED',id:r.id,validUntil:r.validUntil,observedAt:ctx.now};
}

export async function temporalActuals(s,ctx,d,p,project,projectBatch){
 need(exact(d,['policyId','version','total','currency','asOf','knownAt','metric'])&&typeof d.currency==='string'&&/^[A-Z]{3}$/.test(d.currency)&&iso(d.asOf)&&iso(d.knownAt)&&p.value.periodEnd<=d.asOf&&d.asOf<=d.knownAt&&d.knownAt<=ctx.now&&['net_count','net_minor'].includes(d.metric));
 const plan=temporalCapacity(s,ctx,{policyId:d.policyId,version:d.version,total:d.total},p);
 const queries=plan.segments.map(row=>({tenantId:ctx.tenantId,commercialId:row.actorId,productId:plan.productId,currency:d.currency,periodStart:row.from,periodEnd:row.until,asOf:d.asOf,knownAt:d.knownAt}));
 let facts,atomic=false;
 try{
  if(typeof projectBatch==='function'){
   const snapshot=await projectBatch(ctx,queries);
   if(snapshot?.status==='FORBIDDEN')return {status:'FORBIDDEN'};
   if(snapshot?.status!=='OK'||snapshot.consistency!=='REPEATABLE_READ'||!Array.isArray(snapshot.facts)||snapshot.facts.length!==queries.length)return missing();
   facts=snapshot.facts;atomic=true;
  }else if(typeof project==='function'){facts=[];for(const q of queries)facts.push(await project(ctx,q))}
  else return missing();
 }catch{return missing()}
 const refs=new Set(),people=new Map(),units=new Map(),segments=[];
 const add=(map,id,target,actual)=>{const old=map.get(id)??{target:0n,actual:0n};map.set(id,{target:old.target+target,actual:old.actual+actual})};
 for(let i=0;i<plan.segments.length;i++){
  const row=plan.segments[i],q=queries[i],f=facts[i];
  if(f?.status==='FORBIDDEN')return {status:'FORBIDDEN'};
  const value=f?.[d.metric==='net_count'?'netCount':'netMinor'];
  if(f?.status!=='OK'||!['tenantId','commercialId','productId','currency'].every(k=>f[k]===q[k])||!id(f.coverageId)||!money(value)||!Array.isArray(f.eventRefs)||f.eventRefs.length>10000)return missing();
  for(const ref of f.eventRefs){if(!Array.isArray(ref)||ref.length!==3||!ref.every(id)||!['sale.confirmed','sale.reversed'].includes(ref[2]))return missing();const k=JSON.stringify(ref.slice(0,2));if(refs.has(k))return missing();refs.add(k)}
  const actual=BigInt(value),target=BigInt(row.target);add(people,row.actorId,target,actual);add(units,row.unitId,target,actual);
  segments.push({...row,actual:value,coverageId:f.coverageId});
 }
 const out=map=>[...map.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([id,x])=>({id,target:x.target.toString(),actual:x.actual.toString()}));
 return {status:'OK',classification:atomic?'TEMPORAL_ATOMIC_SOURCE_PROJECTION_NOT_PUBLISHED_TARGET':'TEMPORAL_SEGMENT_SOURCE_PROJECTIONS_NOT_ATOMIC_OR_PUBLISHED_TARGET',consistency:atomic?'REPEATABLE_READ':'SEPARATE_READS',metric:d.metric,currency:d.currency,totalTarget:plan.total,totalActual:[...people.values()].reduce((n,x)=>n+x.actual,0n).toString(),segments,people:out(people),units:out(units),asOf:d.asOf,knownAt:d.knownAt};
}
function currentSurveyPolicy(s,id,version){
 const p=s.policies.find(x=>x.kind==='ticket-survey'&&x.id===id&&x.version===version&&x.status==='published');
 return p&&!s.policies.some(x=>x.kind===p.kind&&x.id===p.id&&x.version>p.version&&x.status==='published')?p:null;
}
function surveyEligible(t,cycle,p,now){return t?.status==='closed'&&(t.cycle??1)===cycle&&iso(t.closedAt)&&t.closedAt<=now&&Date.parse(now)-Date.parse(t.closedAt)<=p.value.maxDays*86400000}
export function inviteTicketSurvey(s,ctx,d,p){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('support'),'FORBIDDEN');
 need(exact(d,['id','policyId','version','cycle'])&&id(d.id)&&uint(d.cycle)&&d.cycle>0);
 const t=s.tickets.find(x=>x.id===d.id);need(t&&partyAccess(s,ctx,t.partyId,'support'),'FORBIDDEN');activeParty(s,t.partyId);
 need(surveyEligible(t,d.cycle,p,ctx.now),'INVALID_TRANSITION');
 const rows=s.ticketSurveyInvites??=[];
 need(!rows.some(x=>x.ticketId===t.id&&x.cycle===d.cycle)&&!(s.ticketSurveys??[]).some(x=>x.ticketId===t.id&&x.cycle===d.cycle),'ALREADY_EXISTS');
 rows.push({ticketId:t.id,partyId:t.partyId,cycle:d.cycle,policyId:p.id,version:p.version,invitedAt:ctx.now,invitedBy:ctx.actorId});
 return {status:'CREATED',id:t.id,classification:'PORTAL_SURVEY_INVITATION'};
}
export function portalSurveyView(s,partyId,now){
 if(!iso(now))return [];
 return (s.ticketSurveyInvites??[]).filter(x=>x.partyId===partyId).flatMap(x=>{
  const p=currentSurveyPolicy(s,x.policyId,x.version),t=s.tickets.find(y=>y.id===x.ticketId&&y.partyId===partyId);
  if(!p||!surveyEligible(t,x.cycle,p,now)||(s.ticketSurveys??[]).some(y=>y.ticketId===x.ticketId&&y.cycle===x.cycle))return [];
  return [{ticketId:x.ticketId,cycle:x.cycle,subject:t.subject,scaleMax:p.value.scaleMax}];
 });
}
export function portalSurveyCommand(s,ctx,command){
 const d=command.data;need(exact(d,['ticketId','cycle','score','consent'])&&id(d.ticketId)&&uint(d.cycle)&&d.cycle>0&&uint(d.score)&&d.consent===true);
 activeParty(s,ctx.partyId);
 const invite=(s.ticketSurveyInvites??[]).find(x=>x.partyId===ctx.partyId&&x.ticketId===d.ticketId&&x.cycle===d.cycle);need(invite,'FORBIDDEN');
 const prior=(s.ticketSurveys??[]).find(x=>x.ticketId===d.ticketId&&x.cycle===d.cycle);
 if(prior){need(prior.partyId===ctx.partyId&&prior.classification==='DIRECT_AUTHENTICATED_PORTAL_FEEDBACK'&&prior.evidenceRef===command.requestId&&prior.recordedBy===ctx.actorId&&prior.score===d.score,'ALREADY_EXISTS');return {state:s,changed:false,result:{status:'RECORDED',id:d.ticketId,replayed:true}}}
 const p=currentSurveyPolicy(s,invite.policyId,invite.version),t=s.tickets.find(x=>x.id===d.ticketId&&x.partyId===ctx.partyId);
 need(p&&surveyEligible(t,d.cycle,p,ctx.now),'INVALID_TRANSITION');need(d.score<=p.value.scaleMax);
 const next=structuredClone(s);(next.ticketSurveys??=[]).push({ticketId:t.id,partyId:ctx.partyId,cycle:d.cycle,policyId:p.id,version:p.version,score:d.score,scaleMax:p.value.scaleMax,satisfied:d.score>=p.value.satisfiedAt,respondedAt:ctx.now,consentRef:command.requestId,evidenceRef:command.requestId,recordedBy:ctx.actorId,recordedAt:ctx.now,classification:'DIRECT_AUTHENTICATED_PORTAL_FEEDBACK'});
 return {state:next,changed:true,result:{status:'RECORDED',id:t.id,classification:'DIRECT_AUTHENTICATED_PORTAL_FEEDBACK'}};
}
