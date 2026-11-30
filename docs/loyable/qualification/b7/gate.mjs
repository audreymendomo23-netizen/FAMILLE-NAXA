import fs from "node:fs/promises";
import {validateManifest,selectEvidence} from "./evidence.mjs";
const m=JSON.parse(await fs.readFile(new URL("./campaign.json",import.meta.url),"utf8"));
const {GITHUB_REPOSITORY:repo,GITHUB_SHA:sha,GITHUB_API_URL:api,GITHUB_REF_NAME:branch,GH_TOKEN:token}=process.env;
if(!repo||!sha||!api||!token||branch!==m.branch)throw Error("B7 context");
validateManifest(m,branch);
const deadline=Date.now()+40*60*1000;
while(true){
 const all=[];
 for(let page=1;page<=10;page++){
  const r=await fetch(api+"/repos/"+repo+"/actions/runs?head_sha="+sha+"&per_page=100&page="+page,{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json"}});
  if(!r.ok)throw Error("Evidence HTTP "+r.status);
  const body=await r.json();if(!Array.isArray(body.workflow_runs))throw Error("Invalid evidence");
  all.push(...body.workflow_runs);if(body.workflow_runs.length<100)break;if(page===10)throw Error("Pagination bound");
 }
 const evidence=selectEvidence(m,all,{sha,branch});
 const {runs,success,failed}=evidence;
 await fs.writeFile("loyable-b7-evidence.json",JSON.stringify({sha,branch,checked_at:new Date().toISOString(),...evidence,closure_reservations:m.closure_reservations},null,2));
 console.log("B7 replay "+success+"/"+runs.length+" failures="+failed.length);
 if(failed.length){console.error(failed.map(x=>x.file+": "+x.conclusion).join("\n"));process.exitCode=1;break}
 if(evidence.replay_passed){console.log("LOYABLE_B7_COMMON_SHA_REPLAY_PASS — replay only");break}
 if(Date.now()>=deadline){console.error("B7 incomplete");process.exitCode=1;break}
 await new Promise(resolve=>setTimeout(resolve,45000));
}
