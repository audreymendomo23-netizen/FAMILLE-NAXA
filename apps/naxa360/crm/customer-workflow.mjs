// Reference CRM/retention/workflow planner. No external delivery, scheduler or storage.
import {resolvePolicy,snapshot,lifecycleBoundary} from '../domain/domain.mjs';
import {createHash} from 'node:crypto';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const int=x=>Number.isSafeInteger(x)&&x>=0;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const channels=['internal','email','sms','whatsapp'];
const fail=x=>{throw Error(x)};
const day=86400000;
function validCustomer(c,tenantId){
 if(!exact(c,['tenantId','customerId','productId','ownerId','supervisorId','sourceAsOf','relationship','billing','consent','paused','closed'])||c.tenantId!==tenantId||![c.customerId,c.productId,c.ownerId].every(id)||(c.supervisorId!==null&&!id(c.supervisorId))||!date(c.sourceAsOf)||typeof c.paused!=='boolean'||typeof c.closed!=='boolean')fail('INVALID_CUSTOMER');
 for(const [value,fields] of [[c.relationship,['referenceId','at']],[c.billing,['referenceId','at']]]){
  if(value!==null&&(!exact(value,fields)||!id(value.referenceId)||!date(value.at)))fail('INVALID_REFERENCE');
 }
 if(!obj(c.consent)||Object.keys(c.consent).some(k=>!channels.slice(1).includes(k)||typeof c.consent[k]!=='boolean'))fail('INVALID_CONSENT');
 return c;
}
function validRule(r,tenantId){
 if(!exact(r,['tenantId','ruleId','version','productId','status','validFrom','validTo','state','delayDays','channel','recipient'])||r.tenantId!==tenantId||!id(r.ruleId)||!int(r.version)||r.version===0||!id(r.productId)||!['draft','published','retired'].includes(r.status)||!date(r.validFrom)||(r.validTo!==null&&(!date(r.validTo)||r.validTo<=r.validFrom))||!['dormant','inactive'].includes(r.state)||!int(r.delayDays)||!channels.includes(r.channel)||!(r.channel==='internal'?['owner','supervisor'].includes(r.recipient):r.recipient==='customer'))fail('INVALID_RULE');
}
export function planCustomer({tenantId,customer,policies,rules,asOf,maxSourceAgeDays}){
 if(!id(tenantId)||!date(asOf)||!Array.isArray(policies)||!Array.isArray(rules))fail('INVALID_CONTEXT');
 const c=validCustomer(customer,tenantId);
 if(!int(maxSourceAgeDays))return {status:'CONFIGURATION_REQUIRED',jobs:[]};
 if(c.closed||c.paused)return {status:'SUPPRESSED',jobs:[]};
 if(c.sourceAsOf>asOf||Date.parse(asOf)-Date.parse(c.sourceAsOf)>maxSourceAgeDays*day)return {status:'DATA_UNAVAILABLE',jobs:[]};
 const p=resolvePolicy(policies,{tenantId,type:'lifecycle',scope:{productId:c.productId},asOf});
 if(p.status!=='RESOLVED')return {status:p.status,jobs:[]};
 const policy=p.policy,ref=policy.payload.reference==='last_significant_activity'?c.relationship:c.billing;
 if(!ref||ref.at>asOf||(policy.payload.reference==='last_significant_activity'&&ref.at>c.sourceAsOf))return {status:'DATA_UNAVAILABLE',jobs:[]};
 const lifecycle=snapshot(policy,{referenceAt:ref.at,reference:policy.payload.reference,asOf},asOf);
 const state=lifecycle.result.state;
 const local=rules.filter(r=>r?.tenantId===tenantId);
 for(const r of local)validRule(r,tenantId);
 const effective=local.filter(r=>r.productId===c.productId&&r.status==='published'&&r.validFrom<=asOf&&(r.validTo===null||asOf<r.validTo));
 if(new Set(effective.map(r=>r.ruleId)).size!==effective.length)fail('AMBIGUOUS_RULE');
 if(!effective.length)return {status:'CONFIGURATION_REQUIRED',lifecycle,jobs:[]};
 const jobs=[];
 for(const r of effective){
  if(r.state!==state)continue;
  if(r.channel!=='internal'&&c.consent[r.channel]!==true)continue;
  const recipientId=r.recipient==='owner'?c.ownerId:r.recipient==='supervisor'?c.supervisorId:c.customerId;
  if(!recipientId)continue;
  const threshold=state==='dormant'?policy.payload.dormantAfter:policy.payload.inactiveAfter;
  const due=lifecycleBoundary(ref.at,threshold,policy.payload.unit)+r.delayDays*day;
  if(!Number.isFinite(due)||Math.abs(due)>8640000000000000)fail('INVALID_DUE');
  if(due>Date.parse(asOf))continue;
  // Stable occurrence across policy/rule revisions; a new significant reference starts a new occurrence.
  const key=hash([tenantId,c.customerId,c.productId,policy.payload.reference,ref.referenceId,r.ruleId,r.state,r.channel,r.recipient]);
  jobs.push({key,tenantId,customerId:c.customerId,productId:c.productId,recipientId,channel:r.channel,state,ruleId:r.ruleId,ruleVersion:r.version,policyId:policy.policyId,policyVersion:policy.version,referenceId:ref.referenceId,dueAt:new Date(due).toISOString()});
 }
 return {status:'OK',lifecycle,jobs};
}
// Existing outbox rows must come from a trusted tenant-scoped repository.
// Returns explicit mutations; persistence and atomic claim are separate gates.
export function reconcileJobs({tenantId,customerId,productId,existing,plan}){
 if(![tenantId,customerId,productId].every(id)||!Array.isArray(existing)||!Array.isArray(plan?.jobs))fail('INVALID_RECONCILIATION');
 const keys=new Set(), desired=new Map();
 for(const j of plan.jobs){if(j.tenantId!==tenantId||j.customerId!==customerId||j.productId!==productId||desired.has(j.key))fail('INVALID_PLANNED_JOB');desired.set(j.key,j);}
 const mutations=[];
 for(const j of existing){
  if(j.tenantId!==tenantId||j.customerId!==customerId||j.productId!==productId||keys.has(j.key)||!['pending','delivered','cancelled'].includes(j.status))fail('INVALID_EXISTING_JOB');
  keys.add(j.key);const next=desired.get(j.key);
  if(j.status==='pending'){
   if(!next)mutations.push({action:'CANCEL',key:j.key});
   else if(j.recipientId!==next.recipientId||j.ruleVersion!==next.ruleVersion||j.policyVersion!==next.policyVersion||j.policyId!==next.policyId||j.dueAt!==next.dueAt)mutations.push({action:'REPLACE_PENDING',job:next});
  }else if(j.status==='cancelled'&&next)mutations.push({action:'REOPEN_UNSENT',job:next});
 }
 for(const [k,j] of desired)if(!keys.has(k))mutations.push({action:'INSERT',job:j});
 return mutations;
}
