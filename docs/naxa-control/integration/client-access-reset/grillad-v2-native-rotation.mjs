// Candidate server-only GRILLAD V2 rotation. No privileged key or native secret in the client.
import {validPersonalPasswordV2} from './identity-v2.mjs';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
export function createGrilladV2NativeRotation({store,provider,passwordAllowed}){
 if(typeof store?.rotationContext!=='function'||typeof provider?.read!=='function'||typeof provider?.change!=='function'||typeof provider?.verifyAndRevoke!=='function'||typeof passwordAllowed!=='function')throw Error('GR_V2_CONFIG');
 return {passwordAllowed,async rotateAndVerify(reserved,password){
  if(![reserved?.operation,reserved?.user_id,reserved?.provision_id].every(v=>uuid.test(v??''))||!validPersonalPasswordV2(password)||!await passwordAllowed(password))throw Error('GR_V2_DENIED');
  const c=await store.rotationContext(reserved.operation,reserved.user_id,reserved.provision_id);
  if(c?.operation!==reserved.operation||c.user_id!==reserved.user_id||c.provision_id!==reserved.provision_id||c.identifier!==reserved.identifier)throw Error('GR_V2_CONTEXT');
  const native='gr-'+c.provision_id.replaceAll('-','').slice(0,20).toLowerCase();
  const email='grillad-'+(await hash('grillad:internal:'+native)).slice(0,48)+'@accounts.grillad.invalid';
  if(c.native_login!==native||c.auth_alias!==email)throw Error('GR_V2_ALIAS');
  const matches=u=>u?.id===c.user_id&&u.email===email&&!!u.email_confirmed_at&&u.is_anonymous!==true&&u.app_metadata?.grillad_internal===true&&u.app_metadata.grillad_username===native&&u.app_metadata.control_client_request===c.provision_id&&/^[a-f0-9]{64}$/.test(u.app_metadata.grillad_central_phone_hash??'');
  const u=await provider.read(c.user_id);
  if(!matches(u)||u.app_metadata.must_change_password!==true)throw Error('GR_V2_IDENTITY');
  await provider.change(c.user_id,password,{...u.app_metadata,must_change_password:false,grillad_first_use_attempt:c.operation});
  const proof=await provider.verifyAndRevoke(email,password);
  if(!matches(proof)||proof.app_metadata.must_change_password!==false||proof.app_metadata.grillad_first_use_attempt!==c.operation)throw Error('GR_V2_PROOF');
  return {verified:true,operation:c.operation};
 }};
}
