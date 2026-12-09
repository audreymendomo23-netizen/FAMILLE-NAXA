// Source evidence bound to a reviewed declaration. Historical observation, not independent audit or employment decision.
import {fieldEvidence,scoreEvidence} from './evidence-business.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const ver=x=>Number.isSafeInteger(x)&&x>=1;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
export const reviewSourceKinds=['staff-evidence-binding'];
export function validateReviewSource(kind,v){
 need(kind==='staff-evidence-binding'&&exact(v,['reviewPolicyId','reviewVersion','sourcePolicyId','sourceVersion','mode','required',...(Object.hasOwn(v,'certificationMode')?['certificationMode']:[])])&&(!Object.hasOwn(v,'certificationMode')||v.certificationMode==='atomic-review-required'&&v.mode==='score'&&v.required===true)&&id(v.reviewPolicyId)&&ver(v.reviewVersion)&&id(v.sourcePolicyId)&&ver(v.sourceVersion)&&['field','score'].includes(v.mode)&&typeof v.required==='boolean');
}
function current(s,kind,id,version){const p=s.policies.find(x=>x.kind===kind&&x.id===id&&x.version===version&&x.status==='published');need(p,'CONFIGURATION_REQUIRED');need(!s.policies.some(x=>x.kind===kind&&x.id===id&&x.status==='published'&&x.version>version),'STALE_REVISION');return p}
function checkScoreFormulas(s,src,observation){
 if(src.kind!=='score-source-preview')return;
 for(const criterion of src.value.criteria){const ref=criterion.normalizationFormula;if(!ref)continue;
  current(s,'formula-studio',ref.id,ref.version);
  const item=observation?.items?.find(x=>x.metricId===criterion.metricId);
  need(item?.normalizationFormula?.id===ref.id&&item.normalizationFormula.version===ref.version,'DATA_UNAVAILABLE');
 }
}
function bindings(s,p){
 const rows=s.policies.filter(x=>x.kind==='staff-evidence-binding'&&x.status==='published'&&!s.policies.some(y=>y.kind===x.kind&&y.id===x.id&&y.status==='published'&&y.version>x.version)&&x.value.reviewPolicyId===p.id&&x.value.reviewVersion===p.version);
 need(rows.length<=1,'CONFIGURATION_REQUIRED');return rows[0]??null;
}
export function bindingView(s,ctx,visible){
 return s.policies.filter(x=>x.kind==='staff-evidence-binding'&&x.status==='published'&&!s.policies.some(y=>y.kind===x.kind&&y.id===x.id&&y.status==='published'&&y.version>x.version)).filter(x=>{const p=s.policies.find(y=>y.kind==='staff-review'&&y.id===x.value.reviewPolicyId&&y.version===x.value.reviewVersion&&y.status==='published');return p&&visible(s,ctx,p)}).map(x=>({id:x.id,version:x.version,...x.value}));
}
export function checkReviewBinding(s,ctx,d,p){
 need(exact(d,['id','policyId','version','expectedRevision','bindingId','bindingVersion'])&&id(d.id)&&ver(d.expectedRevision)&&id(d.bindingId)&&ver(d.bindingVersion));
 const row=(s.staffReviews??[]).find(x=>x.id===d.id&&x.policyId===p.id&&x.version===p.version);
 need(row&&ctx.actorId===p.value.subjectId&&ctx.capabilities.includes('commercial'),'FORBIDDEN');
 const b=bindings(s,p);need(b&&b.id===d.bindingId&&b.version===d.bindingVersion&&b.value.mode===row.mode,'CONFIGURATION_REQUIRED');
 const src=current(s,row.mode==='field'?'field-source-report':'score-source-preview',b.value.sourcePolicyId,b.value.sourceVersion);
 return {row,b,src};
}
export async function attachReviewSource(s,ctx,d,p,ports){
 const {row,b,src}=checkReviewBinding(s,ctx,d,p);
 need(row.status==='submitted'&&row.revision===d.expectedRevision&&row.revision<Number.MAX_SAFE_INTEGER,'STALE_REVISION');
 need(!row.sourceEvidence,'ALREADY_EXISTS');
 let observation;
 if(row.mode==='field')observation=await fieldEvidence(ctx,{policyId:src.id,version:src.version,periodStart:row.periodStart,periodEnd:row.periodEnd},src,ports.collectEvidence);
 else {
  const k=current(s,'kpi',src.value.kpiId,src.value.kpiVersion);
  observation=await scoreEvidence(ctx,{policyId:src.id,version:src.version,asOf:row.periodEnd},src,k,typeof ports.preview==='function'?q=>ports.preview(ctx,q):null,ports.atomicScore,s);
 }
 need(observation.status==='OK',observation.status==='FORBIDDEN'?'FORBIDDEN':'DATA_UNAVAILABLE');
 row.sourceEvidence={bindingId:b.id,bindingVersion:b.version,sourcePolicyId:src.id,sourcePolicyVersion:src.version,observedAt:ctx.now,observation:structuredClone(observation),classification:'HISTORICAL_SOURCE_OBSERVATION'};
 row.revision++;row.history.push({decision:'attach-source',at:ctx.now,actorId:ctx.actorId,bindingId:b.id,bindingVersion:b.version});
 return {status:'UPDATED',id:row.id,revision:row.revision};
}
export function requireReviewSource(s,p,d){
 if(d.decision!=='accept')return;
 const b=bindings(s,p);if(!b?.value.required)return;
 const row=(s.staffReviews??[]).find(x=>x.id===d.id&&x.policyId===p.id&&x.version===p.version),e=row?.sourceEvidence;
 need(b.value.mode===p.value.mode&&e&&e.bindingId===b.id&&e.bindingVersion===b.version&&e.sourcePolicyId===b.value.sourcePolicyId&&e.sourcePolicyVersion===b.value.sourceVersion,'DATA_UNAVAILABLE');
 const src=current(s,p.value.mode==='field'?'field-source-report':'score-source-preview',b.value.sourcePolicyId,b.value.sourceVersion);
 checkScoreFormulas(s,src,e.observation);
 if(b.value.certificationMode==='atomic-review-required'){const cert=row.certification;need(src.value.consistency==='atomic-required'&&(cert?.reviewRevision===row.revision||row.status==='accepted'&&cert?.reviewRevision===d.expectedRevision&&row.revision===d.expectedRevision+1)&&cert.bindingId===b.id&&cert.bindingVersion===b.version&&cert.sourceScoreBps===e.observation.scoreBps&&cert.observedAt===e.observedAt&&cert.reviewerId===p.value.reviewerId,'DATA_UNAVAILABLE');current(s,'kpi',src.value.kpiId,src.value.kpiVersion);}
}

