// Experimental native Supabase MFA, not first-factor passkey sign-in.
export const deviceOrigin='https://naxa-control.pages.dev';
const rpId='naxa-control.pages.dev';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function verifyDeviceFactor({request,token,origin,platform=globalThis.PublicKeyCredential,credentials=globalThis.navigator?.credentials,signal,now=Date.now()}){
 if(origin!==deviceOrigin||!token||!platform||typeof platform.parseCreationOptionsFromJSON!=='function'||typeof platform.parseRequestOptionsFromJSON!=='function'||typeof credentials?.create!=='function'||typeof credentials?.get!=='function')throw Error('DEVICE_UNAVAILABLE');
 if(signal?.aborted)throw Error('DEVICE_CANCELLED');
 if(await platform.isUserVerifyingPlatformAuthenticatorAvailable?.()!==true)throw Error('DEVICE_UNAVAILABLE');
 if(await request('naxa_control_mfa_enrollment_allowed',{},token,true)!==true)throw Error('ACCESS_DENIED');
 const u=await request('user',undefined,token);
 if(u?.app_metadata?.app_code!=='naxa-control'||!u?.email_confirmed_at||!Array.isArray(u.factors??[]))throw Error('ACCESS_DENIED');
 const verified=(u.factors??[]).filter(f=>f.status==='verified');
 let f=verified.find(f=>f.factor_type==='webauthn'&&uuid.test(f.id)&&/^My NAXA Device [A-F0-9]{8}$/.test(f.friendly_name??''));
 if(!f&&verified.length)throw Error('DEVICE_EXISTING_FACTOR');
 if(!f&&(!Array.isArray(u.identities)||!u.identities.some(i=>i.provider==='google')))throw Error('ACCESS_DENIED');
 let mode=f?'request':'create';
 if(!f){
  for(const old of u.factors??[])if(old.factor_type==='webauthn'&&old.status==='unverified'&&uuid.test(old.id)&&/^My NAXA Device [A-F0-9]{8}$/.test(old.friendly_name??''))await request('factors/'+old.id,undefined,token,false,'DELETE');
  f=await request('factors',{factor_type:'webauthn',friendly_name:'My NAXA Device '+crypto.randomUUID().slice(0,8).toUpperCase()},token);
  if(f?.type!=='webauthn'||!uuid.test(f.id))throw Error('DEVICE_FAILED');
 }
 const c=await request('factors/'+f.id+'/challenge',{webauthn:{rpId,rpOrigins:[origin]}},token);
 const raw=c?.webauthn?.credential_options?.publicKey;
 if(c?.type!=='webauthn'||!uuid.test(c.id)||c.webauthn.type!==mode||!raw||typeof raw.challenge!=='string'||raw.challenge.length<16||!Number.isFinite(c.expires_at)||c.expires_at*1000<=now||signal?.aborted)throw Error('DEVICE_FAILED');
 let options;
 if(mode==='create'){
  if(raw.rp?.id!==rpId||!raw.user?.id)throw Error('DEVICE_ORIGIN');
  const name=raw.user.name||'My NAXA';
  options=platform.parseCreationOptionsFromJSON({...raw,user:{...raw.user,name,displayName:raw.user.displayName||name}});
  options.authenticatorSelection={...options.authenticatorSelection,authenticatorAttachment:'platform',userVerification:'required'};
  options.hints=['client-device'];
  options.attestation='none';
 }else{
  if(raw.rpId!==rpId||!Array.isArray(raw.allowCredentials)||!raw.allowCredentials.length)throw Error('DEVICE_ORIGIN');
  options=platform.parseRequestOptionsFromJSON(raw);options.userVerification='required';
 }
 options.timeout=Math.min(Number(options.timeout)||60000,60000);
 let cred;try{cred=await credentials[mode==='create'?'create':'get']({publicKey:options,signal})}catch(e){throw Error(['AbortError','NotAllowedError'].includes(e?.name)?'DEVICE_CANCELLED':'DEVICE_FAILED')}
 if(signal?.aborted)throw Error('DEVICE_CANCELLED');
 if(!cred||cred.type!=='public-key'||typeof cred.toJSON!=='function')throw Error('DEVICE_FAILED');
 const data=cred.toJSON();
 if(data?.type!=='public-key'||!data.id||!data.rawId||!data.response?.clientDataJSON||(mode==='create'?!data.response.attestationObject:!data.response.authenticatorData||!data.response.signature))throw Error('DEVICE_FAILED');
 const result=await request('factors/'+f.id+'/verify',{challenge_id:c.id,webauthn:{type:mode,rpId,rpOrigins:[origin],credential_response:data}},token);
 if(typeof result?.access_token!=='string'||!result.access_token)throw Error('DEVICE_FAILED');
 return result.access_token; // never mint or modify JWT; workspace RPC still enforces live AAL2.
}
