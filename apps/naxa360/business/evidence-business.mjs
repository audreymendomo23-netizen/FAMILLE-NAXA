// Reference factual reporting and score preview: independent or single-transaction source observations, no HR decision.
import {loadCockpit} from '../bi/cockpit-model.mjs';
import {roundRatio} from '../domain/domain.mjs';
import {evaluatePublishedFormula} from './formula-studio.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
export const evidenceKinds=['field-source-report','score-source-preview'];
export function validateEvidence(kind,v){
 if(kind==='field-source-report')need(exact(v,['productId','formId','formVersion','maxDays'])&&id(v.productId)&&id(v.formId)&&uint(v.formVersion)&&v.formVersion>0&&uint(v.maxDays)&&v.maxDays>=1&&v.maxDays<=366);
 else if(kind==='score-source-preview'){
  need((exact(v,['kpiId','kpiVersion','criteria'])||exact(v,['kpiId','kpiVersion','criteria','consistency'])&&['independent','atomic-required'].includes(v.consistency))&&id(v.kpiId)&&uint(v.kpiVersion)&&v.kpiVersion>0&&Array.isArray(v.criteria)&&v.criteria.length>=1&&v.criteria.length<=32);
  const seen=new Set();let sum=0;for(const x of v.criteria){need(exact(x,['metricId','weightBps','fullScoreAtBps',...(Object.hasOwn(x,'normalizationFormula')?['normalizationFormula']:[])])&&(!Object.hasOwn(x,'normalizationFormula')||exact(x.normalizationFormula,['id','version'])&&id(x.normalizationFormula.id)&&uint(x.normalizationFormula.version)&&x.normalizationFormula.version>0)&&id(x.metricId)&&!seen.has(x.metricId)&&uint(x.weightBps)&&x.weightBps>0&&x.weightBps<=10000&&uint(x.fullScoreAtBps)&&x.fullScoreAtBps>=1&&x.fullScoreAtBps<=100000);seen.add(x.metricId);sum+=x.weightBps}need(sum===10000);
 }else throw Error('INVALID_CONFIGURATION');
}
export async function fieldEvidence(ctx,d,p,read){
 need(exact(d,['policyId','version','periodStart','periodEnd'])&&iso(d.periodStart)&&iso(d.periodEnd)&&d.periodStart<d.periodEnd&&d.periodEnd<=ctx.now&&Date.parse(d.periodEnd)-Date.parse(d.periodStart)<=p.value.maxDays*86400000);
 if(typeof read!=='function')return {status:'DATA_UNAVAILABLE'};
 const q={productId:p.value.productId,formId:p.value.formId,formVersion:p.value.formVersion,periodStart:d.periodStart,periodEnd:d.periodEnd};
 const r=await read(ctx,q);if(r?.status!=='OK')return {status:r?.status==='FORBIDDEN'?'FORBIDDEN':'DATA_UNAVAILABLE'};
 if(!exact(r,['status','tenantId','actorId','productId','formId','formVersion','periodStart','periodEnd','count'])||r.tenantId!==ctx.tenantId||r.actorId!==ctx.actorId||Object.entries(q).some(([k,v])=>r[k]!==v)||typeof r.count!=='string'||!/^[1-9][0-9]{0,18}$/.test(r.count))return {status:'DATA_UNAVAILABLE'};
 return {...r,classification:'ACCEPTED_SMART_COLLECT_DECLARATIONS_ONLY',coverage:'VISIBLE_CURRENT_GRANTS_ONLY',policyId:p.id,policyVersion:p.version};
}
export async function scoreEvidence(ctx,d,p,kpi,preview,atomicPreview,state){
 need(exact(d,['policyId','version','asOf'])&&iso(d.asOf)&&d.asOf<=ctx.now);
 need(kpi.value.profile==='commercial','CONFIGURATION_REQUIRED');const byId=new Map(kpi.value.catalog.map(x=>[x.id,x]));
 const catalog=p.value.criteria.map(x=>byId.get(x.metricId));need(catalog.every(m=>m&&m.type==='target'&&m.subjectId===ctx.actorId),'FORBIDDEN');
 const atomic=p.value.consistency==='atomic-required',consistency=atomic?'SERIALIZABLE_SINGLE_TRANSACTION':'INDEPENDENT_PREVIEWS';
 const key=q=>JSON.stringify([q.type,q.subjectId,Object.entries(q.scope).sort(),q.asOf]);
 let facts=null;
 if(atomic){
  if(typeof atomicPreview!=='function')return {status:'DATA_UNAVAILABLE',consistency};
  const keys=catalog.map(m=>key({...m,asOf:d.asOf}));need(new Set(keys).size===keys.length,'CONFIGURATION_REQUIRED');
  const batch=await atomicPreview(ctx,{asOf:d.asOf,catalog});
  if(batch?.status!=='OK')return {status:batch?.status==='FORBIDDEN'?'FORBIDDEN':'DATA_UNAVAILABLE',consistency};
  if(batch.tenantId!==ctx.tenantId||batch.actorId!==ctx.actorId||batch.asOf!==d.asOf||batch.consistency!==consistency||!Array.isArray(batch.rows)||batch.rows.length!==catalog.length)return {status:'DATA_UNAVAILABLE',consistency};
  const responses=new Map();facts=new Map();
  for(let i=0;i<catalog.length;i++){const x=batch.rows[i],m=catalog[i];if(!x||x.metricId!==m.id||!Array.isArray(x.factIds)||!x.factIds.length||!x.factIds.every(id)||new Set(x.factIds).size!==x.factIds.length)return {status:'DATA_UNAVAILABLE',consistency};responses.set(keys[i],x.response);facts.set(m.id,x.factIds);}
  preview=async q=>responses.get(key(q));
 }
 if(typeof preview!=='function')return {status:'DATA_UNAVAILABLE'};
 const result=await loadCockpit({catalog,asOf:d.asOf,preview});if(result.rows.some(r=>r.status==='FORBIDDEN'))return {status:'FORBIDDEN'};
 if(result.rows.some(r=>r.status!=='OK'||r.value.achievementBps===null))return {status:'DATA_UNAVAILABLE',consistency};
 let weighted=0n,items;
 try{items=result.rows.map((r,i)=>{const c=p.value.criteria[i],raw=BigInt(r.value.achievementBps);
  let normalized,formula=null;
  if(c.normalizationFormula){
   need(state,'CONFIGURATION_REQUIRED');
   const f=evaluatePublishedFormula(state,c.normalizationFormula,[{id:'achievement',unit:'bps',value:raw.toString()},{id:'threshold',unit:'scalar',value:String(c.fullScoreAtBps)}],'bps');
   normalized=BigInt(f.value);need(normalized>=0n,'CONFIGURATION_REQUIRED');formula={id:f.formulaId,version:f.formulaVersion};
  }else normalized=roundRatio(raw*10000n,BigInt(c.fullScoreAtBps),'half_up');
  const bps=normalized>10000n?10000n:normalized;weighted+=bps*BigInt(c.weightBps);
  return {metricId:r.id,achievementBps:raw.toString(),normalizedBps:bps.toString(),weightBps:c.weightBps,fullScoreAtBps:c.fullScoreAtBps,sourcePolicyId:r.policyId,sourcePolicyVersion:r.policyVersion,...(formula?{normalizationFormula:formula}:{}),...(atomic?{factIds:facts.get(r.id)}:{})}
 })}catch(error){if(['INVALID_INPUT','CONFIGURATION_REQUIRED'].includes(error.message))return {status:'DATA_UNAVAILABLE',reason:'SCORE_FORMULA_UNAVAILABLE',consistency};throw error}
 return {status:'OK',classification:atomic?'ATOMIC_SOURCE_OBSERVATION_NOT_HR_CERTIFICATION':'SOURCE_PREVIEW_NOT_CERTIFIED_SCORECARD',consistency,asOf:d.asOf,policyId:p.id,policyVersion:p.version,scoreBps:roundRatio(weighted,10000n,'half_up').toString(),items};
}
