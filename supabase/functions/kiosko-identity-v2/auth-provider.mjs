// Server-only candidate adapted from GRILLAD native rotation. Never return admin credentials.
import {validPersonalPasswordV2} from './identity-v2.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v);
const same=(c,r)=>c?.app==='kiosko'&&c.operation===r.operation&&c.userId===r.userId&&c.organizationId===r.organizationId&&c.identifier===r.identifier&&uuid(c.appId)&&uuid(c.requestId)&&c.email==='kiosko-'+c.requestId.replaceAll('-','')+'@accounts.kiosko.invalid';
export function createKioskoAuthProvider({origin,anon,service,rotationContext,loginContext,fetcher=fetch}){
 const b=new URL(origin);
 if(b.protocol!=='https:'||b.username||b.password||b.pathname!=='/'||b.search||b.hash||typeof anon!=='string'||typeof service!=='string'||!anon||!service||anon===service||typeof rotationContext!=='function'||typeof loginContext!=='function')throw Error('AUTH_CONFIG');
 async function call(path,{method='GET',key=service,bearer=key,body}={}){
  const r=await fetcher(new URL(path,b).href,{method,headers:{apikey:key,Authorization:'Bearer '+bearer,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('AUTH_DENIED');return r.status===204?null:r.json();
 }
 const path=id=>{if(!uuid(id))throw Error('AUTH_ID');return '/auth/v1/admin/users/'+id};
 const matches=(u,c)=>u?.id===c.userId&&u.email===c.email&&u.is_anonymous!==true&&!!u.email_confirmed_at&&u.app_metadata?.kiosko_internal===true&&u.app_metadata.active_app_id===c.appId;
 const proofMatches=(u,c)=>matches(u,c)&&u.app_metadata.must_change_password===false&&u.app_metadata.control_client_request===c.requestId&&u.app_metadata.kiosko_first_use_attempt===c.operation&&u.app_metadata.kiosko_identifier===c.identifier;
 const signIn=(email,password)=>call('/auth/v1/token?grant_type=password',{method:'POST',key:anon,body:{email,password}});
 const logout=access=>call('/auth/v1/logout?scope=local',{method:'POST',key:anon,bearer:access});
 return Object.freeze({
  async rotateAndVerify(r,password){
   if(!validPersonalPasswordV2(password))throw Error('PASSWORD_REJECTED');
   const c=await rotationContext(r);if(!same(c,r))throw Error('ROTATION_CONTEXT');
   const u=await call(path(c.userId));if(!matches(u,c)||u.app_metadata.control_client_request!==c.requestId||u.app_metadata.must_change_password!==true)throw Error('AUTH_IDENTITY');
   const changed=await call(path(c.userId),{method:'PUT',body:{password,app_metadata:{...u.app_metadata,must_change_password:false,kiosko_first_use_attempt:c.operation,kiosko_identifier:c.identifier}}});
   if(!proofMatches(changed,c))throw Error('AUTH_ROTATION');
   const signed=await signIn(c.email,password);
   if(!token(signed?.access_token))throw Error('AUTH_PROOF');
   try{if(!proofMatches(signed.user,c))throw Error('AUTH_PROOF')}finally{await logout(signed.access_token)}
   return {verified:true,app:'kiosko',operation:c.operation,userId:c.userId,organizationId:c.organizationId,identifier:c.identifier};
  },
  async login(identifier,password){
   const c=await loginContext(identifier);
   if(!c||c.app!=='kiosko'||c.identifier!==identifier||!uuid(c.userId)||!uuid(c.appId)||!uuid(c.organizationId)||!/^kiosko-[0-9a-f]{32}@accounts\.kiosko\.invalid$/.test(c.email)||!validPersonalPasswordV2(password))throw Error('AUTH_DENIED');
   const s=await signIn(c.email,password);if(!token(s?.access_token))throw Error('AUTH_DENIED');
   try{
    if(!matches(s.user,c)||s.user.app_metadata.must_change_password!==false||s.user.app_metadata.kiosko_identifier!==identifier)throw Error('AUTH_DENIED');
    const v=await call('/rest/v1/rpc/kiosko_gateway',{method:'POST',key:anon,bearer:s.access_token,body:{p_operation:'workspace_context',p_args:{},p_actor:null}});
    if(v?.app_code!=='kiosko'||v.actor!==c.userId||v.app_id!==c.appId||!Array.isArray(v.sites)||!Array.isArray(v.billing_orgs))throw Error('AUTH_DENIED');
    return {access_token:s.access_token,actor:c.userId};
   }catch(e){await logout(s.access_token).catch(()=>{});throw e}
  }
 });
}
