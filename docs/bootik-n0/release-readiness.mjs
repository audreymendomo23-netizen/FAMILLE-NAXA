// F03/P2: read-only readiness review. No deployment or migration capability.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const controls=["all_tables_force_rls","consignment_table_and_function","identity_v2_activation","identity_v2_retired_identifiers","network_execute_scope","network_function_contract","network_invitation","network_settlements","network_table_client_isolation","network_trade","runtime_roles_no_elevated_privileges","schema_present","stock_import_opening_value"];
const jobs=["f01-fixed-rpc","contracts","web","android","android-device","jobly-inventory"];
const artifacts=["bootik-debug-test-apks","bootik-web-qualification-build","bootik-instrumentation-report"];
export function evaluateReleaseReadiness(e){
 const blockers=[];
 const sha=e?.candidate_sha,run=e?.run;
 if(typeof sha!=='string'||!/^[a-f0-9]{40}$/.test(sha))blockers.push('CANDIDATE_SHA_INVALID');
 if(run?.head_sha!==sha||run?.head_branch!=='work/bootik-n0-20261126'||run?.path!=='.github/workflows/bootik-n0.yml')blockers.push('QUALIFICATION_SHA_OR_WORKFLOW_MISMATCH');
 if(!Number.isSafeInteger(run?.id)||run.id<=0||!Number.isSafeInteger(run?.run_attempt)||run.run_attempt<=0)blockers.push('QUALIFICATION_RUN_IDENTITY_INVALID');
 if(run?.status!=='completed'||run?.conclusion!=='success')blockers.push('QUALIFICATION_NOT_SUCCESSFUL');
 for(const name of jobs){
  const matches=(Array.isArray(e?.jobs)?e.jobs:[]).filter(j=>j?.name===name);
  if(matches.length!==1||matches[0].status!=='completed'||matches[0].conclusion!=='success'||matches[0].run_id!==run?.id||matches[0].head_sha!==sha||matches[0].run_attempt!==run?.run_attempt)blockers.push('JOB_NOT_QUALIFIED:'+name);
 }
 for(const name of artifacts){
  const matches=(Array.isArray(e?.artifacts)?e.artifacts:[]).filter(a=>a?.name===name);
  if(matches.length!==1||matches[0].expired!==false||!(matches[0].size_in_bytes>0)||matches[0].workflow_run?.head_sha!==sha||matches[0].workflow_run?.id!==run?.id)blockers.push('ARTIFACT_NOT_VERIFIED:'+name);
 }
 const rows=Array.isArray(e?.hosted_controls)?e.hosted_controls:[];
 if(rows.length!==controls.length||new Set(rows.map(x=>x?.control)).size!==controls.length)blockers.push('HOSTED_CONTROL_SET_INVALID');
 for(const name of controls)if(rows.filter(x=>x?.control===name&&x.passed===true).length!==1)blockers.push('HOSTED_CONTROL_NOT_PASSED:'+name);
 // A machine-readable gate cannot attest independent manual staging, migration/rollback,
 // commercial payments, all 22 role/profile journeys or real-device acceptance.
 return {candidate_sha:sha??null,state:blockers.length?'NO_GO':'ELIGIBLE_FOR_MANUAL_REVIEW',blockers,publication_authorized:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const result=evaluateReleaseReadiness(JSON.parse(readFileSync(process.argv[2]??0,'utf8')));
 console.log(JSON.stringify(result,null,2));
 if(result.state==='NO_GO')process.exitCode=1;
}
