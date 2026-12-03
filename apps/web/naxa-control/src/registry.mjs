// Read-only V1 view of the canonical CONTROL registry. No inference about product uptime.
export function registrySummary(applications){
 if(!Array.isArray(applications))throw Error('REGISTRY_UNAVAILABLE');
 const result={total:applications.length,active:0,planned:0,other:0};
 for(const a of applications){if(a?.status==='active')result.active++;else if(a?.status==='planned')result.planned++;else result.other++;}
 return result;
}
export function initialDashboardValid(d){return d?.role==='administrator'&&['applications','accounts','organizations','decisions'].every(k=>Array.isArray(d[k]));}
export function visibleRegistryRows(applications,app){if(!Array.isArray(applications))throw Error('REGISTRY_UNAVAILABLE');return app?applications.filter(a=>a.id===app):applications;}

// A workspace identity is bound to its role and exact scopes, not just a successful session probe.
export function workspaceScope(d){
 if(!d||!['administrator','commercial','technical','brand_ambassador','finance','support'].includes(d.role)||!Array.isArray(d.applications))throw Error('INVALID_SCOPE');
 const normalize=(rows)=>{if(!Array.isArray(rows)||!rows.every(a=>a&&typeof a.id==='string'&&typeof a.status==='string'))throw Error('INVALID_SCOPE');const ids=new Set(rows.map(a=>a.id));if(ids.size!==rows.length)throw Error('INVALID_SCOPE');return rows.map(a=>[a.id,a.status]).sort((a,b)=>a[0].localeCompare(b[0]));};
 const apps=normalize(d.applications),planned=normalize(d.planned_assignments??[]);
 if(d.role!=='administrator'&&apps.some(a=>a[1]!=='active')||planned.some(a=>a[1]!=='planned'||apps.some(x=>x[0]===a[0])))throw Error('INVALID_SCOPE');
 return JSON.stringify([d.role,d.region_code??null,d.territory??null,apps,planned]);
}
