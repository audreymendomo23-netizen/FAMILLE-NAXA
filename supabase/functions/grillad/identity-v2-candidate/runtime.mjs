// Runtime integration: all credentials remain server-side, all database calls are allowlisted.
import {createGrilladActivationCandidate} from './native-adapter.mjs';
const rpcNames=new Set(['activation_v2_issue','activation_v2_exchange','activation_v2_reserve','activation_v2_finish','activation_v2_review']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
export function createGrilladIdentityRuntime({url,key,service,hmacHex,enabled,fetcher=fetch,crypto=globalThis.crypto,authorizeIssue,passwordAllowed,allowAttempt}){
 if(enabled!==true||!/^https?:\/\/[^/]+$/.test(url)||!key||!service||! /^[a-f0-9]{64}$/i.test(hmacHex??'')||typeof passwordAllowed!=='function'||typeof allowAttempt!=='function')return null;
 const hmac=new Uint8Array(hmacHex.match(/../g).map(x=>parseInt(x,16)));
 async function call(path,{method='POST',body,token=service,apiKey=service}={}){
  const r=await fetcher(url+path,{method,headers:{apikey:apiKey,Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('IDENTITY_UPSTREAM');
  return r.status===204?null:await r.json();
 }
 const rpc=(name,body)=>call('/rest/v1/rpc/'+name,{body});
 const privateCall=(name,body)=>{if(!rpcNames.has(name))throw Error('IDENTITY_RPC_DENIED');return rpc('grillad_'+name,body)};
 const provider={
  authorizeIssue:typeof authorizeIssue==='function'?authorizeIssue:async()=>null,
  allowAttempt,passwordAllowed,
  getUser:async id=>{if(!uuid.test(id))throw Error('IDENTITY_USER');const u=await call('/auth/v1/admin/users/'+id,{method:'GET'});return u?.user??u},
  change:async(id,password,app_metadata)=>{if(!uuid.test(id))throw Error('IDENTITY_USER');await call('/auth/v1/admin/users/'+id,{method:'PUT',body:{password,app_metadata}})},
  verifyAndClose:async(email,password)=>{
   const x=await call('/auth/v1/token?grant_type=password',{body:{email,password},token:key,apiKey:key});
   if(typeof x?.access_token!=='string'||!x.user)throw Error('IDENTITY_PROOF');
   const r=await fetcher(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+x.access_token},redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw Error('IDENTITY_PROOF_SESSION');
   return x.user;
  },
  context:(p_user,p_request)=>rpc('grillad_first_use_context',{p_user,p_request}),
  finish:(p_user,p_request,p_attempt)=>rpc('grillad_first_use_finish',{p_user,p_request,p_attempt})
 };
 const core=createGrilladActivationCandidate({privateCall,provider,key:hmac,crypto});
 // A central issuer must pass a verified administrator identity and session to issue().
 // The durable SQL function independently rechecks the native admin role.

 return {...core,ready:async()=>{try{return (await rpc('grillad_activation_v2_ready',{}))===true}catch{return false}}};
}
// The rate service uses independent, durable keys. Installation is NOT trusted as an IP address.
export async function activationRateKey(crypto,scope,value){
 return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('grillad:v2:'+scope+':'+value)));
}

// Check only a SHA-1 prefix against the Pwned Passwords range API; never send the password or full hash.
// Unavailable or malformed responses fail closed before ticket reservation.
export async function passwordNotCompromised(password,{fetcher=fetch,crypto=globalThis.crypto}={}){
 try{
  const hash=hex(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(password))).toUpperCase();
  const r=await fetcher('https://api.pwnedpasswords.com/range/'+hash.slice(0,5),{headers:{'Add-Padding':'true'},redirect:'error',signal:AbortSignal.timeout(5000)});
  if(!r.ok)return false;
  const raw=await r.text();if(!raw||raw.length>200000)return false;
  const rows=raw.trim().split(/\r?\n/);
  if(!rows.length||rows.some(s=>! /^[A-F0-9]{35}:\d+$/.test(s)))return false;
  return !rows.some(s=>s.slice(0,35)===hash.slice(5)&&Number(s.slice(36))>0);
 }catch{return false}
}
export function makeActivationAttemptGuard({url,service,fetcher=fetch,crypto=globalThis.crypto}){
 return async(context,login)=>{
  if(!uuid.test(context?.installation??'')||typeof context?.trustedNetworkKey!=='string'||context.trustedNetworkKey.length<1||context.trustedNetworkKey.length>128)return false;
  for(const [scope,value] of [['account',login],['installation',context.installation],['network',context.trustedNetworkKey]]){
   const p_hash=await activationRateKey(crypto,scope,value);
   const r=await fetcher(url+'/rest/v1/rpc/grillad_auth_begin',{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify({p_hash,p_recovery:false}),redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!r.ok||await r.json()!==true)return false;
  }
  return true;
 };
}
