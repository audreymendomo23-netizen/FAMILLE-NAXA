// Reuse capacity simulation and canonical objective plan format; no direct publication or IAM grant.
import {simulateCapacity} from './capacity-allocation.mjs';
import {organizationAt} from './organization-contract.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const money=x=>typeof x==='string'&&/^(0|[1-9]\d{0,29})$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
export function capacityObjectiveDraft(s,ctx,d,p){
 need(exact(d,['policyId','version','total','priorityBase'])&&uint(d.priorityBase)&&d.priorityBase<=Number.MAX_SAFE_INTEGER-500);
 const calc=simulateCapacity(s,ctx,{policyId:p.id,version:p.version,total:d.total},p),v=p.value;
 need(BigInt(calc.total)<=BigInt(Number.MAX_SAFE_INTEGER),'INVALID_INPUT');
 const a=s.policies.find(x=>x.id===v.assignmentsId&&x.version===v.assignmentsVersion&&x.kind==='organization-assignments');
 const {nodes,assignments}=organizationAt(s,ctx,a,v.periodStart);
 const within=x=>{let n=nodes.get(x);while(n){if(n.id===v.rootId)return true;n=nodes.get(n.parentId)}return false};
 const units=[...nodes.values()].filter(x=>within(x.id)).sort((a,b)=>a.id.localeCompare(b.id));
 const sums=new Map(units.map(x=>[x.id,0n])),populated=new Set(),personal=[];
 for(const row of calc.rows){
  const a=assignments.find(x=>x.actorId===row.actorId&&x.profile==='commercial');need(a&&within(a.unitId),'CONFIGURATION_REQUIRED');
  personal.push({kind:'personal',id:row.actorId,target:Number(row.target)});
  let n=nodes.get(a.unitId);while(n&&within(n.id)){populated.add(n.id);sums.set(n.id,sums.get(n.id)+BigInt(row.target));if(n.id===v.rootId)break;n=nodes.get(n.parentId)}
 }
 need(units.every(x=>populated.has(x.id))&&sums.get(v.rootId)===BigInt(calc.total),'CONFIGURATION_REQUIRED');
 const plan=[...units.map(x=>({kind:'unit',id:x.id,target:Number(sums.get(x.id))})),...personal].map((x,i)=>({...x,priority:d.priorityBase+i}));
 return {status:'OK',classification:'CANONICAL_OBJECTIVE_DRAFT_CANDIDATE_NOT_PUBLISHED',rootId:v.rootId,productId:v.productId,periodStart:v.periodStart,periodEnd:v.periodEnd,capacityPolicy:{id:p.id,version:p.version},plan};
}
export function proposeCost(s,ctx,d){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('finance-estimate'),'FORBIDDEN');
 need(exact(d,['id','commercialId','productId','currency','periodStart','periodEnd','costMinor','evidenceRef'])&&[d.id,d.commercialId,d.productId,d.evidenceRef].every(id)&&/^[A-Z]{3}$/.test(d.currency)&&iso(d.periodStart)&&iso(d.periodEnd)&&d.periodStart<d.periodEnd&&d.periodEnd<=ctx.now&&money(d.costMinor));
 const rows=s.costDeclarations??=[];need(!rows.some(x=>x.id===d.id||x.status!=='rejected'&&x.commercialId===d.commercialId&&x.productId===d.productId&&x.currency===d.currency&&x.periodStart<d.periodEnd&&d.periodStart<x.periodEnd),'ALREADY_EXISTS');
 rows.push({...d,status:'pending',revision:1,author:ctx.actorId,createdAt:ctx.now});return {status:'CREATED',id:d.id,revision:1,classification:'DECLARED_COST_NOT_SOURCE_LEDGER'};
}
export function decideCost(s,ctx,d){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('finance-approve'),'FORBIDDEN');
 need(exact(d,['id','expectedRevision','decision','reason'])&&id(d.id)&&uint(d.expectedRevision)&&['approve','reject'].includes(d.decision)&&typeof d.reason==='string'&&d.reason.trim()&&d.reason.length<=500);
 const row=(s.costDeclarations??[]).find(x=>x.id===d.id);need(row,'NOT_FOUND');need(row.author!==ctx.actorId,'SELF_APPROVAL');need(row.status==='pending'&&row.revision===d.expectedRevision,'STALE_REVISION');
 row.status=d.decision==='approve'?'approved':'rejected';row.revision++;row.reviewedBy=ctx.actorId;row.reviewedAt=ctx.now;row.reason=d.reason;return {status:'UPDATED',id:row.id,revision:row.revision};
}
export function costView(s,ctx){return ctx.accessMode==='scoped'&&ctx.capabilities.some(x=>['finance-estimate','finance-approve'].includes(x))?(s.costDeclarations??[]):[]}
export async function marginRead(s,ctx,d,project){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('finance-estimate'),'FORBIDDEN');
 need(exact(d,['id','asOf','knownAt'])&&id(d.id)&&iso(d.asOf)&&iso(d.knownAt)&&d.asOf<=d.knownAt&&d.knownAt<=ctx.now);
 const r=(s.costDeclarations??[]).find(x=>x.id===d.id&&x.status==='approved');need(r&&r.periodEnd<=d.asOf&&r.reviewedAt<=d.knownAt,'CONFIGURATION_REQUIRED');
 if(typeof project!=='function')return {status:'DATA_UNAVAILABLE'};
 const q={tenantId:ctx.tenantId,commercialId:r.commercialId,productId:r.productId,currency:r.currency,periodStart:r.periodStart,periodEnd:r.periodEnd,asOf:d.asOf,knownAt:d.knownAt};
 let fact;try{fact=await project(ctx,q)}catch{return {status:'DATA_UNAVAILABLE'}}
 if(fact?.status==='FORBIDDEN')return {status:'FORBIDDEN'};
 if(fact?.status!=='OK'||!['tenantId','commercialId','productId','currency'].every(k=>fact[k]===q[k])||!id(fact.coverageId)||!money(fact.netMinor)||!Array.isArray(fact.eventRefs)||fact.eventRefs.length>10000)return {status:'DATA_UNAVAILABLE'};
 const rev=BigInt(fact.netMinor),cost=BigInt(r.costMinor),margin=rev-cost;
 return {status:'OK',classification:'CONFIRMED_SALES_MINUS_REVIEWED_DECLARED_COST_NOT_ACCOUNTING_MARGIN',currency:q.currency,revenueMinor:rev.toString(),costMinor:cost.toString(),marginMinor:margin.toString(),marginBps:rev===0n?null:(margin*10000n/rev).toString(),coverageId:fact.coverageId,costId:r.id,costRevision:r.revision,periodStart:r.periodStart,periodEnd:r.periodEnd,asOf:d.asOf,knownAt:d.knownAt};
}
