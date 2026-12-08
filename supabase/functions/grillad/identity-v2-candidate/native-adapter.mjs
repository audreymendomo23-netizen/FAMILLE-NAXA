// Isolated GRILLAD adapter. The private SQL candidate deliberately grants no RPC access.
// A trusted server executor and native Auth provider must be supplied and qualified before runtime wiring.
import {createActivationV2} from './activation-v2.mjs';
import {canonicalPersonalLogin} from './identity-v2.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const digest=/^[a-f0-9]{64}$/;
const app='grillad';
const canonical=v=>{const s=canonicalPersonalLogin(app,v);return s&&!/^GR-[0-9A-F]{20}$/.test(s)?s:null;};
const validReservation=r=>r?.ok===true&&uuid.test(r.operation??'')&&uuid.test(r.user_id??'')&&uuid.test(r.provision_id??'')&&canonical(r.identifier)===r.identifier;
const identity=(u,r)=>{const m=u?.app_metadata??{};return u?.id===r.user_id&&!!u.email_confirmed_at&&u.is_anonymous!==true&&m.grillad_internal===true&&m.control_client_request===r.provision_id&&m.grillad_username==='gr-'+r.provision_id.replaceAll('-','').slice(0,20)&&digest.test(m.grillad_central_phone_hash??'')&&typeof u.email==='string';};
export function createGrilladActivationCandidate({privateCall,provider,key,crypto=globalThis.crypto}){
 if(typeof privateCall!=='function'||!provider||!['authorizeIssue','allowAttempt','passwordAllowed','getUser','change','verifyAndClose','context','finish'].every(k=>typeof provider[k]==='function'))throw Error('GRILLAD_ACTIVATION_CONFIGURATION');
 const store={
  async issue({app:scope,actor,pending,digest:d}){
   if(scope!==app||!uuid.test(actor?.id??'')||!uuid.test(actor?.session??'')||!uuid.test(pending?.user_id??'')||!digest.test(d)||!canonical(pending.identifier))return {ok:false};
   return {ok:(await privateCall('activation_v2_issue',{p_actor:actor.id,p_session:actor.session,p_user:pending.user_id,p_digest:d}))===true};
  },
  async exchange({app:scope,identifier,codeDigest,ticketDigest}){
   if(scope!==app||canonical(identifier)!==identifier||!digest.test(codeDigest)||!digest.test(ticketDigest))return {ok:false};
   return {ok:(await privateCall('activation_v2_exchange',{p_login:identifier,p_code_digest:codeDigest,p_ticket_digest:ticketDigest}))===true};
  },
  async reserve({app:scope,ticketDigest,identifier}){
   if(scope!==app||!digest.test(ticketDigest)||canonical(identifier)!==identifier)return null;
   const r=await privateCall('activation_v2_reserve',{p_ticket:ticketDigest,p_login:identifier});
   if(r?.error==='IDENTIFIER_UNAVAILABLE')return {ok:false,error:r.error};
   if(!validReservation(r)||r.identifier!==identifier)return null;
   return r;
  },
  async finish({app:scope,reserved,proof}){
   if(scope!==app||!validReservation(reserved)||proof?.verified!==true||proof.operation!==reserved.operation)return false;
   return (await privateCall('activation_v2_finish',{p_operation:reserved.operation}))===true;
  },
  async uncertain({app:scope,reserved}){
   if(scope===app&&validReservation(reserved))await privateCall('activation_v2_review',{p_operation:reserved.operation});
  }
 };
 const adapter={
  async authorizeIssue(actor,request){
   const pending=await provider.authorizeIssue(actor,request);
   return pending&&canonical(pending.identifier)?pending:null;
  },
  allowAttempt:(ctx,login)=>canonical(login)?provider.allowAttempt(ctx,login):false,
  passwordAllowed:password=>provider.passwordAllowed(password),
  async rotateAndVerify(r,password){
   if(!validReservation(r))throw Error('RESERVATION_REQUIRED');
   const u=await provider.getUser(r.user_id);
   if(!identity(u,r)||u.app_metadata.must_change_password!==true)throw Error('NATIVE_IDENTITY');
   const ctx=await provider.context(r.user_id,r.provision_id);
   if(ctx?.state!=='rotating'||ctx.attempt!==r.operation)throw Error('NATIVE_RESERVATION');
   const native=u.app_metadata.grillad_username;
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('grillad:internal:'+native));
   const alias='grillad-'+Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('').slice(0,48)+'@accounts.grillad.invalid';
   if(u.email!==alias)throw Error('NATIVE_ALIAS');
   try{await provider.change(r.user_id,password,{...u.app_metadata,must_change_password:false,grillad_first_use_attempt:r.operation});}catch{/* one write only; verify exact marker below */}
   const proof=await provider.verifyAndClose(alias,password);
   if(!identity(proof,r)||proof.email!==alias||proof.app_metadata.must_change_password!==false||proof.app_metadata.grillad_first_use_attempt!==r.operation)throw Error('NATIVE_PROOF');
   if(await provider.finish(r.user_id,r.provision_id,r.operation)!==true)throw Error('NATIVE_FINISH');
   return {verified:true,operation:r.operation};
  }
 };
 const core=createActivationV2({store,adapters:{[app]:adapter},key,crypto});
 return {
  issue:(actor,request)=>core.issue({app,actor,request}),
  begin:({identifier,code},rateContext)=>core.begin({app,identifier,code,rateContext}),
  complete:({ticket,fields})=>core.complete({app,ticket,fields})
 };
}
