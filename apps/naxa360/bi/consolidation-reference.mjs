// Server-side reference: aggregate disjoint projected cohorts, never average ratios.
import {validateHierarchy,snapshot} from '../domain/domain.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const uint=v=>typeof v==='string'&&/^\d{1,40}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
export async function consolidatePerformance({tenantId,nodes,rootId,assignments,allowedCommercialIds,cohort,policy,metric,project}){
 validateHierarchy(nodes,tenantId);
 if(!id(rootId)||!nodes.some(n=>n.id===rootId)||!Array.isArray(assignments)||!Array.isArray(allowedCommercialIds)||!allowedCommercialIds.every(id)||!['net_count','net_minor'].includes(metric)||typeof project!=='function'||!cohort||!id(cohort.productId)||!iso(cohort.periodStart)||!iso(cohort.periodEnd)||!iso(cohort.asOf)||!iso(cohort.knownAt)||!(cohort.periodStart<cohort.periodEnd&&cohort.periodEnd<=cohort.asOf&&cohort.asOf<=cohort.knownAt)||! /^[A-Z]{3}$/.test(cohort.currency))throw Error('INVALID_CONSOLIDATION');
 const map=new Map(nodes.map(n=>[n.id,n])),seen=new Set(),subtree=new Set(nodes.filter(n=>{let x=n;while(x){if(x.id===rootId)return true;x=map.get(x.parentId);}return false}).map(n=>n.id));
 for(const a of assignments){if(!a||a.tenantId!==tenantId||!id(a.commercialId)||!map.has(a.unitId)||seen.has(a.commercialId))throw Error('INVALID_ASSIGNMENT');seen.add(a.commercialId);}
 const members=assignments.filter(a=>subtree.has(a.unitId)).map(a=>a.commercialId).sort();
 if(!members.length||!policy)return {status:'CONFIGURATION_REQUIRED'};
 if(members.some(s=>!allowedCommercialIds.includes(s)))return {status:'FORBIDDEN'};
 if(policy.tenantId!==tenantId||policy.type!=='target'||policy.status!=='published'||policy.scope?.unitId!==rootId||policy.scope?.productId!==cohort.productId||Object.keys(policy.scope).length!==2)throw Error('INVALID_TEAM_POLICY');
 const refs=new Set();let coverage=null,count=0n,minor=0n;
 for(const commercialId of members){
  const p=await project({...cohort,tenantId,commercialId});
  if(p?.status==='DATA_UNAVAILABLE')return {status:'DATA_UNAVAILABLE'};
  if(p?.status!=='OK'||p.tenantId!==tenantId||p.commercialId!==commercialId||p.productId!==cohort.productId||p.currency!==cohort.currency||!uint(p.netCount)||!uint(p.netMinor)||!id(p.coverageId)||!Array.isArray(p.eventRefs))throw Error('INVALID_PROJECTION');
  if(coverage!==null&&coverage!==p.coverageId)throw Error('COVERAGE_MISMATCH');coverage=p.coverageId;
  for(const r of p.eventRefs){if(!Array.isArray(r)||r.length!==3||!r.every(id))throw Error('INVALID_EVENT_REF');const key=JSON.stringify(r);if(refs.has(key))throw Error('DUPLICATE_EVENT');refs.add(key);}
  count+=BigInt(p.netCount);minor+=BigInt(p.netMinor);
 }
 const actual=metric==='net_count'?count:minor;
 if(actual>BigInt(Number.MAX_SAFE_INTEGER))throw Error('PROJECTION_OVERFLOW');
 return {status:'OK',members,coverageId:coverage,netCount:count.toString(),netMinor:minor.toString(),currency:cohort.currency,eventRefs:[...refs].sort().map(x=>JSON.parse(x)),calculation:snapshot(policy,{actual:Number(actual)},cohort.asOf)};
}
