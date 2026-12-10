// Explicit endpoint and token provider. No persistence or privileged key.
import {operations,nullableFields} from './gateway-operations.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validateArgs(operation,args){
 const fields=operation==='workspace_context'?{}:Object.hasOwn(operations,operation)?operations[operation]:null;
 if(!fields||!args||Object.getPrototypeOf(args)!==Object.prototype||Object.keys(args).length!==Object.keys(fields).length)throw Error('INVALID_OPERATION');
 for(const [k,t] of Object.entries(fields)){
  if(!Object.hasOwn(args,k))throw Error('INVALID_ARGS');const v=args[k];
  if(v===null&&nullableFields.includes(operation+':'+k))continue;
  if(t==='uuid'?!uuid.test(typeof v==='string'?v:''):t==='bigint'||t==='integer'?!Number.isSafeInteger(v):t==='boolean'?typeof v!=='boolean':typeof v!=='string'||(operation==='support_send_message'&&k==='p_attachment'?new TextEncoder().encode(v).length>4096:v.length>2000))throw Error('INVALID_ARGS');
 }
 return args;
}
function publishable(key){if(typeof key!=='string')return false;if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return true;try{const payload=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return payload.role==='anon'&&key.split('.').length===3}catch{return false}}
export function createRpcTransport({origin,publishableKey,getAccessToken,fetcher=fetch,allowLoopback=false}){
 const u=new URL(origin),local=allowLoopback&&u.protocol==='http:'&&u.hostname==='127.0.0.1';
 if((u.protocol!=='https:'&&!local)||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!publishable(publishableKey)||typeof getAccessToken!=='function')throw Error('INVALID_GATEWAY_CONFIG');
 let actor=null;
 const endpoint=new URL('/rest/v1/rpc/kiosko_gateway',u).href;
 return async(operation,args)=>{
  validateArgs(operation,args);if(operation!=='workspace_context'&&!actor)throw Error('AUTH_REQUIRED');const token=await getAccessToken();if(typeof token!=='string'||token.length<20||/\s/.test(token))throw Error('AUTH_REQUIRED');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{const r=await fetcher(endpoint,{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal:controller.signal,headers:{apikey:publishableKey,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({p_operation:operation,p_args:args,p_actor:actor})});
   if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(typeof e?.code==='string'&&/^[0-9A-Z]{5}$/.test(e.code)?e.code:'GATEWAY_ERROR')}
   const value=await r.json();if(!value||typeof value!=='object'||Array.isArray(value))throw Error('INVALID_RECEIPT');if(operation==='workspace_context'){if(!uuid.test(value.actor)||value.app_code!=='kiosko')throw Error('INVALID_CONTEXT');if(actor&&actor!==value.actor)throw Error('SESSION_CHANGED');actor=value.actor}return value;
  }finally{clearTimeout(timer)}
 };
}
export async function readWorkspaceContext(invoke){
 const r=await invoke('workspace_context',{});
 if(r?.app_code!=='kiosko'||!uuid.test(r.app_id)||!uuid.test(r.actor)||!Array.isArray(r.sites)||r.sites.some(s=>!uuid.test(s.org_id)||!uuid.test(s.site_id)||typeof s.name!=='string'||typeof s.read!=='boolean'||typeof s.write!=='boolean'||!s.read&&!s.write)||new Set(r.sites.map(s=>s.org_id+':'+s.site_id)).size!==r.sites.length)throw Error('INVALID_CONTEXT');
 if(r.billing_orgs!==undefined&&(!Array.isArray(r.billing_orgs)||r.billing_orgs.some(x=>!uuid.test(x.org_id)||typeof x.name!=='string')||new Set(r.billing_orgs.map(x=>x.org_id)).size!==r.billing_orgs.length))throw Error('INVALID_CONTEXT');
 return r;
}
