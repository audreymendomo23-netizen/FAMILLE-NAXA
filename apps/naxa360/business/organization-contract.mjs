// Organization and recurring contractual intent; never creates an IAM grant or payable invoice.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const ver=x=>uint(x)&&x>0;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const profiles=['commercial','supervisor','manager','director'];
export const governanceKinds=['organization-assignments','contract-recurrence','organization-projection'];
export function validateGovernance(kind,v){
 if(kind==='organization-assignments'){
  need(exact(v,['planId','planVersion','assignments'])&&id(v.planId)&&ver(v.planVersion)&&Array.isArray(v.assignments)&&v.assignments.length>0&&v.assignments.length<=200);
  const seen=new Set();for(const x of v.assignments){need(exact(x,['id','actorId','profile','unitId','start','end'])&&id(x.id)&&!seen.has(x.id)&&id(x.actorId)&&profiles.includes(x.profile)&&id(x.unitId)&&iso(x.start)&&(x.end===null||iso(x.end)&&x.start<x.end));seen.add(x.id)}
  for(let i=0;i<v.assignments.length;i++)for(let j=i+1;j<v.assignments.length;j++){const a=v.assignments[i],b=v.assignments[j];need(!(a.actorId===b.actorId&&(a.end===null||b.start<a.end)&&(b.end===null||a.start<b.end)))}
 }else if(kind==='organization-projection')need(exact(v,['assignmentsId','assignmentsVersion','rootId','productId','profile'])&&id(v.assignmentsId)&&ver(v.assignmentsVersion)&&id(v.rootId)&&id(v.productId)&&['supervisor','manager','director'].includes(v.profile));
 else if(kind==='contract-recurrence')need(exact(v,['intervalMonths','maxOccurrences'])&&ver(v.intervalMonths)&&v.intervalMonths<=12&&ver(v.maxOccurrences)&&v.maxOccurrences<=120);
 else throw Error('INVALID_CONFIGURATION');
}
export function organizationAt(s,ctx,p,asOf){
 const v=p.value,plan=s.policies.find(x=>x.id===v.planId&&x.kind==='organization-plan'&&x.version===v.planVersion&&x.status==='published');
 need(plan&&!s.policies.some(x=>x.id===plan.id&&x.kind===plan.kind&&x.status==='published'&&x.version>plan.version),'CONFIGURATION_REQUIRED');
 const nodes=new Map(plan.value.nodes.map(x=>[x.id,x]));need(v.assignments.every(x=>nodes.has(x.unitId)),'CONFIGURATION_REQUIRED');
 const roster=ctx.eligibleLearners??[],assignments=v.assignments.filter(x=>x.start<=asOf&&(x.end===null||asOf<x.end)&&roster.some(r=>r.actorId===x.actorId&&r.profile===x.profile));
 return {nodes,assignments};
}
export function authorizedReviewPair(s,ctx,p){
 const ref=p.value.organization;if(!ref)return true;
 const a=s.policies.find(x=>x.id===ref.id&&x.version===ref.version&&x.kind==='organization-assignments'&&x.status==='published');
 if(!a||s.policies.some(x=>x.id===a.id&&x.kind===a.kind&&x.status==='published'&&x.version>a.version))return false;
 try{
  const {nodes,assignments}=organizationAt(s,ctx,a,ctx.now),v=p.value;
  const subject=assignments.find(x=>x.actorId===v.subjectId&&x.profile===v.subjectProfile),reviewer=assignments.find(x=>x.actorId===v.reviewerId&&x.profile===v.reviewerProfile);
  if(!subject||!reviewer)return false;
  let n=nodes.get(subject.unitId);while(n){if(n.id===reviewer.unitId)return true;n=nodes.get(n.parentId)}return false;
 }catch{return false}
}
export function organizationRead(s,ctx,d,p){
 need(exact(d,['policyId','version','asOf'])&&iso(d.asOf)&&d.asOf<=ctx.now&&ctx.capabilities.some(x=>['config-author','config-approve'].includes(x)),'FORBIDDEN');
 const {nodes,assignments}=organizationAt(s,ctx,p,d.asOf);return {status:'OK',classification:'CONFIGURED_ASSIGNMENTS_CURRENT_ROLE_CHECK_NO_IAM_GRANT',asOf:d.asOf,nodes:[...nodes.values()],assignments};
}
function occurrence(anchor,months){
 const t=new Date(anchor),day=t.getUTCDate();t.setUTCDate(1);t.setUTCMonth(t.getUTCMonth()+months);const last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();t.setUTCDate(Math.min(day,last));return t.toISOString();
}
export function recurringContract(s,ctx,d,p){
 need(exact(d,['id','documentId','documentVersion','policyId','version','anchor','count'])&&id(d.id)&&id(d.documentId)&&ver(d.documentVersion)&&iso(d.anchor)&&d.anchor>=ctx.now&&ver(d.count)&&d.count<=p.value.maxOccurrences);
 const doc=s.documents.find(x=>x.id===d.documentId&&x.version===d.documentVersion);need(doc&&doc.kind==='contract'&&doc.status==='issued'&&doc.issuedDigest,'CONFIGURATION_REQUIRED');
 const rows=s.contractSchedules??=[];need(!rows.some(x=>x.id===d.id||x.documentId===doc.id&&x.documentVersion===doc.version),'ALREADY_EXISTS');
 const dates=Array.from({length:d.count},(_,i)=>occurrence(d.anchor,i*p.value.intervalMonths));
 const row={...d,partyId:doc.partyId,issuedDigest:doc.issuedDigest,createdAt:ctx.now,createdBy:ctx.actorId,classification:'CONTRACTUAL_FORECAST_NOT_INVOICE_OR_PAYMENT',currency:doc.currency,occurrences:dates.map(at=>({at,amountMinor:doc.totalMinor}))};
 rows.push(row);return {status:'CREATED',id:row.id,count:row.occurrences.length,classification:row.classification};
}
export function contractScheduleView(s,allowed){return (s.contractSchedules??[]).filter(x=>allowed(x.partyId,'documents')&&!(s.partyLinks??[]).some(l=>l.sourceId===x.partyId&&l.status==='active'))}

