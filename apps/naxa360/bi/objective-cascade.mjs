// Additive objective cascade. Reuse hierarchy, policy resolution and qualified target calculation.
import {validateHierarchy,resolvePolicy,snapshot} from '../domain/domain.mjs';
import {consolidatePerformance} from './consolidation-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const uint=v=>Number.isSafeInteger(v)&&v>=0;
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
// Proportional simulation only: explicit integer weights; largest remainder, deterministic ID tie-break.
export function simulateAllocation({target,weights}){
 if(!uint(target)||!Array.isArray(weights)||!weights.length||weights.length>10000||weights.some(w=>!w||!id(w.id)||!uint(w.weight))||new Set(weights.map(w=>w.id)).size!==weights.length)throw Error('INVALID_ALLOCATION');
 const denominator=weights.reduce((s,w)=>s+BigInt(w.weight),0n);if(denominator===0n)throw Error('INVALID_WEIGHTS');
 const total=BigInt(target),rows=weights.map(w=>({id:w.id,amount:total*BigInt(w.weight)/denominator,remainder:total*BigInt(w.weight)%denominator}));
 let rest=total-rows.reduce((s,r)=>s+r.amount,0n);
 rows.sort((a,b)=>a.remainder===b.remainder?(a.id<b.id?-1:a.id>b.id?1:0):a.remainder>b.remainder?-1:1);
 for(const r of rows){if(rest===0n)break;r.amount++;rest--;}
 return rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(r=>({id:r.id,target:Number(r.amount)}));
}
export async function evaluateCascade({tenantId,rootId,nodes,assignments,cohort,metric,policies,grants,project}){
 validateHierarchy(nodes,tenantId);
 if(!id(rootId)||!nodes.some(n=>n.id===rootId)||!Array.isArray(assignments)||!Array.isArray(grants)||!Array.isArray(policies)||typeof project!=='function'||!['net_count','net_minor'].includes(metric)||!cohort||!id(cohort.productId)||!['periodStart','periodEnd','asOf','knownAt'].every(k=>iso(cohort[k]))||!(cohort.periodStart<cohort.periodEnd&&cohort.periodEnd<=cohort.asOf&&cohort.asOf<=cohort.knownAt)||! /^[A-Z]{3}$/.test(cohort.currency))throw Error('INVALID_CASCADE_CONTEXT');
 const map=new Map(nodes.map(n=>[n.id,n])),seen=new Set();
 for(const a of assignments){if(!a||a.tenantId!==tenantId||!id(a.commercialId)||!map.has(a.unitId)||seen.has(a.commercialId))throw Error('INVALID_ASSIGNMENT');seen.add(a.commercialId);}
 const units=nodes.filter(n=>{let x=n;while(x){if(x.id===rootId)return true;x=map.get(x.parentId)}return false});
 const ids=new Set(units.map(n=>n.id)),members=assignments.filter(a=>ids.has(a.unitId));
 const scopeFor=(kind,x)=>kind==='unit'?{unitId:x,productId:cohort.productId}:{assignmentId:x,productId:cohort.productId};
 const equal=(a,b)=>a&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>a[k]===v);
 const allowed=(subject,scope)=>grants.some(g=>g.subjectId===subject&&equal(g.scope,scope));
 if(units.some(n=>!allowed(n.id,scopeFor('unit',n.id)))||members.some(a=>!allowed(a.commercialId,scopeFor('personal',a.commercialId))||!allowed(a.commercialId,{productId:cohort.productId})))return {status:'FORBIDDEN'};
 if(!members.length)return {status:'CONFIGURATION_REQUIRED'};
 const policiesByUnit=new Map(),policiesByPerson=new Map();
 const resolve=scope=>resolvePolicy(policies.filter(p=>equal(p.scope,scope)),{tenantId,type:'target',scope,asOf:cohort.asOf});
 for(const [rows,kind,lookup] of [[units,'unit',policiesByUnit],[members,'personal',policiesByPerson]]){
  for(const row of rows){const subject=kind==='unit'?row.id:row.commercialId,r=resolve(scopeFor(kind,subject));
   if(r.status!=='RESOLVED')return {status:'CONFIGURATION_REQUIRED'};
   // Single stable period only; changes during a period require a new temporal allocation contract.
   if(r.policy.validFrom>cohort.periodStart||r.policy.payload.direction!=='higher')return {status:'CONFIGURATION_REQUIRED'};
   lookup.set(subject,r.policy);
  }
 }
 const discrepancies=[];
 for(const u of units){
  const target=BigInt(policiesByUnit.get(u.id).payload.target),child=units.filter(n=>n.parentId===u.id),own=members.filter(a=>a.unitId===u.id);
  if(!child.length&&!own.length)return {status:'CONFIGURATION_REQUIRED'};
  const allocated=child.reduce((s,n)=>s+BigInt(policiesByUnit.get(n.id).payload.target),0n)+own.reduce((s,a)=>s+BigInt(policiesByPerson.get(a.commercialId).payload.target),0n);
  if(allocated!==target)discrepancies.push({unitId:u.id,target:target.toString(),allocated:allocated.toString(),difference:(target-allocated).toString()});
 }
 if(discrepancies.length)return {status:'ALLOCATION_MISMATCH',discrepancies};
 const cache=new Map(),projectOnce=async q=>{if(!cache.has(q.commercialId))cache.set(q.commercialId,await project(q));return cache.get(q.commercialId)};
 const readUnit=u=>consolidatePerformance({tenantId,nodes,rootId:u.id,assignments,allowedCommercialIds:members.map(a=>a.commercialId),cohort,metric,policy:policiesByUnit.get(u.id),project:projectOnce});
 const root=await readUnit(units.find(n=>n.id===rootId));if(root.status!=='OK')return {status:root.status};
 const rows=[];
 const unitRow=(u,r)=>({kind:'unit',id:u.id,parentId:u.id===rootId?null:u.parentId,target:String(r.calculation.policy.payload.target),actual:metric==='net_count'?r.netCount:r.netMinor,calculation:r.calculation,coverageId:r.coverageId,eventRefs:r.eventRefs});
 for(const u of units){const r=u.id===rootId?root:await readUnit(u);if(r.status!=='OK')return {status:r.status};rows.push(unitRow(u,r));}
 for(const a of members){const p=cache.get(a.commercialId),actual=metric==='net_count'?p.netCount:p.netMinor;
  if(BigInt(actual)>BigInt(Number.MAX_SAFE_INTEGER))throw Error('PROJECTION_OVERFLOW');
  const calculation=snapshot(policiesByPerson.get(a.commercialId),{actual:Number(actual)},cohort.asOf);
  rows.push({kind:'personal',id:a.commercialId,parentId:a.unitId,target:String(calculation.policy.payload.target),actual,calculation,coverageId:p.coverageId,eventRefs:p.eventRefs});
 }
 return {status:'OK',rootId,metric,currency:cohort.currency,periodStart:cohort.periodStart,periodEnd:cohort.periodEnd,asOf:cohort.asOf,knownAt:cohort.knownAt,rows};
}
