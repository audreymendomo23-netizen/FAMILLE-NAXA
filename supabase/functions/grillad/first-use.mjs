// GrillaD native first-use orchestration; no client tokens or credentials in replies.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const length=s=>new TextEncoder().encode(s).length;
const validTemporary=s=>typeof s==='string'&&s.length>=12&&length(s)<=72;
const validPersonal=s=>typeof s==='string'&&Array.from(s).length>=8&&Array.from(s).length<=64&&length(s)<=72&&/[a-z]/.test(s)&&/[A-Z]/.test(s)&&/[0-9]/.test(s);
const response=(status,result)=>({status,result});
export async function rotateFirstUse(body,provider){
 const username=String(body.phone??'').trim().toLowerCase();
 if(!/^gr-[0-9a-f]{20}$/.test(username)||!validTemporary(body.password)||!validPersonal(body.new_password)||body.password===body.new_password)return response(400,{error:'INVALID_FIRST_USE'});
 const alias='grillad-'+(await hash('grillad:internal:'+username)).slice(0,48)+'@accounts.grillad.invalid';
 if(!await provider.rateLimit(await hash('grillad:internal:'+username)))return response(429,{error:'TEMPORARILY_LOCKED'});
 const identity=u=>{const m=u?.app_metadata??{};return uuid.test(u?.id??'')&&u.email===alias&&!!u.email_confirmed_at&&u.is_anonymous!==true&&m.grillad_internal===true&&m.grillad_username===username&&uuid.test(m.control_client_request??'')&&username==='gr-'+m.control_client_request.replaceAll('-','').slice(0,20)&&/^[0-9a-f]{64}$/.test(m.grillad_central_phone_hash??'')};
 // Provider must close temporary native Auth sessions before returning an identity.
 const proof=async pass=>{const u=await provider.verify(alias,pass);return identity(u)?u:null};
 const context=async u=>provider.context(u.id,u.app_metadata.control_client_request);
 const matches=(u,ctx)=>u?.app_metadata?.must_change_password===false&&uuid.test(ctx?.attempt??'')&&u.app_metadata.grillad_first_use_attempt===ctx.attempt;
 const finalize=async(u,ctx)=>matches(u,ctx)&&await provider.finish(u.id,u.app_metadata.control_client_request,ctx.attempt);
 // A lost or uncertain response can be reconciled using the new password and exact server marker.
 let u=await proof(body.password);
 if(!u){
  u=await proof(body.new_password);
  if(!u)return response(401,{error:'INVALID_CREDENTIALS'});
  const ctx=await context(u);
  if(!['rotating','complete'].includes(ctx?.state)||!await finalize(u,ctx))return response(409,{error:'FIRST_USE_REVIEW_REQUIRED'});
  return response(200,{state:'complete'});
 }
 let ctx=await context(u);
 if(ctx?.state!=='pending'||u.app_metadata.must_change_password!==true)return response(409,{error:'FIRST_USE_REVIEW_REQUIRED'});
 const attempt=provider.attempt();
 if(!uuid.test(attempt)||!await provider.begin(u.id,u.app_metadata.control_client_request,attempt,u.app_metadata.grillad_reset_generation??null))return response(409,{error:'FIRST_USE_REVIEW_REQUIRED'});
 // Never retry an uncertain privileged write. Re-read proof and reconcile.
 try{await provider.change(u.id,body.new_password,{...u.app_metadata,must_change_password:false,grillad_first_use_attempt:attempt});}catch{}
 const confirmed=await proof(body.new_password);
 if(!confirmed||confirmed.id!==u.id)return response(409,{error:'FIRST_USE_REVIEW_REQUIRED'});
 ctx=await context(confirmed);
 if(ctx?.attempt!==attempt||!['rotating','complete'].includes(ctx.state)||!await finalize(confirmed,ctx))return response(409,{error:'FIRST_USE_REVIEW_REQUIRED'});
 return response(200,{state:'complete'});
}
