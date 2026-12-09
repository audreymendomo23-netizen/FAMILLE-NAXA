// B11 reference evidence gate. No deployment side effects. Trusted evidence must be externally verified.
export const requiredGates=Object.freeze(['B0','B1','B2','B3','B4','B5','B6','B7','B8','B9','B10','B11']);
// Mirror the named jobs in .github/workflows/naxa360-domain.yml; changes require a corresponding gate review.
export const requiredCIJobs=Object.freeze(['domain','postgres-reference','api-reference','api-postgres-reference','provenance-reference','workflow-reference','collect-reference','collect-browser','crm-reference','sales-vertical']);
export function evaluateRelease({sha,ci,requirements,productionAuthorized=false}){
 if(typeof sha!=='string'||! /^[a-f0-9]{40}$/.test(sha)||!Array.isArray(requirements))throw Error('INVALID_RELEASE_CONTEXT');
 const blockers=[];
 if(ci?.sha!==sha||ci?.status!=='completed'||ci?.conclusion!=='success'||!Array.isArray(ci.jobs)||ci.jobs.length!==requiredCIJobs.length||ci.jobs.some(j=>j?.status!=='completed'||j?.conclusion!=='success'||!requiredCIJobs.includes(j?.name))||new Set(ci.jobs.map(j=>j.name)).size!==requiredCIJobs.length)blockers.push('CI_EXACT_SHA_NOT_GREEN');
 for(const key of requiredGates){const rows=requirements.filter(r=>r?.bulk===key);if(rows.length!==1||rows[0].sha!==sha||rows[0].status!=='VERIFIED'||!Array.isArray(rows[0].evidence)||!rows[0].evidence.length||!rows[0].evidence.every(v=>typeof v==='string'&&v.trim().length>0))blockers.push(key+'_NOT_VERIFIED');}
 if(productionAuthorized!==true)blockers.push('PRODUCTION_NOT_AUTHORIZED');
 return {decision:blockers.length?'NO_GO':'ELIGIBLE_FOR_HUMAN_REVIEW',blockers,requiresHumanDecision:true};
}
