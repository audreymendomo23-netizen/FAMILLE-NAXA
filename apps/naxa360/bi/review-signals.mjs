// Reference rules assistant, not a predictive AI or automated decision engine.
// Direct reuse of the shared, deterministic explanation helper.
import {explainSignals} from '../../../packages/assistant/src/index.ts';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
export function recommendReview({tenantId,subjectId,asOf,configuration,facts,authorized}){
 if(!id(tenantId)||!id(subjectId)||!date(asOf)||!Array.isArray(facts))throw Error('INVALID_CONTEXT');
 if(authorized!==true)return {status:'FORBIDDEN',requiresHumanDecision:true};
 if(!configuration)return {status:'CONFIGURATION_REQUIRED',requiresHumanDecision:true};
 const c=configuration;
 if(c.tenantId!==tenantId||!id(c.policyId)||!Number.isSafeInteger(c.version)||c.version<1||c.status!=='published'||!date(c.validFrom)||(c.validTo!==null&&(!date(c.validTo)||c.validTo<=c.validFrom))||c.validFrom>asOf||(c.validTo!==null&&asOf>=c.validTo)||!Array.isArray(c.rules)||!c.rules.length)throw Error('INVALID_SIGNAL_CONFIG');
 const seen=new Set(),map=new Map();
 for(const f of facts){if(!obj(f)||f.tenantId!==tenantId||f.subjectId!==subjectId||!id(f.key)||map.has(f.key)||!date(f.asOf)||!id(f.factRef))throw Error('INVALID_SIGNAL_FACT');map.set(f.key,f);}
 const signals=[],evidence=[];
 for(const r of c.rules){if(!obj(r)||!id(r.key)||seen.has(r.key)||!['above','below'].includes(r.direction)||!Number.isSafeInteger(r.threshold)||!Number.isSafeInteger(r.maxAgeSeconds)||r.maxAgeSeconds<0||typeof r.explanation!=='string'||!r.explanation.trim()||r.explanation.length>300)throw Error('INVALID_SIGNAL_RULE');seen.add(r.key);
  const f=map.get(r.key);if(!f||f.status!=='VERIFIED'||!Number.isSafeInteger(f.value)||f.asOf>asOf||Date.parse(asOf)-Date.parse(f.asOf)>r.maxAgeSeconds*1000)return {status:'DATA_UNAVAILABLE',requiresHumanDecision:true};
  const sign=r.direction==='above'?1:-1;signals.push({key:r.key,value:sign*f.value,threshold:sign*r.threshold,explanation:r.explanation});evidence.push({key:r.key,factRef:f.factRef,value:f.value,threshold:r.threshold,direction:r.direction,asOf:f.asOf});
 }
 return {...explainSignals(signals),policyId:c.policyId,policyVersion:c.version,evidence,asOf};
}