export function certifyReviewSource(s,ctx,d,p){
 need(exact(d,['id','policyId','version','expectedRevision','sourceScoreBps','reason'])&&id(d.id)&&ver(d.expectedRevision)&&typeof d.sourceScoreBps==='string'&&/^(0|[1-9][0-9]{0,4})$/.test(d.sourceScoreBps)&&typeof d.reason==='string'&&d.reason.trim()&&d.reason.length<=500);
 const row=(s.staffReviews??[]).find(x=>x.id===d.id&&x.policyId===p.id&&x.version===p.version);
 need(row&&ctx.actorId===p.value.reviewerId&&ctx.actorId!==p.value.subjectId,'FORBIDDEN');
 need(['submitted','disputed'].includes(row.status)&&row.revision===d.expectedRevision&&row.revision<Number.MAX_SAFE_INTEGER,'STALE_REVISION');
 const b=bindings(s,p),e=row.sourceEvidence;
 need(b?.value.certificationMode==='atomic-review-required'&&p.value.mode==='score'&&e?.bindingId===b.id&&e.bindingVersion===b.version&&e.sourcePolicyId===b.value.sourcePolicyId&&e.sourcePolicyVersion===b.value.sourceVersion,'CONFIGURATION_REQUIRED');
 const src=current(s,'score-source-preview',b.value.sourcePolicyId,b.value.sourceVersion);current(s,'kpi',src.value.kpiId,src.value.kpiVersion);
 const observation=e.observation;checkScoreFormulas(s,src,observation);need(src.value.consistency==='atomic-required'&&observation?.consistency==='SERIALIZABLE_SINGLE_TRANSACTION'&&observation.scoreBps===d.sourceScoreBps&&Array.isArray(observation.items)&&observation.items.length>0&&observation.items.every(x=>Array.isArray(x.factIds)&&x.factIds.length>0),'DATA_UNAVAILABLE');
 row.revision++;row.certification={classification:'INDEPENDENT_REVIEW_OF_ATOMIC_OBSERVATION_NOT_HR_DECISION',reviewerId:ctx.actorId,certifiedAt:ctx.now,reviewRevision:row.revision,bindingId:b.id,bindingVersion:b.version,sourcePolicyId:src.id,sourcePolicyVersion:src.version,sourceScoreBps:d.sourceScoreBps,observedAt:e.observedAt,reason:d.reason,items:structuredClone(observation.items)};
 row.history.push({decision:'certify-source',at:ctx.now,actorId:ctx.actorId,certification:structuredClone(row.certification)});return {status:'CERTIFIED_REFERENCE',id:row.id,revision:row.revision,classification:row.certification.classification};
}
