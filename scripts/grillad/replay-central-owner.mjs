// Operator-side candidate only. Never import into a public client or an Edge route.
// Reuse the authenticated My NAXA owner API; no direct Auth Admin or SQL mutation.
const endpoint='https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/naxa-control-client-provision';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const phone=/^\+[1-9][0-9]{7,14}$/;
const stages=['sellerAliasIssuer','sellerInvitationAcceptance','fixtureMarkerAdministration','twoSiteTrial','secretAdministration','operatorApproved'];
export function replayProvisionBlockers(readiness){
 return stages.filter(k=>readiness?.[k]!==true);
}
export function createReplayCentralOwner({operatorToken,publicKey,fetcher=fetch}){
 if(typeof operatorToken!=='string'||!/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(operatorToken)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publicKey??''))throw Error('CENTRAL_OPERATOR_SESSION_REQUIRED');
 async function call(body){
  let r;try{r=await fetcher(endpoint,{method:'POST',headers:{apikey:publicKey,Authorization:'Bearer '+operatorToken,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)})}catch{throw Error('CENTRAL_RECONCILIATION_REQUIRED')}
  if(!r.ok)throw Error('CENTRAL_REQUEST_REFUSED_OR_UNCERTAIN');
  const x=await r.json().catch(()=>null);if(x?.ok!==true)throw Error('CENTRAL_RECONCILIATION_REQUIRED');return x;
 }
 async function capabilities(){const x=await call({action:'capabilities'});return Array.isArray(x.applications)&&x.applications.some(a=>a.code==='grillad'&&a.identity==='alias')}
 async function status(request){if(!uuid.test(request??''))throw Error('CENTRAL_REQUEST_INVALID');const x=await call({action:'status',app:'grillad',request_id:request.toLowerCase()});if(!['not_found','reserved','complete','review'].includes(x.status))throw Error('CENTRAL_RECONCILIATION_REQUIRED');return x.status}
 // Readiness is supplied by the trusted operator-side runner, not by an HTTP client.
 // Do not start a partial owner creation while the seller/fixture path is unsupported.
 async function provision({request,controlledPhone,identityNote,identityVerified,customerConsent,readiness}){
  if(replayProvisionBlockers(readiness).length)throw Error('REPLAY_FULL_PATH_NOT_READY');
  if(!uuid.test(request??'')||!phone.test(controlledPhone??'')||typeof identityNote!=='string'||identityNote.trim().length<15||identityNote.length>500||identityVerified!==true||customerConsent!==true)throw Error('REPLAY_OPERATOR_PROOF_REQUIRED');
  if(!await capabilities())throw Error('CENTRAL_ALIAS_NOT_AVAILABLE');
  const id=request.toLowerCase();if(await status(id)!=='not_found')throw Error('CENTRAL_RECONCILIATION_REQUIRED');
  const x=await call({action:'create',app:'grillad',request_id:id,phone:controlledPhone,organization:'GRILLAD QUALIFICATION '+id.slice(0,8),site:'A - qualification',plan:'grillad_premium_month',identity_note:identityNote,identity_verified:true,customer_consent:true});
  if(x.status!=='billing_only'||x.request_id!==id||!uuid.test(x.organization_id??'')||x.login_id!=='gr-'+id.replaceAll('-','').slice(0,20)||x.require_password_change!==true||typeof x.temporary_password!=='string'||x.temporary_password.length<8)throw Error('CENTRAL_RECONCILIATION_REQUIRED');
  // This receipt must be delivered once in memory through an authorized secure channel.
  // Rotation triggers the existing central 72h trial; this adapter never changes billing.
  return {request:id,org:x.organization_id,identifier:x.login_id,temporaryPassword:x.temporary_password,stage:'rotation_required'};
 }
 return {capabilities,status,provision};
}
