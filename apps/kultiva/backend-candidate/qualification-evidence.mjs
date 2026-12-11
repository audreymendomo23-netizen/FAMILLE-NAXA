// Evidence structure only: does not authenticate device logs, reviewers or test execution.
// Never grants a release, scientific approval or remote access.
const hex=(v,n)=>typeof v==='string'&&new RegExp('^[a-f0-9]{'+n+'}$').test(v);
const label=v=>typeof v==='string'&&v.trim().length>0;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v?Date.parse(v):NaN;
const hour=3600000;
export function offlineEnduranceStructure(sha,report){
 const missing=[];
 if(!hex(sha,40)||report?.sha!==sha)missing.push('exact_sha');
 if(!['web','android'].includes(report?.platform)||!label(report?.targetId)||report?.realElapsed!==true)missing.push('persistent_target');
 const start=date(report?.startedAt),end=date(report?.endedAt);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end-start<72*hour)missing.push('elapsed_72h');
 const checkpoints=Array.isArray(report?.checkpoints)?report.checkpoints:[];
 const times=checkpoints.map(x=>date(x?.at));
 if(times.length<4||times[0]!==start||times.at(-1)!==end||times.some((t,i)=>!Number.isFinite(t)||(i>0&&(t<=times[i-1]||t-times[i-1]>24*hour)))||checkpoints.some(x=>x?.networkDisabled!==true||x?.activeNetwork!==false||!hex(x?.logSha256,64)))missing.push('offline_checkpoints');
 const operations=Array.isArray(report?.operations)?report.operations:[];
 if(operations.length<100||new Set(operations.map(x=>x?.id)).size!==operations.length||operations.some(x=>!label(x?.id)||x?.persisted!==true||!Number.isFinite(date(x?.at))||date(x.at)<start||date(x.at)>end))missing.push('100_distinct_persisted_operations');
 const restarts=Array.isArray(report?.restarts)?report.restarts:[];
 if(restarts.length<4||new Set(restarts.map(x=>x?.at)).size!==restarts.length||restarts.some(x=>!Number.isFinite(date(x?.at))||date(x.at)<start||date(x.at)>end||x?.restored!==true||!hex(x?.logSha256,64)))missing.push('restart_recovery');
 if(report?.replayWithoutDuplicates!==true||report?.conflictRejected!==true||report?.lossCount!==0||report?.restoreVerified!==true||!hex(report?.artifactSha256,64)||!label(report?.reviewer)||report?.independentReview!==true)missing.push('replay_conflict_loss_restore_review');
 return {missing,status:missing.length?'blocked':'evidence_review_required',qualificationGranted:false};
}
const gates=['G1','G2','G3','G4','G5','G6'];
const scenarios=['nominal','negative','boundary','role'];
const evidenceOK=(x,sha)=>x?.sha===sha&&x?.verdict==='pass'&&hex(x?.artifactSha256,64)&&label(x?.reference)&&label(x?.reviewer)&&x?.independentReview===true;
export function individualQualificationStructure({sha,matrix,evidence=[]}={}){
 if(!hex(sha,40)||!Array.isArray(matrix?.requirements)||matrix.requirements.length!==76||new Set(matrix.requirements.map(x=>x?.id)).size!==76||matrix.requirements.some(x=>!label(x?.id)||!label(x?.closureReview?.criteriaToDemonstrate))||!Array.isArray(evidence))throw Error('INVALID_CL02_INVENTORY');
 const platforms=matrix.activePlatforms===undefined?['web','android']:matrix.activePlatforms;
 if(!Array.isArray(platforms)||platforms.join(',')!=='android'&&platforms.join(',')!=='web,android'||matrix.activePlatforms!==undefined&&matrix.version!==2)throw Error('INVALID_CL02_PLATFORM_SCOPE');
 const rows=matrix.requirements.map(req=>{
 const missing=[];
 for(const gate of gates){
 const entries=evidence.filter(x=>x?.id===req.id&&x?.gate===gate);
 if(gate==='G1'){
 for(const platform of platforms)for(const scenario of scenarios){
 const found=entries.filter(x=>x.platform===platform&&x.scenario===scenario);
 if(found.length!==1||!evidenceOK(found[0],sha)||found[0].allContractSubcriteriaReviewed!==true)missing.push(gate+':'+platform+':'+scenario);
 }
 }else if(gate==='G2'){
 for(const platform of platforms){
 const found=entries.filter(x=>x.platform===platform);
 if(found.length!==1||!evidenceOK(found[0],sha)||found[0].report?.platform!==platform||offlineEnduranceStructure(sha,found[0].report).missing.length)missing.push(gate+':'+platform);
 }
 }else if(gate==='G3'){
 for(const platform of platforms){
 const found=entries.filter(x=>x.platform===platform);
 if(found.length!==1||!evidenceOK(found[0],sha)||found[0].languages?.includes('FR')!==true||found[0].languages?.includes('EN')!==true||found[0].accessibilityVerified!==true||found[0].text200Verified!==true||found[0].businessUIVerified!==true)missing.push(gate+':'+platform);
 }
 }else{
 if(entries.length!==1||!evidenceOK(entries[0],sha)||!['proved','not_applicable_approved'].includes(entries[0].applicability)||!label(entries[0].rationale))missing.push(gate);
 }
 }
 return {id:req.id,missing,status:missing.length?'open':'evidence_review_required',qualificationGranted:false};
 });
 return {sha,rows,requirements:76,structurallyComplete:rows.filter(x=>!x.missing.length).length,qualified:0};
}
