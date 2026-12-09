// Configurable reference studios, marketing preparation and evidence-bound decision support.
// No external contact, IAM grants, provider credential changes, model calls or production deployment.
import {createHash} from 'node:crypto';
import {validateHierarchy,roundRatio} from '../domain/domain.mjs';
import {planCustomer} from '../crm/customer-workflow.mjs';
import {crmActivity} from './crm-activity.mjs';
import {activeParty} from './business-extension.mjs';
import {healthRead} from './customer-lifecycle.mjs';
import {loadCockpit} from '../bi/cockpit-model.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const ver=x=>uint(x)&&x>0;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const profiles=['commercial','supervisor','manager','director'];
const ref=(x)=>exact(x,['id','version'])&&id(x.id)&&ver(x.version);
export const studioKinds=['marketing-plan','health-enriched','organization-plan','dashboard-layout'];
export function validateStudio(kind,v){
 if(kind==='marketing-plan'){
  need(exact(v,['productId','catalogue','segmentIds','kindId','priorityId','title','delayDays'])&&id(v.productId)&&ref(v.catalogue)&&Array.isArray(v.segmentIds)&&v.segmentIds.length>0&&v.segmentIds.length<=100&&v.segmentIds.every(id)&&new Set(v.segmentIds).size===v.segmentIds.length&&id(v.kindId)&&id(v.priorityId)&&txt(v.title,200)&&uint(v.delayDays)&&v.delayDays<=366);
 }else if(kind==='health-enriched'){
  need(exact(v,['lifecycle','weights','stateScoresBps','maxSourceAgeDays','riskAtOrBelowBps','healthyAtBps'])&&ref(v.lifecycle)&&exact(v.weights,['base','lifecycle'])&&Object.values(v.weights).every(x=>ver(x)&&x<=10000)&&v.weights.base+v.weights.lifecycle===10000&&exact(v.stateScoresBps,['active','dormant','inactive'])&&Object.values(v.stateScoresBps).every(x=>uint(x)&&x<=10000)&&v.stateScoresBps.active>=v.stateScoresBps.dormant&&v.stateScoresBps.dormant>=v.stateScoresBps.inactive&&ver(v.maxSourceAgeDays)&&v.maxSourceAgeDays<=366&&uint(v.riskAtOrBelowBps)&&uint(v.healthyAtBps)&&v.riskAtOrBelowBps<v.healthyAtBps&&v.healthyAtBps<=10000);
 }else if(kind==='organization-plan'){
  need(exact(v,['nodes','delegations'])&&Array.isArray(v.nodes)&&v.nodes.length>=1&&v.nodes.length<=200&&v.nodes.every(x=>exact(x,['id','parentId','label'])&&id(x.id)&&(x.parentId===null||id(x.parentId))&&txt(x.label,120)));
  try{validateHierarchy(v.nodes.map(({id,parentId})=>({tenantId:'validation',id,parentId})),'validation')}catch{throw Error('INVALID_INPUT')}
  need(Array.isArray(v.delegations)&&v.delegations.length<=100);const seen=new Set(),nodes=new Set(v.nodes.map(x=>x.id));
  for(const d of v.delegations){need(exact(d,['id','unitId','fromActor','toActor','validFrom','validTo'])&&id(d.id)&&!seen.has(d.id)&&nodes.has(d.unitId)&&id(d.fromActor)&&id(d.toActor)&&d.fromActor!==d.toActor&&iso(d.validFrom)&&iso(d.validTo)&&d.validFrom<d.validTo);seen.add(d.id)}
  for(let i=0;i<v.delegations.length;i++)for(let j=i+1;j<v.delegations.length;j++){const a=v.delegations[i],b=v.delegations[j];need(!(a.unitId===b.unitId&&a.fromActor===b.fromActor&&a.validFrom<b.validTo&&b.validFrom<a.validTo))}
 }else if(kind==='dashboard-layout'){
  need(exact(v,['profile','kpi','sections'])&&profiles.includes(v.profile)&&ref(v.kpi)&&Array.isArray(v.sections)&&v.sections.length>0&&v.sections.length<=16);
  const keys=new Set(),metrics=new Set();for(const x of v.sections){need(exact(x,['id','label','metricIds'])&&id(x.id)&&!keys.has(x.id)&&txt(x.label,120)&&Array.isArray(x.metricIds)&&x.metricIds.length>0);keys.add(x.id);for(const m of x.metricIds){need(id(m)&&!metrics.has(m));metrics.add(m)}}need(metrics.size<=32);
 }else throw Error('INVALID_CONFIGURATION');
}
export function marketingConsent(s,ctx,d){
 need(exact(d,['partyId','productId','granted','expectedRevision','evidenceRef'])&&[d.partyId,d.productId,d.evidenceRef].every(id)&&typeof d.granted==='boolean'&&uint(d.expectedRevision)&&d.expectedRevision<Number.MAX_SAFE_INTEGER);
 activeParty(s,d.partyId);const rows=s.marketingConsents??=[];let row=rows.find(x=>x.partyId===d.partyId&&x.productId===d.productId);
 need((row?.revision??0)===d.expectedRevision,'STALE_REVISION');
 if(d.granted)need(!(s.portalConsentActions??[]).some(x=>x.partyId===d.partyId&&x.productId===d.productId),'FORBIDDEN');
 if(!row){row={partyId:d.partyId,productId:d.productId,revision:0,history:[]};rows.push(row)}
 row.granted=d.granted;row.revision++;row.history.push({granted:d.granted,evidenceRef:d.evidenceRef,at:ctx.now,actorId:ctx.actorId,revision:row.revision});
 if(!d.granted){
  for(const action of s.marketingActions??[]){
   if(action.partyId!==d.partyId)continue;
   const p=s.policies.find(x=>x.id===action.policyId&&x.version===action.version&&x.kind==='marketing-plan');if(p?.value.productId!==d.productId)continue;
   const task=(s.crmTasks??[]).find(x=>x.id===action.taskId&&x.partyId===d.partyId&&x.status==='open');if(!task)continue;
   need(uint(task.revision)&&task.revision<Number.MAX_SAFE_INTEGER,'STALE_REVISION');
   task.status='cancelled';task.revision++;(task.history??=[]).push({before:{status:'open',dueAt:task.dueAt},status:'cancelled',dueAt:task.dueAt,revision:task.revision,at:ctx.now,actorId:ctx.actorId,reason:'MARKETING_CONSENT_WITHDRAWN',consentRevision:row.revision});
  }
 }
 return {status:'UPDATED',revision:row.revision};
}
function marketingEligible(s,partyId,p,c){
 if((s.partyLinks??[]).some(x=>x.sourceId===partyId&&x.status==='active'))return false;
 const consent=(s.marketingConsents??[]).find(x=>x.partyId===partyId&&x.productId===p.value.productId);
 const segment=(s.segments??[]).find(x=>x.partyId===partyId&&x.policyId===c.id&&x.version===c.version);
 return consent?.granted===true&&p.value.segmentIds.includes(segment?.segmentId);
}
function checkMarketingCatalogue(p,c){need(p.value.segmentIds.every(x=>c.value.segments.some(s=>s.id===x))&&c.value.taskKinds.some(x=>x.id===p.value.kindId)&&c.value.priorities.some(x=>x.id===p.value.priorityId),'CONFIGURATION_REQUIRED')}
export function audience(s,ctx,d,p,c,allowed){
 need(exact(d,['policyId','version','afterId'])&&(d.afterId===null||id(d.afterId)));checkMarketingCatalogue(p,c);
 const rows=s.parties.filter(x=>(d.afterId===null||x.id>d.afterId)&&allowed(x.id)&&marketingEligible(s,x.id,p,c)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).slice(0,51);
 return {status:'OK',classification:'INTERNAL_REVIEW_ONLY',parties:rows.slice(0,50).map(x=>({id:x.id,name:x.name,staged:(s.marketingActions??[]).some(y=>y.partyId===x.id&&y.policyId===p.id&&y.version===p.version)})),nextAfterId:rows.length>50?rows[49].id:null};
}
export function checkMarketingStage(s,d,p,c){
 need(exact(d,['id','partyId','policyId','version'])&&[d.id,d.partyId,d.policyId].every(id)&&ver(d.version));checkMarketingCatalogue(p,c);need(marketingEligible(s,d.partyId,p,c),'FORBIDDEN');
}
export function stageMarketing(s,ctx,d,p,c){
 checkMarketingStage(s,d,p,c);const rows=s.marketingActions??=[];need(!rows.some(x=>x.partyId===d.partyId&&x.policyId===p.id&&x.version===p.version),'ALREADY_EXISTS');
 const v=p.value;const result=crmActivity(s,ctx,'task-create',{id:d.id,partyId:d.partyId,policyId:c.id,version:c.version,kindId:v.kindId,priorityId:v.priorityId,title:v.title,dueAt:new Date(Date.parse(ctx.now)+v.delayDays*86400000).toISOString()},c);
 rows.push({partyId:d.partyId,policyId:p.id,version:p.version,taskId:d.id,actorId:ctx.actorId,at:ctx.now});return result;
}
export function checkMarketingBatch(s,ctx,d,p,c,allowed){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('crm'),'FORBIDDEN');
 need(exact(d,['policyId','version','partyIds'])&&id(d.policyId)&&ver(d.version)&&Array.isArray(d.partyIds)&&d.partyIds.length>0&&d.partyIds.length<=50&&d.partyIds.every(id)&&new Set(d.partyIds).size===d.partyIds.length);
 checkMarketingCatalogue(p,c);need(d.partyIds.every(x=>allowed(x)&&marketingEligible(s,x,p,c)),'FORBIDDEN');
}
export function stageMarketingBatch(s,ctx,d,p,c,allowed){
 checkMarketingBatch(s,ctx,d,p,c,allowed);let created=0,existing=0;
 for(const partyId of [...d.partyIds].sort()){
  if((s.marketingActions??[]).some(x=>x.partyId===partyId&&x.policyId===p.id&&x.version===p.version)){existing++;continue}
  const taskId='marketing-'+createHash('sha256').update(JSON.stringify([ctx.tenantId,ctx.workspaceId,p.id,p.version,partyId])).digest('hex');
  stageMarketing(s,ctx,{id:taskId,partyId,policyId:p.id,version:p.version},p,c);created++;
 }
 return {status:'RECORDED',classification:'INTERNAL_TASKS_ONLY_NO_EXTERNAL_DELIVERY',created,existing};
}
export function studioView(s,allowed){return {marketingConsents:(s.marketingConsents??[]).filter(x=>allowed(x.partyId)&&!(s.partyLinks??[]).some(l=>l.sourceId===x.partyId&&l.status==='active')).map(({partyId,productId,granted,revision})=>({partyId,productId,granted,revision}))}}
export async function enrichedHealth(s,ctx,d,p,lifecycle,sat,read){
 const b=healthRead(s,ctx,{partyId:d.partyId,policyId:lifecycle.id,version:lifecycle.version},lifecycle,sat);
 if(b.status!=='OK')return {status:'DATA_UNAVAILABLE',missing:b.missing};
 if(typeof read!=='function')return {status:'DATA_UNAVAILABLE',missing:['lifecycle']};
 const q=await read(ctx,{partyId:d.partyId,productId:lifecycle.value.productId,asOf:ctx.now});
 if(!q||q.customer?.tenantId!==ctx.tenantId||q.customer?.customerId!==d.partyId||q.customer?.productId!==lifecycle.value.productId)return {status:'DATA_UNAVAILABLE',missing:['lifecycle']};
 const r=planCustomer({tenantId:ctx.tenantId,customer:q.customer,policies:q.policies,rules:[],asOf:ctx.now,maxSourceAgeDays:p.value.maxSourceAgeDays});
 const state=r.lifecycle?.result?.state;if(!['active','dormant','inactive'].includes(state))return {status:'DATA_UNAVAILABLE',missing:['lifecycle']};
 const v=p.value,life=v.stateScoresBps[state],score=Number(roundRatio(BigInt(b.scoreBps)*BigInt(v.weights.base)+BigInt(life)*BigInt(v.weights.lifecycle),10000n,'half_up'));
 return {status:'OK',classification:'MIXED_REFERENCE_HEALTH',scoreBps:score,signal:score<=v.riskAtOrBelowBps?'AT_RISK':score>=v.healthyAtBps?'HEALTHY':'WATCH',components:{baseBps:b.scoreBps,lifecycleBps:life},references:{...b.references,lifecycleState:state,sourceAsOf:q.customer.sourceAsOf},suggestions:lifecycle.value.offers.filter(o=>score>=o.minHealthBps).map(o=>({...o,classification:'REVIEW_ONLY_PURCHASE_ELIGIBILITY_UNVERIFIED'}))};
}
export async function dashboardRead(ctx,d,p,kpi,preview){
 need(exact(d,['policyId','version','asOf'])&&iso(d.asOf)&&d.asOf<=ctx.now&&ctx.capabilities.includes(p.value.profile),'FORBIDDEN');
 need(kpi.value.profile===p.value.profile,'CONFIGURATION_REQUIRED');need(typeof preview==='function','DATA_UNAVAILABLE');
 const byId=new Map(kpi.value.catalog.map(x=>[x.id,x])),ids=p.value.sections.flatMap(x=>x.metricIds);need(ids.every(x=>byId.has(x)),'CONFIGURATION_REQUIRED');
 const c=await loadCockpit({catalog:ids.map(x=>byId.get(x)),asOf:d.asOf,preview});
 const rows=new Map(c.rows.filter(x=>x.status!=='FORBIDDEN').map(x=>[x.id,x]));
 return {status:c.status,asOf:c.asOf,consistency:c.consistency,sections:p.value.sections.map(x=>({id:x.id,label:x.label,rows:x.metricIds.filter(m=>rows.has(m)).map(m=>rows.get(m))})),excludedCount:c.rows.filter(x=>x.status==='FORBIDDEN').length};
}
export function organizationPreview(ctx,d,p){
 need(exact(d,['policyId','version','asOf'])&&iso(d.asOf)&&d.asOf<=ctx.now&&ctx.capabilities.some(x=>['config-author','config-approve'].includes(x)),'FORBIDDEN');
 const v=p.value;return {status:'OK',classification:'PLAN_ONLY_NO_IAM_GRANT',nodes:v.nodes,delegations:v.delegations.filter(x=>x.validFrom<=d.asOf&&d.asOf<x.validTo)};
}
export function decisionBrief(s,ctx,d){
 need(exact(d,['partyId','assistant'])&&['Customer Intelligence','Retention Agent'].includes(d.assistant));
 activeParty(s,d.partyId);const open=(s.crmTasks??[]).filter(x=>x.partyId===d.partyId&&x.status==='open'),overdue=open.filter(x=>x.dueAt<ctx.now),plans=(s.onboardingPlans??[]).filter(x=>x.partyId===d.partyId&&x.status==='active');
 const items=[];if(overdue.length)items.push({action:'REVIEW_OVERDUE_TASKS',references:overdue.map(x=>x.id)});if(plans.length)items.push({action:'REVIEW_ONBOARDING',references:plans.map(x=>x.id)});
 return {status:'OK',classification:'DETERMINISTIC_RULES_NOT_AI_MODEL',asOf:ctx.now,assistant:d.assistant,items,confidence:'NOT_ESTIMATED'};
}