// Validate that the configured temporal organization and the authorized canonical cascade agree.
// Does not grant access, rebuild source facts or silently reconcile mismatched cohorts.
export async function organizationProjection(s,ctx,d,p,read){
 need(exact(d,['policyId','version','asOf'])&&iso(d.asOf)&&d.asOf<=ctx.now&&ctx.accessMode==='scoped'&&ctx.capabilities.includes(p.value.profile),'FORBIDDEN');
 const v=p.value,a=s.policies.find(x=>x.id===v.assignmentsId&&x.version===v.assignmentsVersion&&x.kind==='organization-assignments'&&x.status==='published');
 need(a&&!s.policies.some(x=>x.id===a.id&&x.kind===a.kind&&x.status==='published'&&x.version>a.version),'CONFIGURATION_REQUIRED');
 const at=organizationAt(s,ctx,a,d.asOf),current=organizationAt(s,ctx,a,ctx.now);
 const matches=x=>x.actorId===ctx.actorId&&x.profile===v.profile&&x.unitId===v.rootId;
 need(at.assignments.some(matches)&&current.assignments.some(matches),'FORBIDDEN');
 if(typeof read!=='function')return {status:'DATA_UNAVAILABLE'};
 const r=await read(ctx,{rootId:v.rootId,productId:v.productId,asOf:d.asOf});
 if(r?.status!=='OK')return {status:['FORBIDDEN','FORBIDDEN_OR_UNCONFIGURED'].includes(r?.status)?'FORBIDDEN':['ALLOCATION_MISMATCH','CONFIGURATION_REQUIRED'].includes(r?.status)?r.status:'DATA_UNAVAILABLE'};
 if(r.rootId!==v.rootId||r.asOf!==d.asOf||r.consistency!=='REPEATABLE_READ'||!iso(r.periodStart)||!iso(r.periodEnd)||!iso(r.knownAt)||r.periodStart>=r.periodEnd||r.periodEnd>r.asOf||r.knownAt<r.asOf||r.knownAt>ctx.now||!Array.isArray(r.rows))return {status:'DATA_UNAVAILABLE'};
 const desc=x=>{let n=at.nodes.get(x);while(n){if(n.id===v.rootId)return true;n=at.nodes.get(n.parentId)}return false};
 const expected=new Map([...at.nodes.values()].filter(n=>desc(n.id)).map(n=>['unit:'+n.id,n.id===v.rootId?null:n.parentId]));
 const members=a.value.assignments.filter(x=>x.profile==='commercial'&&desc(x.unitId)&&x.start<r.periodEnd&&(x.end===null||r.periodStart<x.end));
 // No current or historical grant is inferred from the plan. Refuse periods with mutations.
 if(!members.length||members.some(x=>x.start>r.periodStart||x.end!==null&&x.end<=d.asOf||!at.assignments.some(y=>y.id===x.id)))return {status:'CONFIGURATION_REQUIRED',reason:'ORGANIZATION_PERIOD_NOT_STABLE'};
 for(const x of members)expected.set('personal:'+x.actorId,x.unitId);
 const seen=new Set();for(const x of r.rows){
  const key=x.kind+':'+x.id,policy=x.calculation?.policy;
  if(seen.has(key)||!expected.has(key)||expected.get(key)!==x.parentId||policy?.tenantId!==ctx.tenantId||policy.scope?.productId!==v.productId||policy.scope?.[x.kind==='unit'?'unitId':'assignmentId']!==x.id)return {status:'ALLOCATION_MISMATCH',reason:'CONFIGURED_ORGANIZATION_DIFFERS_FROM_SOURCE'};
  seen.add(key);
 }
 if(seen.size!==expected.size)return {status:'ALLOCATION_MISMATCH',reason:'CONFIGURED_ORGANIZATION_DIFFERS_FROM_SOURCE'};
 const root=r.rows.find(x=>x.kind==='unit'&&x.id===v.rootId);need(root&&typeof root.actual==='string'&&typeof root.target==='string','DATA_UNAVAILABLE');
 return {status:'OK',classification:'AUTHORIZED_COHORT_MATCH_NO_IAM_GRANT',rootId:v.rootId,productId:v.productId,asOf:d.asOf,knownAt:r.knownAt,cohortVersion:r.cohortVersion??null,assignmentVersion:a.version,units:[...expected.keys()].filter(x=>x.startsWith('unit:')).length,commercials:members.length,actual:root.actual,target:root.target,currency:r.currency,metric:r.metric,coverageId:root.coverageId};
}

