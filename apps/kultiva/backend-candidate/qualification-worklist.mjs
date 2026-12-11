import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {individualQualificationStructure} from './qualification-evidence.mjs';
export function qualificationWorklist(sha,matrix){
 const result=individualQualificationStructure({sha,matrix});
 return {sha,platforms:matrix.activePlatforms??['web','android'],requirements:76,qualified:0,rows:result.rows.map((r,i)=>({id:r.id,criterion:matrix.requirements[i].closureReview.criteriaToDemonstrate,candidateFiles:matrix.requirements[i].evidence.filter(e=>matrix.activePlatforms?.join(',')!=='android'||e.scope==='android_candidate'||e.scope==='shared_candidate_requires_review').map(e=>e.file),tasks:r.missing.map(gate=>({key:r.id+':'+gate,gate,status:'proof_required'}))})),totalTasks:result.rows.reduce((n,r)=>n+r.missing.length,0),releaseAuthorized:false};
}

// Export only an inventory; no synthetic evidence, independent approval or release.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [sha,out]=process.argv.slice(2);if(!out)throw Error('output required');
 const matrix=JSON.parse(readFileSync(new URL('../../../docs/apps/kultiva/MATRICE_QUALIFICATION_CL02.json',import.meta.url),'utf8'));
 const report=qualificationWorklist(sha,matrix);writeFileSync(out,JSON.stringify(report,null,2));
 console.log(JSON.stringify({sha,requirements:report.requirements,proofSlots:report.totalTasks,qualified:report.qualified}));
}
