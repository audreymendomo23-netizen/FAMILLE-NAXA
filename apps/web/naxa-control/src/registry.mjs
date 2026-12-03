// Read-only V1 view of the canonical CONTROL registry. No inference about product uptime.
export function registrySummary(applications){
 if(!Array.isArray(applications))throw Error('REGISTRY_UNAVAILABLE');
 const result={total:applications.length,active:0,planned:0,other:0};
 for(const a of applications){if(a?.status==='active')result.active++;else if(a?.status==='planned')result.planned++;else result.other++;}
 return result;
}
export function initialDashboardValid(d){return d?.role==='administrator'&&['applications','accounts','organizations','decisions'].every(k=>Array.isArray(d[k]));}
export function visibleRegistryRows(applications,app){if(!Array.isArray(applications))throw Error('REGISTRY_UNAVAILABLE');return app?applications.filter(a=>a.id===app):applications;}