// Build a team_cohort-compatible candidate from governed assignments, never create database grants.
// The administrator must provision the approved candidate in the canonical source separately.
function cohortCandidate(s,ctx,d,p){
 need(ctx.accessMode==='scoped','FORBIDDEN');
 need(exact(d,['id','policyId','version','periodStart','periodEnd','asOf','knownAt','currency','metric'])&&id(d.id)&&[d.periodStart,d.periodEnd,d.asOf,d.knownAt].every(iso)&&d.periodStart<d.periodEnd&&d.periodEnd<=d.asOf&&d.asOf<=d.knownAt&&d.knownAt<=ctx.now&&/^[A-Z]{3}$/.test(d.currency)&&['net_count','net_minor'].includes(d.metric));
 const v=p.value,a=s.policies.find(x=>x.id===v.assignmentsId&&x.version===v.assignmentsVersion&&x.kind==='organization-assignments'&&x.status==='published');
 need(a&&!s.policies.some(x=>x.id===a.id&&x.kind===a.kind&&x.status==='published'&&x.version>a.version),'CONFIGURATION_REQUIRED');
 const at=organizationAt(s,ctx,a,d.asOf);
 need(at.nodes.has(v.rootId)&&at.assignments.some(x=>x.profile===v.profile&&x.unitId===v.rootId),'CONFIGURATION_REQUIRED');
 const desc=x=>{let n=at.nodes.get(x);while(n){if(n.id===v.rootId)return true;n=at.nodes.get(n.parentId)}return false};
 const nodes=[...at.nodes.values()].filter(x=>desc(x.id)).map(x=>({tenantId:ctx.tenantId,id:x.id,parentId:x.id===v.rootId?null:x.parentId})).sort((x,y)=>x.id.localeCompare(y.id));
 const members=a.value.assignments.filter(x=>x.profile==='commercial'&&desc(x.unitId)&&x.start<d.periodEnd&&(x.end===null||d.periodStart<x.end));
 need(members.length>0&&members.every(x=>x.start<=d.periodStart&&(x.end===null||x.end>d.asOf)&&at.assignments.some(y=>y.id===x.id)),'CONFIGURATION_REQUIRED');
 const assignments=members.map(x=>({tenantId:ctx.tenantId,commercialId:x.actorId,unitId:x.unitId})).sort((x,y)=>x.commercialId.localeCompare(y.commercialId));
 need(new Set(assignments.map(x=>x.commercialId)).size===assignments.length,'CONFIGURATION_REQUIRED');
 return {tenantId:ctx.tenantId,rootId:v.rootId,productId:v.productId,asOf:d.asOf,currency:d.currency,periodStart:d.periodStart,periodEnd:d.periodEnd,knownAt:d.knownAt,metric:d.metric,nodes,assignments,planId:a.value.planId,planVersion:a.value.planVersion,assignmentsId:a.id,assignmentsVersion:a.version};
}
// An approval is a historical decision, not a perpetual authorization to provision.
// JSONB canonicalizes object key order; compare recursively sorted objects, preserving array order and values.
const canonicalCohort=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
function cohortStillCurrent(s,ctx,row){
 try{
  const p=s.policies.find(x=>x.id===row.policyId&&x.kind==='organization-projection'&&x.version===row.version&&x.status==='published');
  if(!p||s.policies.some(x=>x.id===p.id&&x.kind===p.kind&&x.status==='published'&&x.version>p.version))return false;
  return canonicalCohort(cohortCandidate(s,ctx,row.input,p))===canonicalCohort(row.candidate);
 }catch{return false}
}
export function cohortProposalView(s,ctx){
 if(ctx.accessMode!=='scoped'||!ctx.capabilities.some(x=>['config-author','config-approve'].includes(x)))return [];
 return (s.organizationCohortProposals??[]).map(row=>({...row,exportEligible:row.status==='approved'&&cohortStillCurrent(s,ctx,row),classification:row.status==='approved'&&!cohortStillCurrent(s,ctx,row)?'COHORT_APPROVAL_STALE_NOT_PROVISIONABLE':row.classification}));
}
export function cohortProposalCommand(s,ctx,a,d,p){
 need(ctx.accessMode==='scoped','FORBIDDEN');const rows=s.organizationCohortProposals??=[];
 if(a==='organization-cohort-propose'){
  const candidate=cohortCandidate(s,ctx,d,p);
  need(!rows.some(x=>x.id===d.id||x.status!=='rejected'&&cohortStillCurrent(s,ctx,x)&&x.candidate.rootId===candidate.rootId&&x.candidate.productId===candidate.productId&&x.candidate.asOf===candidate.asOf),'ALREADY_EXISTS');
  rows.push({id:d.id,policyId:p.id,version:p.version,input:structuredClone(d),candidate,status:'pending',revision:1,author:ctx.actorId,createdAt:ctx.now,classification:'COHORT_CANDIDATE_NOT_PROVISIONED'});return {status:'CREATED',id:d.id,revision:1};
 }
 need(exact(d,['id','policyId','version','expectedRevision','decision','reason'])&&id(d.id)&&ver(d.expectedRevision)&&['approve','reject'].includes(d.decision)&&typeof d.reason==='string'&&d.reason.trim()&&d.reason.length<=500);
 const row=rows.find(x=>x.id===d.id);need(row,'NOT_FOUND');need(row.author!==ctx.actorId,'SELF_APPROVAL');need(row.policyId===p.id&&row.version===p.version&&row.revision===d.expectedRevision,'STALE_REVISION');need(row.status==='pending','INVALID_TRANSITION');
 if(d.decision==='approve')need(canonicalCohort(cohortCandidate(s,ctx,row.input,p))===canonicalCohort(row.candidate),'STALE_REVISION');
 row.status=d.decision==='approve'?'approved':'rejected';row.revision++;row.reviewedBy=ctx.actorId;row.reviewedAt=ctx.now;row.reason=d.reason;return {status:'UPDATED',id:row.id,revision:row.revision,classification:row.classification};
}

