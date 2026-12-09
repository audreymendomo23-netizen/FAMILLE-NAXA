// Capacity-based target simulation using approved temporal organization, without publishing targets.
import {organizationAt} from './organization-contract.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
export const capacityKinds=['capacity-allocation'];
export function validateCapacity(kind,v){
 need(kind==='capacity-allocation'&&exact(v,['assignmentsId','assignmentsVersion','rootId','productId','periodStart','periodEnd','members'])&&[v.assignmentsId,v.rootId,v.productId].every(id)&&uint(v.assignmentsVersion)&&v.assignmentsVersion>0&&iso(v.periodStart)&&iso(v.periodEnd)&&v.periodStart<v.periodEnd&&Array.isArray(v.members)&&v.members.length>0&&v.members.length<=200);
 const seen=new Set();for(const x of v.members){need(exact(x,['actorId','plannedMinutes','absenceMinutes','potentialBps'])&&id(x.actorId)&&!seen.has(x.actorId)&&uint(x.plannedMinutes)&&x.plannedMinutes<=525600&&uint(x.absenceMinutes)&&x.absenceMinutes<=x.plannedMinutes&&uint(x.potentialBps)&&x.potentialBps<=10000);seen.add(x.actorId)}
}
export function simulateCapacity(s,ctx,d,p){
 need(exact(d,['policyId','version','total'])&&typeof d.total==='string'&&/^(0|[1-9]\d{0,29})$/.test(d.total),'INVALID_INPUT');
 need(ctx.accessMode==='scoped'&&ctx.capabilities.some(x=>['config-author','config-approve'].includes(x)),'FORBIDDEN');
 const v=p.value,ref=s.policies.find(x=>x.kind==='organization-assignments'&&x.id===v.assignmentsId&&x.version===v.assignmentsVersion&&x.status==='published');
 need(ref&&!s.policies.some(x=>x.kind===ref.kind&&x.id===ref.id&&x.version>ref.version&&x.status==='published'),'CONFIGURATION_REQUIRED');
 const {nodes,assignments}=organizationAt(s,ctx,ref,v.periodStart);need(nodes.has(v.rootId),'CONFIGURATION_REQUIRED');
 const desc=x=>{let n=nodes.get(x);while(n){if(n.id===v.rootId)return true;n=nodes.get(n.parentId)}return false};
 const candidates=ref.value.assignments.filter(x=>x.profile==='commercial'&&desc(x.unitId)&&x.start<v.periodEnd&&(x.end===null||v.periodStart<x.end));
 // Do not silently discard transfers or staff no longer authorized. Require whole-period stable roster.
 need(candidates.length===v.members.length&&candidates.every(x=>x.start<=v.periodStart&&(x.end===null||x.end>=v.periodEnd)&&assignments.some(y=>y.id===x.id)&&v.members.some(y=>y.actorId===x.actorId))&&new Set(candidates.map(x=>x.actorId)).size===candidates.length,'CONFIGURATION_REQUIRED');
 const weights=v.members.map(x=>({...x,availableMinutes:x.plannedMinutes-x.absenceMinutes,weight:BigInt(x.plannedMinutes-x.absenceMinutes)*BigInt(x.potentialBps)}));
 const sum=weights.reduce((a,x)=>a+x.weight,0n),total=BigInt(d.total);need(sum>0n,'CONFIGURATION_REQUIRED');
 const rows=weights.map(x=>({...x,allocated:total*x.weight/sum,remainder:total*x.weight%sum}));
 let left=total-rows.reduce((a,x)=>a+x.allocated,0n);rows.sort((a,b)=>a.remainder>b.remainder?-1:a.remainder<b.remainder?1:a.actorId<b.actorId?-1:a.actorId>b.actorId?1:0);
 for(const x of rows){if(left===0n)break;x.allocated++;left--}
 need(left===0n,'DATA_UNAVAILABLE');
 return {status:'OK',classification:'CONFIGURED_CAPACITY_SIMULATION_NOT_PUBLISHED_TARGET',policyId:p.id,version:p.version,productId:v.productId,rootId:v.rootId,periodStart:v.periodStart,periodEnd:v.periodEnd,total:d.total,rows:rows.sort((a,b)=>a.actorId.localeCompare(b.actorId)).map(({actorId,plannedMinutes,absenceMinutes,availableMinutes,potentialBps,allocated})=>({actorId,plannedMinutes,absenceMinutes,availableMinutes,potentialBps,target:allocated.toString()}))};
}
