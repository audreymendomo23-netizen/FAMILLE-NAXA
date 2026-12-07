// B11 reference evidence gate. No deployment side effects. Trusted evidence must be externally verified.
export const requiredGates=Object.freeze(['B0','B1','B2','B3','B4','B5','B6','B7','B8','B9','B10','B11']);
export function evaluateRelease({sha,ci,requirements,productionAuthorized=false}){
 if(typeof sha!=='string'||! /^[a-f0-9]{40}$/.test(sha)||!Array.isArray(requirements))throw Error('INVALID_RELEASE_CONTEXT');
 const blockers=[];
 if(ci?.sha!==sha||ci?.status!=='completed'||ci?.conclusion!=='success'||!Array.isArray(ci.jobs)||!ci.jobs.length||ci.jobs.some(j=>j?.conclusion!=='success'))blockers.push('CI_EXACT_SHA_NOT_GREEN');
 for(const key of requiredGates){const rows=requirements.filter(r=>r?.bulk===key);if(rows.length!==1||rows[0].sha!==sha||rows[0].status!=='VERIFIED'||!Array.isArray(rows[0].evidence)||!rows[0].evidence.length||!rows[0].evidence.every(v=>typeof v==='string'&&v.trim().length>0))blockers.push(key+'_NOT_VERIFIED');}
 if(productionAuthorized!==true)blockers.push('PRODUCTION_NOT_AUTHORIZED');
 return {decision:blockers.length?'NO_GO':'ELIGIBLE_FOR_HUMAN_REVIEW',blockers,requiresHumanDecision:true};
}