export function checkCohortProvision(s,ctx,d,p){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('config-approve'),'FORBIDDEN');
 need(exact(d,['id','policyId','version','expectedRevision'])&&id(d.id)&&ver(d.expectedRevision));
 const row=(s.organizationCohortProposals??[]).find(x=>x.id===d.id&&x.policyId===p.id&&x.version===p.version);
 need(row&&row.reviewedBy===ctx.actorId&&row.author!==ctx.actorId,'FORBIDDEN');
 need(['approved','provisioned'].includes(row.status)&&cohortStillCurrent(s,ctx,row),'STALE_REVISION');
 return row;
}
export async function provisionCohort(s,ctx,d,p,write){
 const row=checkCohortProvision(s,ctx,d,p);
 need(row.status==='approved'&&row.revision===d.expectedRevision,'STALE_REVISION');
 need(typeof write==='function','DATA_UNAVAILABLE');
 const result=await write(ctx,structuredClone(row));
 need(result?.status==='PROVISIONED_REFERENCE','DATA_UNAVAILABLE');
 row.status='provisioned';row.revision++;row.provisionedAt=ctx.now;row.provisionedBy=ctx.actorId;row.classification='COHORT_PROVISIONED_REFERENCE_NO_IAM_GRANT';
 return {status:'PROVISIONED_REFERENCE',id:row.id,revision:row.revision,classification:row.classification};
}
