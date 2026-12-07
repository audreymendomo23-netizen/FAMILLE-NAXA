// Narrow adapter for the existing famille-account-lifecycle login contract.
// Replay qualification only. No endpoint is embedded; never put a service key here.
// Server must verify actual session binding, device state and resource-level grants.
const codes=Object.freeze({campus237:'campus237','naxa-hotel':'naxa_hotel'});
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const bounded=(x,min,max)=>typeof x==='string'&&x.length>=min&&x.length<=max&&!/\s/.test(x);
export function lifecycleAppCode(appId){if(!Object.hasOwn(codes,appId))throw Error('DUO_APP_UNSUPPORTED');return codes[appId];}
export function loginBody(appId,{phone,password,installationId,platform='web'}={}){
 const app_code=lifecycleAppCode(appId);
 const normalized=typeof phone==='string'?phone.replace(/[\s().-]/g,''):'';
 if(!/^\+[1-9]\d{7,14}$/.test(normalized)||typeof password!=='string'||password.length<1||password.length>256||!bounded(installationId,16,128)||!['web','android'].includes(platform))throw Error('INVALID_LOGIN_INPUT');
 return {action:'login',app_code,phone:normalized,password,installation_id:installationId,platform};
}
export function parseLifecycleLogin(appId,payload,now=Date.now()){
 const appCode=lifecycleAppCode(appId);
 const {session,user,grant,device}=payload??{};
 if(!uuid(user?.id)||!uuid(session?.user?.id)||session.user.id.toLowerCase()!==user.id.toLowerCase()||!uuid(grant?.id)||grant.status!=='active'||!uuid(device?.device_id)||!bounded(session?.access_token,20,16384)||!bounded(session?.refresh_token,1,8192)||!Number.isFinite(now)||!Number.isSafeInteger(session?.expires_at)||session.expires_at*1000<=now||typeof user.must_change_password!=='boolean')throw Error('INVALID_LIFECYCLE_RESPONSE');
 if(grant.organization_id!==null&&!uuid(grant.organization_id))throw Error('INVALID_ORGANIZATION');
 if(grant.location_id!==null&&!uuid(grant.location_id))throw Error('INVALID_LOCATION');
 if(grant.location_id!==null&&grant.organization_id===null)throw Error('INVALID_SCOPE');
 if(device.revoked_oldest_device_id!==null&&(!uuid(device.revoked_oldest_device_id)||device.revoked_oldest_device_id.toLowerCase()===device.device_id.toLowerCase()))throw Error('INVALID_DEVICE_STATE');
 // A login response is not proof of current workspace authorization.
 return Object.freeze({appId,appCode,userId:user.id,grantId:grant.id,organizationId:grant.organization_id,locationId:grant.location_id,deviceId:device.device_id,expiresAt:session.expires_at*1000,accessToken:session.access_token,refreshToken:session.refresh_token,mustChangePassword:user.must_change_password,workspaceAuthorized:false});
}
export function createReplayLifecycleClient({appId,endpoint,publishableKey,fetcher,enabled=false}={}){
 lifecycleAppCode(appId);
 if(enabled!==true||typeof fetcher!=='function')throw Error('REPLAY_DISABLED');
 const url=new URL(endpoint);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/functions/v1/famille-account-lifecycle')throw Error('INVALID_LIFECYCLE_ENDPOINT');
 // Legacy JWT service keys are intentionally not accepted by this adapter.
 if(typeof publishableKey!=='string'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey))throw Error('PUBLISHABLE_KEY_REQUIRED');
 let current=null;let generation=0;
 return Object.freeze({
  async login(credentials){const ticket=++generation;current=null;const body=loginBody(appId,credentials);
   const response=await fetcher(url.href,{method:'POST',headers:{'content-type':'application/json',apikey:publishableKey},body:JSON.stringify(body),cache:'no-store',redirect:'error',credentials:'omit'});
   if(ticket!==generation)throw Error('STALE_LOGIN');
   if(!response.ok)throw Error('LOGIN_REJECTED');
   const next=parseLifecycleLogin(appId,await response.json());
   if(ticket!==generation)throw Error('STALE_LOGIN');
   current=next;
   // Only a non-secret summary leaves the adapter; no authorization implied.
   return {appId:next.appId,mustChangePassword:next.mustChangePassword,workspaceAuthorized:false};
  },
  clear(){generation++;current=null;},
  hasSession(now=Date.now()){return !!current&&current.expiresAt>now;}
 });
}
