// Server-side candidate. The private store must be bound through an authorized
// backend transport, never directly exposed to browser or Android.
import {validPersonalPasswordV2} from './identity-v2.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createLoyableNativeRotation({store,url,anon,service,fetcher=fetch,passwordAllowed}){
 if(!store||!anon||!service||anon===service||typeof passwordAllowed!=='function')throw Error('LOYABLE_ROTATION_CONFIGURATION');
 const base=new URL(url);
 if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash||base.pathname!=='/')throw Error('LOYABLE_ROTATION_ORIGIN');
 async function request(path,{method='GET',key=service,token=key,body}={}){
  const r=await fetcher(new URL(path,base).href,{method,headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('LOYABLE_NATIVE_AUTH_FAILED');
  return r.status===204?null:r.json();
 }
 return {
  async rotateAndVerify(reserved,password){
   if(!uuid.test(reserved?.operation??'')||!uuid.test(reserved?.account_id??'')||!validPersonalPasswordV2(password)||await passwordAllowed(password)!==true)throw Error('LOYABLE_ROTATION_DENIED');
   const ctx=await store.rotationContext(reserved.operation,reserved.account_id);
   if(!ctx||ctx.operation!==reserved.operation||ctx.account_id!==reserved.account_id||ctx.identifier!==reserved.identifier||!uuid.test(ctx.auth_user_id??'')||typeof ctx.auth_alias!=='string'||!/^ly-[0-9a-f-]{36}@example\.invalid$/i.test(ctx.auth_alias))throw Error('LOYABLE_ROTATION_CONTEXT');
   const path='/auth/v1/admin/users/'+encodeURIComponent(ctx.auth_user_id);
   const before=await request(path);
   if(before?.id!==ctx.auth_user_id||before.email?.toLowerCase()!==ctx.auth_alias.toLowerCase())throw Error('LOYABLE_ROTATION_IDENTITY');
   // Preserve provider-managed and application authorization metadata.
   const changed=await request(path,{method:'PUT',body:{password,app_metadata:{...before.app_metadata,loyable_v2_operation:ctx.operation}}});
   if(changed?.id!==ctx.auth_user_id||changed.app_metadata?.loyable_v2_operation!==ctx.operation)throw Error('LOYABLE_ROTATION_MARKER');
   const proof=await request('/auth/v1/token?grant_type=password',{method:'POST',key:anon,body:{email:ctx.auth_alias,password}});
   if(proof?.user?.id!==ctx.auth_user_id||typeof proof.access_token!=='string'||!proof.access_token)throw Error('LOYABLE_ROTATION_PROOF');
   await request('/auth/v1/logout?scope=global',{method:'POST',key:anon,token:proof.access_token});
   // The SQL finish independently checks absence of Auth sessions and exact marker.
   return {verified:true,operation:ctx.operation};
  }
 };
}
