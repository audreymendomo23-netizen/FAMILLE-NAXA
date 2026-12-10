// Evidence inventory, not an authorization mechanism. Never deploys, grants rights, invokes a provider or admits a model.
export const releaseGates=Object.freeze({
 V09:['individual_contract_matrix','offline_72h','accessibility_target','cross_platform_e2e'],
 V10:['isolated_target_approval','live_rls_negative_tests','session_revocation','two_device_sync'],
 V11:['my_naxa_sandbox','jobly_sandbox','campus237_sandbox','cotiz_sandbox','widemeet_sandbox'],
 V12:['verified_partner_identity','consent_revocation','notification_delivery','signed_exchange'],
 V13:['licensed_corpus_1500','verified_video_1000_plus','grounded_answer_evaluation','voice_accessibility'],
 V14:['independent_field_holdout','training_rights','calibration_abstention','geodata_consent'],
 V15:['security_load','field_acceptance','signed_apk','production_target_approval']
});
const hex=(v,n)=>typeof v==='string'&&new RegExp('^[a-f0-9]{'+n+'}$').test(v);
const allowedKinds=new Set(['authenticated_sandbox','independent_field','target_device','reviewed_contract','signed_release','reviewed_rights']);
const ok=(e,sha)=>e&&e.sha===sha&&e.verdict==='pass'&&allowedKinds.has(e.kind)&&typeof e.reviewer==='string'&&e.reviewer.trim().length>0&&typeof e.reference==='string'&&e.reference.trim().length>0&&hex(e.artifactSha256,64)&&e.independentReview===true;
export function releaseReadiness({sha,evidence=[],vision}={}){
 if(!hex(sha,40)||!Array.isArray(evidence))throw Error('INVALID_RELEASE_EVIDENCE');
 const rows=Object.entries(releaseGates).map(([wave,keys])=>{
  const missing=keys.filter(key=>{const found=evidence.filter(e=>e?.key===key);return found.length!==1||!ok(found[0],sha)});
  if(wave==='V14'&&(vision?.decision!=='admitted'||vision?.inferenceEnabled!==true))missing.push('vision_not_admitted');
  return {wave,missing,status:missing.length?'blocked':'evidence_review_required'};
 });
 return {sha,rows,allEvidencePresent:rows.every(r=>r.missing.length===0),deploymentAuthorized:false,scientificAdmissionGranted:false,remoteAccessGranted:false,automaticPaymentEnabled:false};
}
