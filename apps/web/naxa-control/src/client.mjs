import {verifyDeviceFactor} from './device-mfa.mjs';
import {beginGoogle,clearGoogleTransaction,googleProviderRedirect} from './google-oauth.mjs';
import {createRecoveryClient} from '../../admin-console/src/zipple-recovery.mjs';
import {enrollmentQrImage,assertProviderTotp} from './enrollment-qr.mjs';
export function createControlClient({url,key,fetcher=fetch,managedPasswords=false,deviceMfa=false,loyablePasswordOnly=false,passwordOnly=false,loyableIdentityV2=false}){
 const auth=createRecoveryClient({url,key,fetcher});
 async function rpc(name,body,token){if(!token)throw Error('ACCESS_DENIED');const r=await fetcher(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('ACCESS_DENIED');return r.json()}
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 async function authRequest(path,method,body,token){const r=await fetcher(url+'/auth/v1/'+path,{method,headers:{apikey:key,'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});if(!r.ok){
  if(loyablePasswordOnly&&path==='token?grant_type=password'){
   if(r.status===429)throw Error('CLIENT_LOGIN_RATE_LIMIT');
   const response=await r.json().catch(()=>null);
   if((response?.error_code??response?.code)==='invalid_credentials')throw Error('CLIENT_LOGIN_CREDENTIALS');
  }
  if(deviceMfa&&path.startsWith('factors')){let b;try{b=await r.clone().json()}catch{}const e=b?.error_code??b?.code;if(typeof e==='string'&&/^mfa_webauthn_(enroll|verify)_(not_enabled|disabled)$/.test(e))throw Error('DEVICE_DISABLED');}if(path.startsWith('user/identities/authorize?')){let b;try{b=await r.json()}catch{}if(b?.error_code==='manual_linking_disabled'||b?.code==='manual_linking_disabled')throw Error('GOOGLE_LINK_DISABLED');}if(path.endsWith('/verify')&&r.status===422){let b;try{b=await r.json()}catch{}if(b?.error_code==='mfa_verification_failed'||b?.code==='mfa_verification_failed')throw Error('MFA_CODE_INVALID');}if(path.endsWith('/verify')&&r.status===429)throw Error('MFA_RATE_LIMIT');throw Error('ACCESS_DENIED');}const raw=await r.text();return raw?JSON.parse(raw):null;}
 async function login(email,password){
  const grant='token?grant_type=password';
  if(!loyablePasswordOnly)return prepareSession(await authRequest(grant,'POST',{email,password}));

  let session;
  try{
   session=await authRequest(grant,'POST',{email:email.trim(),password});
  }catch(error){
   if(error?.message==='CLIENT_LOGIN_CREDENTIALS'||error?.message==='CLIENT_LOGIN_RATE_LIMIT')throw error;
   throw Error('CLIENT_LOGIN_UNAVAILABLE');
  }

  const token=session?.access_token;
  if(typeof token!=='string'||!token||managedPasswords)throw Error('CLIENT_LOGIN_UNAVAILABLE');
  try{
   const allowed=await rpc('naxa_control_loyable_password_allowed',{},token);
   if(allowed===true)return {token,factors:[],loyableProvisionOnly:true};
   if(allowed===false)throw Error('CLIENT_LOGIN_PERMISSION');
   throw Error('CLIENT_LOGIN_UNAVAILABLE');
  }catch(error){
   try{await auth.logout(token)}catch{}
   if(error?.message==='CLIENT_LOGIN_PERMISSION')throw error;
   throw Error('CLIENT_LOGIN_UNAVAILABLE');
  }
 }
 async function startGoogleLink(email,password,options){
  if(managedPasswords||typeof email!=='string'||typeof password!=='string'||!email||!password)throw Error('GOOGLE_ACCESS_DENIED');
  const s=await authRequest('token?grant_type=password','POST',{email,password}),token=s?.access_token;
  if(typeof token!=='string'||!token)throw Error('GOOGLE_ACCESS_DENIED');
  try{
   const u=await authRequest('user','GET',undefined,token);
   if(!uuid.test(u?.id??'')||u?.app_metadata?.app_code!=='naxa-control'||!u?.email_confirmed_at||u.email?.toLowerCase()!==email.trim().toLowerCase()||!Array.isArray(u.identities)||!u.identities.some(i=>i.provider==='email')||!Array.isArray(u.factors??[]))throw Error('GOOGLE_ACCESS_DENIED');
   if(u.identities.some(i=>i.provider==='google'))throw Error('GOOGLE_ALREADY_LINKED');
   if((u.factors??[]).some(f=>f.status==='verified'))throw Error('GOOGLE_LINK_MFA_REQUIRED');
   if(await rpc('naxa_control_mfa_enrollment_allowed',{},token)!==true)throw Error('GOOGLE_ACCESS_DENIED');
   const link=new URL(await beginGoogle({...options,linkUserId:u.id}));
   const result=await authRequest('user/identities/authorize?'+link.searchParams.toString(),'GET',undefined,token);
   return googleProviderRedirect(result?.url);
  }catch(e){clearGoogleTransaction(options.storage);try{await auth.logout(token)}catch{}throw e;}
 }
 async function googleSession(code,verifier,linkUserId=null){
  if(managedPasswords||typeof code!=='string'||!code||!/^([a-f0-9]{64})$/.test(verifier)||(linkUserId!==null&&!uuid.test(linkUserId)))throw Error('GOOGLE_ACCESS_DENIED');
  const session=await authRequest('token?grant_type=pkce','POST',{auth_code:code,code_verifier:verifier});
  return prepareSession(session,true,linkUserId);
 }
 async function prepareSession(session,google=false,linkUserId=null,forceTotp=false){
  const token=session?.access_token;
  if(typeof token!=='string'||!token)throw Error('ACCESS_DENIED');
  try{
   if(managedPasswords||passwordOnly){
    const state=await rpc('naxa_control_password_status',{},token);
    if(!state||!['temporary','ready','legacy'].includes(state.state)||typeof state.mfa_required!=='boolean')throw Error('MANAGED_PASSWORD_BLOCKED');
    if(state.state==='temporary'){if(!managedPasswords||!uuid.test(state.generation??''))throw Error('MANAGED_PASSWORD_BLOCKED');return {token,factors:[],passwordGeneration:state.generation};}
    // Legacy operators may enter directly only if the authoritative server policy explicitly permits password-only access.
    if(['ready','legacy'].includes(state.state)&&state.mfa_required===false)return {token,factors:[],passwordReady:true};
    if(passwordOnly)throw Error('MANAGED_PASSWORD_BLOCKED');
   }
   const user=await authRequest('user','GET',undefined,token);
   if(linkUserId&&user?.id!==linkUserId)throw Error('GOOGLE_ACCESS_DENIED');
   if(google&&(user?.app_metadata?.app_code!=='naxa-control'||!user?.email_confirmed_at||!Array.isArray(user?.identities)||!user.identities.some(i=>i.provider==='google')))throw Error('GOOGLE_ACCESS_DENIED');
   const factors=(user?.factors??[]).filter(f=>f.factor_type==='totp'&&f.status==='verified'&&uuid.test(f.id)).map(f=>({id:f.id,name:f.friendly_name||'Authentificateur'}));
   if(await rpc('naxa_control_mfa_enrollment_allowed',{},token)!==true)throw Error('ACCESS_DENIED');
   if(deviceMfa&&!managedPasswords&&user?.app_metadata?.app_code==='naxa-control'&&user?.email_confirmed_at){
    const verified=(user.factors??[]).filter(f=>f.status==='verified');
    const device=verified.some(f=>f.factor_type==='webauthn'&&uuid.test(f.id)&&/^My NAXA Device [A-F0-9]{8}$/.test(f.friendly_name??''));
    if(device)return {token,factors,device:true,deviceExisting:true};
    if(!verified.length&&!forceTotp&&Array.isArray(user.identities)&&user.identities.some(i=>i.provider==='google'))return {token,factors:[],device:true,deviceExisting:false};
    if(verified.length&&!factors.length)throw Error('DEVICE_EXISTING_FACTOR');
   }
   if(factors.length)return {token,factors};
   // Clear only abandoned, unverified enrollments from this console.
   for(const f of user?.factors??[])if(f.factor_type==='totp'&&f.status==='unverified'&&(f.friendly_name==='NAXA CONTROL'||/^My NAXA [A-F0-9]{8}$/.test(f.friendly_name??''))&&uuid.test(f.id))await authRequest('factors/'+f.id,'DELETE',undefined,token);
   const label='My NAXA '+crypto.randomUUID().slice(0,8).toUpperCase();
   const f=await authRequest('factors','POST',{factor_type:'totp',friendly_name:label,issuer:'NAXA CONTROL'},token);
   if(!uuid.test(f?.id??'')||typeof f?.totp?.secret!=='string'||!/^[A-Z2-7]{16,128}$/i.test(f.totp.secret))throw Error('ACCESS_DENIED');
   assertProviderTotp(f.totp.secret,f.totp.uri);
   return {token,factors:[{id:f.id,name:label}],enrollmentSecret:f.totp.secret.toUpperCase(),enrollmentQr:enrollmentQrImage(f.totp.secret.toUpperCase(),label)};
  }catch(e){try{await auth.logout(token)}catch{}throw e;}
 }
 async function deviceVerify(token,options){
  if(!deviceMfa||managedPasswords||!token)throw Error('DEVICE_UNAVAILABLE');
  return verifyDeviceFactor({...options,token,request:(path,body,t,isRpc=false,method)=>isRpc?rpc(path,body,t):authRequest(path,method??(body===undefined?'GET':'POST'),body,t)});
 }
 // Explicit step-up for the isolated grant administration candidate. Never auto-enroll
 // or remove a factor from an existing password-only session.
 async function grantAdminStepUp(token){
  if(!managedPasswords||!token||loyablePasswordOnly)throw Error('ACCESS_DENIED');
  const d=await rpc('naxa_control_dashboard',{p_app:null},token);
  if(d?.role!=='administrator'||await rpc('naxa_control_mfa_enrollment_allowed',{},token)!==true)throw Error('ACCESS_DENIED');
  const u=await authRequest('user','GET',undefined,token);
  const factors=(u?.factors??[]).filter(f=>f.factor_type==='totp'&&f.status==='verified'&&uuid.test(f.id)).map(f=>({id:f.id,name:f.friendly_name||'Authentificateur'}));
  if(!factors.length)throw Error('MFA_ENROLLMENT_REQUIRED');
  return {token,factors};
 }
 async function startTotp(token){if(!deviceMfa||managedPasswords||!token)throw Error('ACCESS_DENIED');return prepareSession({access_token:token},false,null,true);}
 async function verify(token,factor,code){
  if(!token||!uuid.test(factor)||!/^\d{6}$/.test(code))throw Error('INVALID_CODE');
  const c=await authRequest('factors/'+factor+'/challenge','POST',{},token);
  if(!uuid.test(c?.id??''))throw Error('ACCESS_DENIED');
  const s=await authRequest('factors/'+factor+'/verify','POST',{challenge_id:c.id,code},token);
  if(typeof s?.access_token!=='string'||!s.access_token)throw Error('ACCESS_DENIED');
  return s.access_token;
 }
 async function passwordAction(token,body){
  if(!managedPasswords||!token)throw Error('ACCESS_DENIED');
  const r=await fetcher(url+'/functions/v1/naxa-control-password',{method:'POST',headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(90000)});
  if(!r.ok||(await r.json())?.ok!==true)throw Error('MANAGED_PASSWORD_FAILED');
  return true;
 }
 async function clientProvision(token,body){
  if(!token)throw Error('ACCESS_DENIED');
  const r=await fetcher(url+'/functions/v1/naxa-control-client-provision',{method:'POST',headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(75000)});
  if(!r.ok)throw Error('CLIENT_PROVISION_UNCONFIRMED');
  const data=await r.json();
  if(data?.ok!==true)throw Error('CLIENT_PROVISION_UNCONFIRMED');
  return data;
 }
 async function loyableOwner(token,body){
  if(body.identity_version===2&&!loyableIdentityV2)throw Error('CLIENT_PROVISION_UNCONFIRMED');
  if(!token)throw Error('ACCESS_DENIED');
  const r=await fetcher(url+'/functions/v1/naxa-control-loyable-owner',{method:'POST',headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(75000)});
  if(!r.ok)throw Error('CLIENT_PROVISION_UNCONFIRMED');const data=await r.json();
  if(body.identity_version===2){if(!loyableIdentityV2||data?.ok!==true||data.identity_version!==2||!/^LY-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(data.login_id??'')||!/^\d{6}$/.test(data.activation_code??'')||data.expires_in!==600||data.require_password_change!==true||'temporary_password' in data)throw Error('CLIENT_PROVISION_UNCONFIRMED');return data;}
  if(data?.ok!==true||!/^LY-[A-Z0-9]{12}$/.test(data.login_id??'')||typeof data.temporary_password!=='string'||data.require_password_change!==true)throw Error('CLIENT_PROVISION_UNCONFIRMED');return data;
 }
 return {staffAdminSnapshot:(token,user)=>rpc('naxa_control_staff_admin_snapshot',{p_user:user},token),staffAdminHistory:(token,user)=>rpc('naxa_control_staff_admin_history',{p_user:user},token),staffAdminChange:(token,fields)=>rpc('naxa_control_staff_admin_change',fields,token),staffAdminMandate:(token,fields)=>rpc('naxa_control_staff_admin_mandate',fields,token),integrationInventory:token=>rpc('naxa_control_integration_inventory',{},token),regionalRegister:token=>rpc('naxa_control_regional_register',{},token),regionalConfigure:(token,manager,regions,members,reason)=>rpc('naxa_control_regional_configure',{p_manager:manager,p_regions:regions,p_members:members,p_reason:reason},token),regionalSummary:(token,from,to)=>rpc('naxa_control_regional_summary',{p_from:from,p_to:to},token),loyablePasswordAllowed:token=>rpc('naxa_control_loyable_password_allowed',{},token),deviceVerify,startTotp,grantAdminStepUp,startGoogleLink,googleSession,loyableIdentityV2,loyableOwner,loyableOwnerStatus:(token,id)=>rpc('naxa_control_loyable_owner_status',{p_id:id},token),clientProvision,passwordAction,passwordRegister:token=>{if(!managedPasswords)throw Error('ACCESS_DENIED');return rpc('naxa_control_password_register',{},token)},baCommissions:(token,app=null)=>rpc('naxa_control_ba_commissions',{p_app:app},token),collectionAdminCancel:(token,version,reason)=>rpc('naxa_control_collection_admin_cancel',{p_version:version,p_reason:reason},token),collectionReviewReceiver:(token,fields)=>rpc('naxa_control_collection_admin_review_receiver',fields,token),collectionSuspendReceiver:(token,fields)=>rpc('naxa_control_collection_admin_suspend_receiver',fields,token),collectionPilotCandidates:(token,product)=>rpc('naxa_control_collection_pilot_candidates',{p_product:product},token),collectionPilotEnroll:(token,fields)=>rpc('naxa_control_collection_pilot_enroll',fields,token),collectionPilotRevoke:(token,fields)=>rpc('naxa_control_collection_pilot_revoke',fields,token),collectionPendingDeclarations:token=>rpc('naxa_control_collection_pending_declarations',{},token),collectionReviewCredit:(token,fields)=>rpc('naxa_control_collection_review_declared_credit',fields,token),collectionAdminList:token=>rpc('naxa_control_collection_admin_list',{},token),collectionAdminPropose:(token,fields)=>rpc('naxa_control_collection_admin_propose',fields,token),billingReconciliation:(token,app=null)=>rpc('naxa_control_billing_reconciliation',{p_app:app},token),notificationsRefresh:token=>rpc('naxa_control_notifications_refresh',{},token),notificationsList:token=>rpc('naxa_control_notifications_list',{},token),notificationRead:(token,id)=>rpc('naxa_control_notification_read',{p_id:id},token),crmSummary:(token,from,to)=>rpc('naxa_control_crm_summary',{p_from:from,p_to:to},token),crmPhotoUpload:(token,id,mime,base64,lat,lon)=>rpc('naxa_control_crm_photo_upload',{p_activity:id,p_mime:mime,p_base64:base64,p_lat:lat,p_lon:lon},token),crmPhotoRead:(token,id)=>rpc('naxa_control_crm_photo_read',{p_activity:id},token),crmPortfolio:token=>rpc('naxa_control_crm_portfolio',{},token),crmList:token=>rpc('naxa_control_crm_list',{},token),crmAdd:(token,fields)=>rpc('naxa_control_crm_add',fields,token),crmSubmit:(token,id)=>rpc('naxa_control_crm_submit',{p_report:id},token),kycImageUpload:(token,id,revision,doc,mime,base64)=>rpc('naxa_control_kyc_image_upload',{p_case:id,p_revision:revision,p_doc:doc,p_mime:mime,p_base64:base64},token),kycImageRead:(token,id,revision,doc)=>rpc('naxa_control_kyc_image_read',{p_case:id,p_revision:revision,p_doc:doc},token),kycImageCheck:(token,id,revision,evidence,reason)=>rpc('naxa_control_kyc_image_check',{p_case:id,p_revision:revision,p_evidence:evidence,p_reason:reason},token),kycCatalog:token=>rpc('naxa_control_kyc_catalog',{},token),kycList:token=>rpc('naxa_control_kyc_list',{},token),kycCreate:(token,fields)=>rpc('naxa_control_kyc_create',fields,token),kycTransition:(token,id,expected,revision,next,reason)=>rpc('naxa_control_kyc_transition',{p_case:id,p_expected:expected,p_revision:revision,p_next:next,p_reason:reason},token),sessionAllowed:token=>rpc('naxa_control_session_allowed',{},token),profileGet:token=>rpc('naxa_control_profile_get',{},token),profileUpdate:(token,phone,whatsapp,language,reminders)=>rpc('naxa_control_profile_update',{p_phone:phone,p_whatsapp:whatsapp,p_language:language,p_optional_reminders:reminders},token),operatorList:(token,query='')=>rpc('naxa_control_operator_list',{p_query:query},token),operatorSetActive:(token,user,expected,active,reason)=>rpc('naxa_control_operator_set_active',{p_user:user,p_expected:expected,p_active:active,p_reason:reason},token),staffList:token=>rpc('naxa_control_staff_list',{},token),staffScopedProvisionable:(token,id)=>rpc('naxa_control_staff_scoped_provisionable',{p_request:id},token),scopedStaffGrantSnapshot:(token,id)=>rpc('naxa_control_scoped_staff_grant_snapshot',{p_user:id},token),scopedStaffGrantChange:(token,id,expected,active,reason)=>rpc('naxa_control_scoped_staff_grant_change',{p_user:id,p_expected:expected,p_active:active,p_reason:reason},token),staffRequest:(token,fields)=>rpc('naxa_control_staff_request',fields,token),staffBind:(token,id,user,reason)=>rpc('naxa_control_staff_bind',{p_request:id,p_user:user,p_reason:reason},token),baReactivate:(token,user,reason)=>rpc('naxa_control_ba_reactivate',{p_user:user,p_reason:reason},token),chat:(token,action,thread=null,message=null,body=null)=>rpc('naxa_control_chat_agent',{p_action:action,p_thread:thread,p_message:message,p_body:body},token),login,verify,logout:auth.logout,dashboard:(token,app=null)=>rpc('naxa_control_dashboard',{p_app:app},token),decide:(token,user,app,decision,reason)=>rpc('naxa_control_account_decide',{p_user:user,p_app:app,p_decision:decision,p_reason:reason},token),transition:(token,ticket,expected,next,reason)=>rpc('naxa_control_ticket_transition',{p_ticket:ticket,p_expected:expected,p_next:next,p_reason:reason},token)};
}
