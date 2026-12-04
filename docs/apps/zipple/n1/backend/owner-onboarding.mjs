// Server adapter only. This module issues no ZIPPLE session and returns no Auth credentials.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const loginId=/^zp-[0-9a-f]{32}$/;
const locales=new Set(['fr','en']);
const kinds=new Set(['privacy','terms']);

function verifiedOwner(user, record) {
  return user?.id===record.auth_user_id
    && user.email?.toLowerCase()===record.auth_alias
    && Boolean(user.email_confirmed_at)
    && user.app_metadata?.app_code==='zipple'
    && user.app_metadata?.zipple_provision_request===record.request_id;
}

function exactDocuments(documents) {
  return Array.isArray(documents) && documents.length===2
    && new Set(documents.map(document=>document?.kind)).size===2
    && documents.every(document=>kinds.has(document.kind)
      && ['version','title','content'].every(field=>typeof document[field]==='string' && Boolean(document[field].trim())));
}

function acceptedVersions(documents, accepted) {
  return accepted!==null && typeof accepted==='object' && !Array.isArray(accepted)
    && Object.keys(accepted).length===2
    && documents.every(document=>Object.hasOwn(accepted,document.kind) && accepted[document.kind]===document.version);
}

export function createZippleOwnerOnboarding({rpc, rateLimit, verifyPassword, rotatePassword, newAttempt=()=>crypto.randomUUID()}) {
  async function identify(identifier) {
    const login=typeof identifier==='string'?identifier.trim().toLowerCase():'';
    if(!loginId.test(login))return null;
    await rateLimit({action:'login',identifier:login});
    const record=await rpc('zp_owner_onboarding_identity',{p_login_id:login});
    if(!uuid.test(record?.request_id??'') || !uuid.test(record?.auth_user_id??'')
      || login!=='zp-'+record.request_id.replaceAll('-','').toLowerCase()
      || record?.auth_alias!==login+'@example.invalid'
      || !['staged','rotating','complete'].includes(record?.state))return null;
    return record;
  }

  async function documents(locale) {
    const result=locales.has(locale)?await rpc('zp_owner_documents',{p_locale:locale}):null;
    return exactDocuments(result)?result:null;
  }

  async function authenticate(record, password) {
    if(typeof password!=='string' || !password.length || password.length>1024)return null;
    const user=await verifyPassword(record.auth_alias,password);
    return verifiedOwner(user,record)?user:null;
  }

  async function finish(record, attempt, locale, acceptances) {
    const ok=await rpc('zp_complete_owner_onboarding',{
      p_request_id:record.request_id,p_auth_user_id:record.auth_user_id,
      p_attempt_id:attempt,p_locale:locale,p_acceptances:acceptances
    });
    return {state:ok===true?'complete':'review_required'};
  }

  async function requirements({identifier,password,locale}) {
    const record=await identify(identifier);
    if(!record)return {state:'denied'};
    const user=await authenticate(record,password);
    if(!user)return {state:'denied'};
    if(record.state==='complete')return {state:'complete'};
    const resumed=record.state==='rotating' && uuid.test(record.rotation_attempt??'')
      && user.app_metadata.zipple_owner_rotation===record.rotation_attempt;
    if(record.state==='rotating'&&!resumed)return {state:'review_required'};
    const result=await documents(locale);
    if(!result)return {state:'documents_unavailable'};
    return {state:'onboarding_required',locale,documents:result,...(resumed?{rotationCompleted:true}:{})};
  }

  async function complete({identifier,currentPassword,newPassword,locale,acceptances}) {
    if(typeof newPassword!=='string' || newPassword.length<12 || new TextEncoder().encode(newPassword).length>72)return {state:'invalid_password'};
    const record=await identify(identifier);
    if(!record)return {state:'denied'};

    if(record.state!=='staged') {
      if(!uuid.test(record.rotation_attempt??''))return {state:'review_required'};
      const user=await authenticate(record,newPassword);
      if(!user || user.app_metadata.zipple_owner_rotation!==record.rotation_attempt) {
        return await authenticate(record,currentPassword)?{state:'review_required'}:{state:'denied'};
      }
      if(record.state==='complete')return {state:'complete'};
      const result=await documents(locale);
      if(!result)return {state:'documents_unavailable'};
      if(!acceptedVersions(result,acceptances))return {state:'acceptances_required',rotationCompleted:true};
      return finish(record,record.rotation_attempt,locale,acceptances);
    }

    if(newPassword===currentPassword)return {state:'invalid_password'};
    const user=await authenticate(record,currentPassword);
    if(!user)return {state:'denied'};
    const result=await documents(locale);
    if(!result)return {state:'documents_unavailable'};
    if(!acceptedVersions(result,acceptances))return {state:'acceptances_required'};

    const attempt=newAttempt();
    if(!uuid.test(attempt))throw Error('ZIPPLE_OWNER_ATTEMPT_INVALID');
    const started=await rpc('zp_begin_owner_rotation',{
      p_request_id:record.request_id,p_auth_user_id:record.auth_user_id,p_attempt_id:attempt
    });
    if(started!==true)return {state:'review_required'};

    // One Auth write. An uncertain reply cannot cause a second write on replay.
    // The provider must update the password and trusted marker in one call.
    try{
      await rotatePassword(record.auth_user_id,newPassword,{...user.app_metadata,zipple_owner_rotation:attempt});
    }catch{
      return {state:'review_required'};
    }
    const changed=await authenticate(record,newPassword);
    if(!changed || changed.app_metadata.zipple_owner_rotation!==attempt)return {state:'review_required'};
    return finish(record,attempt,locale,acceptances);
  }

  return {requirements,complete};
}
