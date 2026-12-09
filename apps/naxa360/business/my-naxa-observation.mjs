// Read-only My NAXA source observations. No service-role key, fuzzy identity match,
// source mutation, official invoice, verified KYC evidence or authorization grant.
import {partyAccess} from './portfolio-reference.mjs';
import {activeParty} from './business-extension.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const unavailable=()=>({status:'DATA_UNAVAILABLE'});
const instant=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(x)&&Number.isFinite(Date.parse(x))?new Date(x).toISOString():null;
const dateOrNull=x=>x===null?null:instant(x);
const codes=x=>Array.isArray(x)&&x.length<=100&&x.every(id)&&new Set(x).size===x.length;
const capability=source=>source==='portfolio'?'crm':'kyc-review';
export const myNaxaKinds=['my-naxa-observation'];
export function validateMyNaxa(kind,v){
 need(kind==='my-naxa-observation'&&exact(v,['source','productId','maxAgeMinutes'])&&['portfolio','kyc'].includes(v.source)&&id(v.productId)&&Number.isSafeInteger(v.maxAgeMinutes)&&v.maxAgeMinutes>0&&v.maxAgeMinutes<=525600);
}
function normalize(source,row){
 if(source==='portfolio'){
  const observedAt=instant(row.source_as_of),trialStartedAt=dateOrNull(row.trial_started_at),firstPaidActivationAt=dateOrNull(row.first_paid_activation_at),paidUntil=dateOrNull(row.paid_until);
  if(!observedAt||!id(row.lifecycle)||[ [row.trial_started_at,trialStartedAt],[row.first_paid_activation_at,firstPaidActivationAt],[row.paid_until,paidUntil] ].some(([raw,v])=>raw!==null&&v===null))return null;
  return {observedAt,lifecycle:row.lifecycle,trialStartedAt,firstPaidActivationAt,paidUntil};
 }
 const observedAt=instant(row.updated_at);
 if(!observedAt||!id(row.status)||!Number.isSafeInteger(row.revision)||row.revision<1||!codes(row.required_docs)||!codes(row.missing_docs)||!codes(row.unchecked_docs)||!row.missing_docs.every(x=>row.required_docs.includes(x)&&row.unchecked_docs.includes(x))||!row.unchecked_docs.every(x=>row.required_docs.includes(x)))return null;
 return {observedAt,statusCode:row.status,revision:row.revision,requiredCount:row.required_docs.length,missingCount:row.missing_docs.length,uncheckedCount:row.unchecked_docs.length};
}
// bindingFor and sessionFor are trusted server-only ports. Neither takes browser-supplied native IDs.
// sessionFor must bind the current upstream user session (not a shared administrator).
export function createMyNaxaObservationPort({bindingFor,sessionFor}){
 need(typeof bindingFor==='function'&&typeof sessionFor==='function','INVALID_REPOSITORY');
 return async(ctx,q)=>{
  if(!exact(q,['partyId','productId','source'])||!id(q.partyId)||!id(q.productId)||!['portfolio','kyc'].includes(q.source)||ctx.accessMode!=='scoped'||!ctx.capabilities.includes(capability(q.source)))return {status:'FORBIDDEN'};
  try{
   const binding=await bindingFor(ctx,q);
   if(!binding)return unavailable();
   if(!exact(binding,['tenantId','workspaceId','actorId','partyId','productId','source','appId','nativeRecordId','nativeActorId'])||binding.tenantId!==ctx.tenantId||binding.workspaceId!==ctx.workspaceId||binding.actorId!==ctx.actorId||Object.entries(q).some(([k,v])=>binding[k]!==v)||!uuid(binding.appId)||!id(binding.nativeRecordId)||!uuid(binding.nativeActorId)||(q.source==='kyc'&&!uuid(binding.nativeRecordId)))return {status:'FORBIDDEN'};
   const session=await sessionFor(ctx);
   if(!session||session.nativeActorId!==binding.nativeActorId||session.actorId!==ctx.actorId||session.tenantId!==ctx.tenantId||session.workspaceId!==ctx.workspaceId||typeof session.invoke!=='function')return {status:'FORBIDDEN'};
   const result=await session.invoke(q.source==='portfolio'?'naxa_control_crm_portfolio':'naxa_control_kyc_list',{});
   if(result?.error)return result.error.code==='42501'?{status:'FORBIDDEN'}:unavailable();
   if(!Array.isArray(result?.data)||result.data.length>200)return unavailable();
   const matches=result.data.filter(x=>x&&x.app_id===binding.appId&&(q.source==='portfolio'?x.canonical_account_id:x.id)===binding.nativeRecordId);
   if(matches.length!==1)return unavailable(); // absence may be scope or truncation, never infer a negative fact
   const observation=normalize(q.source,matches[0]);if(!observation)return unavailable();
   return {status:'OK',tenantId:ctx.tenantId,workspaceId:ctx.workspaceId,actorId:ctx.actorId,...q,observation};
  }catch{return unavailable()}
 };
}
export async function readMyNaxaObservation(s,ctx,d,p,read,source){
 need(exact(d,['partyId','policyId','version'])&&id(d.partyId)&&p.value.source===source,'INVALID_INPUT');
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes(capability(source))&&partyAccess(s,ctx,d.partyId,capability(source)),'FORBIDDEN');
 activeParty(s,d.partyId);if(typeof read!=='function')return unavailable();
 const q={partyId:d.partyId,productId:p.value.productId,source};let r;
 try{r=await read(ctx,q)}catch{return unavailable()}
 if(r?.status!=='OK')return r?.status==='FORBIDDEN'?{status:'FORBIDDEN'}:unavailable();
 if(!exact(r,['status','tenantId','workspaceId','actorId','partyId','productId','source','observation'])||r.tenantId!==ctx.tenantId||r.workspaceId!==ctx.workspaceId||r.actorId!==ctx.actorId||Object.entries(q).some(([k,v])=>r[k]!==v))return unavailable();
 const o=r.observation,observedAt=instant(o?.observedAt);
 if(!observedAt||Date.parse(observedAt)>Date.parse(ctx.now)||Date.parse(ctx.now)-Date.parse(observedAt)>p.value.maxAgeMinutes*60000)return unavailable();
 let data;
 if(source==='portfolio'){
  if(!exact(o,['observedAt','lifecycle','trialStartedAt','firstPaidActivationAt','paidUntil'])||!id(o.lifecycle)||[o.trialStartedAt,o.firstPaidActivationAt,o.paidUntil].some(x=>x!==null&&!instant(x)))return unavailable();
  data={lifecycle:o.lifecycle,trialStartedAt:o.trialStartedAt,firstPaidActivationAt:o.firstPaidActivationAt,paidUntil:o.paidUntil};
 }else{
  if(!exact(o,['observedAt','statusCode','revision','requiredCount','missingCount','uncheckedCount'])||!id(o.statusCode)||!Number.isSafeInteger(o.revision)||o.revision<1||![o.requiredCount,o.missingCount,o.uncheckedCount].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=100)||o.missingCount>o.uncheckedCount||o.uncheckedCount>o.requiredCount)return unavailable();
  data={statusCode:o.statusCode,revision:o.revision,requiredCount:o.requiredCount,missingCount:o.missingCount,uncheckedCount:o.uncheckedCount};
 }
 return {status:'OK',classification:source==='portfolio'?'MY_NAXA_PORTFOLIO_OBSERVATION_NOT_INVOICE':'MY_NAXA_KYC_STATUS_NOT_ATTESTATION',source,productId:q.productId,partyId:q.partyId,policyId:p.id,version:p.version,observedAt,...data};
}
