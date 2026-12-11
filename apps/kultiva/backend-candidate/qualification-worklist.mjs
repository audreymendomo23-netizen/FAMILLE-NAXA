import {individualQualificationStructure} from './qualification-evidence.mjs';
export function qualificationWorklist(sha,matrix){
 const result=individualQualificationStructure({sha,matrix});
 return {sha,requirements:76,qualified:0,rows:result.rows.map((r,i)=>({id:r.id,criterion:matrix.requirements[i].closureReview.criteriaToDemonstrate,candidateFiles:matrix.requirements[i].evidence.map(e=>e.file),tasks:r.missing.map(gate=>({gate,status:'proof_required'}))})),totalTasks:result.rows.reduce((n,r)=>n+r.missing.length,0),releaseAuthorized:false};
}
