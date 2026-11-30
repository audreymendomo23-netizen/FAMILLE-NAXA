// Pure B7 evidence selection; no network or credentials.
export function validateManifest(m,branch){
 if(!m||m.version!==1||m.branch!==branch||!Array.isArray(m.required_workflows)||!m.required_workflows.length||m.required_workflows.length>100||new Set(m.required_workflows).size!==m.required_workflows.length||m.required_workflows.some(x=>typeof x!=="string"||!/^loyable-[a-z0-9-]+\.yml$/.test(x))||!Array.isArray(m.excluded)||m.excluded.some(x=>m.required_workflows.includes(x))||!Array.isArray(m.closure_reservations))throw Error("B7 invalid manifest");
 return m;
}
export function selectEvidence(m,all,{sha,branch}){
 validateManifest(m,branch);if(!/^[a-f0-9]{40}$/.test(sha)||!Array.isArray(all))throw Error("B7 invalid evidence");
 const runs=m.required_workflows.map(file=>{
  const r=all.filter(x=>x&&Number.isSafeInteger(x.id)&&x.id>0&&x.head_sha===sha&&x.head_branch===branch&&x.path?.split("@")[0]===".github/workflows/"+file&&x.event==="push").sort((a,b)=>b.id-a.id||(b.run_attempt??0)-(a.run_attempt??0))[0];
  return {file,id:r?.id??null,attempt:r?.run_attempt??null,status:r?.status??"missing",conclusion:r?.conclusion??null,url:r?.html_url??null};
 });
 const success=runs.filter(x=>x.status==="completed"&&x.conclusion==="success").length;
 const failed=runs.filter(x=>x.status==="completed"&&x.conclusion!=="success");
 return {runs,success,failed,required:runs.length,replay_passed:success===runs.length,bulk_closed:false};
}
