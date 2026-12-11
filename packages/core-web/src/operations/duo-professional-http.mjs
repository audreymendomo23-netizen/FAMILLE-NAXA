import {createDuoTaskPostgres} from './duo-task-postgres.mjs';
import {createDuoTaskActionsHttp} from './duo-task-actions-http.mjs';
import {createConflictCenterHttp} from './duo-workspace-conflicts.mjs';
import {projectP04Status} from './duo-p04-status.mjs';
import {createWorkspaceHttp} from './duo-workspace-http.mjs';
import {createWorkspaceDirectory} from './duo-workspace-directory.mjs';
import {identityBusinessAuthorizer} from './duo-business-postgres.mjs';
// Host factory: cookie resolver and pools are deliberately not provisioned by this module.
export function createProfessionalHttp({appId,origin,authClient,issuer,pool,businessPool,readCredential,commandHandler,executeBusiness,loadP04Status,loadConflictCenter,ackConflict,loadTaskDashboard,taskActions,taskPool,allowNativeTaskActions=false,clock=Date.now}={}){
 // Explicit opt-in; never fall back to a synthetic ledger when the configured database fails.
 if(taskPool){const service=createDuoTaskPostgres({pool:taskPool,clock});taskActions=service;loadTaskDashboard=service.dashboard}
 const credentialReader=async(req,app)=>{
  if(!['/api/duo/task-actions','/api/duo/native-task-session'].includes(new URL(req.url).pathname)||req.headers.get('x-duo-native')!=='1')return readCredential(req,app);
  if(!allowNativeTaskActions)return null;
  const token=/^Bearer ([A-Za-z0-9._-]{20,8192})$/.exec(req.headers.get('authorization')??'')?.[1],organizationId=req.headers.get('x-duo-organization'),siteId=req.headers.get('x-duo-site');
  if(!token)return null;return {token,organizationId,siteId};
 };
 const directory=createWorkspaceDirectory({appId,authClient,issuer,pool,businessPool,readCredential:credentialReader,enableP04Status:typeof loadP04Status==='function',enableConflictCenter:typeof loadConflictCenter==='function',enableConflictAck:typeof ackConflict==='function',enableTaskDashboard:typeof loadTaskDashboard==='function'||typeof taskActions?.list==='function'&&typeof taskActions?.execute==='function',clock});
 const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json','cache-control':'no-store, private','x-content-type-options':'nosniff'}});
 return async req=>{
  const url=new URL(req.url);
  if(url.pathname==='/api/duo/native-task-session'){
   if(!allowNativeTaskActions||req.headers.get('x-duo-native')!=='1'||url.origin!==new URL(origin).origin||url.protocol!=='https:'||url.search||req.method!=='GET'||req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site')return json({status:'denied'},403);
   try{const a=await directory.access(req),p=appId==='naxa-hotel'?'hotel.tasks.read':'campus.tasks.read';
    if(!a||!a.eligible.has(p)||a.session.expiresAt<=clock()||req.headers.get('x-duo-organization')!==a.scope.organizationId||req.headers.get('x-duo-site')!==a.scope.siteId)return json({status:'session_required'},401);
    const current=await directory.access(req);
    if(!current||!current.eligible.has(p)||current.session.expiresAt<=clock()||JSON.stringify(a.scope)!==JSON.stringify(current.scope)||a.session.userId!==current.session.userId||a.session.deviceId!==current.session.deviceId)return json({status:'session_required'},401);
    return json({appId,organizationId:current.scope.organizationId,siteId:current.scope.siteId,actorId:current.session.userId,deviceId:current.session.deviceId,permissions:[p],expiresAt:current.session.expiresAt});
   }catch{return json({status:'unavailable'},503)}
  }
  if(url.pathname==='/api/duo/task-actions')return createDuoTaskActionsHttp({appId,origin,directory,taskActions,clock})(req);
  if(url.pathname==='/api/duo/tasks'){
   if(url.origin!==new URL(origin).origin||url.protocol!=='https:'||url.search||req.method!=='GET'||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')&&req.headers.get('origin')!==url.origin)return json({status:'denied'},403);
   try{const action=appId==='naxa-hotel'?'hotel.tasks.read':'campus.tasks.read',a=await directory.access(req);if(!a||!a.eligible.has(action))return json({status:'session_required'},401);
    if(typeof loadTaskDashboard!=='function')return json({status:'unavailable'},503);
    const dashboard=await loadTaskDashboard(a);const current=await directory.access(req);
    if(!current||!current.eligible.has(action)||current.session.expiresAt<=clock()||current.session.userId!==a.session.userId||current.session.deviceId!==a.session.deviceId||JSON.stringify(current.scope)!==JSON.stringify(a.scope))return json({status:'session_required'},401);
    // Role changes during a read invalidate the result, even if another role still grants access.
    if(JSON.stringify([...current.eligible.get(action).roles].sort())!==JSON.stringify([...a.eligible.get(action).roles].sort()))return json({status:'session_required'},401);
    const metrics=dashboard?.metrics,keys=['total','open','assigned','inProgress','completed','overdue'];
    if(dashboard?.status!=='available'||!['appId','organizationId','siteId'].every(k=>dashboard.scope?.[k]===current.scope[k])||!metrics||!keys.every(k=>Number.isSafeInteger(metrics[k])&&metrics[k]>=0)||metrics.open+metrics.assigned+metrics.inProgress+metrics.completed!==metrics.total||metrics.overdue>metrics.total-metrics.completed)return json({status:'unavailable'},503);
    return json({siteId:current.scope.siteId,metrics:Object.fromEntries(keys.map(k=>[k,metrics[k]]))});
   }catch{return json({status:'unavailable'},503)}
  }
  if(url.pathname==='/api/duo/conflicts')return createConflictCenterHttp({appId,origin,directory,loadConflictCenter,ackConflict,clock})(req);
  if(url.pathname==='/api/duo/p04-status'){
   if(url.origin!==new URL(origin).origin||url.protocol!=='https:'||url.search||req.method!=='GET'||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')&&req.headers.get('origin')!==url.origin)return json({status:'denied'},403);
   try{const a=await directory.access(req);if(!a)return json({status:'session_required'},401);
    if(typeof loadP04Status!=='function')return json({status:'unavailable'},503);
    const rows=await loadP04Status({scope:a.scope,session:a.session});
    const current=await directory.access(req);if(!current||JSON.stringify(current.scope)!==JSON.stringify(a.scope)||current.session.userId!==a.session.userId||current.session.deviceId!==a.session.deviceId||current.session.expiresAt<=clock())return json({status:'session_required'},401);
    const projected=projectP04Status({session:current.session,siteId:current.scope.siteId,rows,now:clock()});if(!projected)return json({status:'unavailable'},503);
    return json({siteId:current.scope.siteId,rows:projected});
   }catch{return json({status:'unavailable'},503)}
  }
  if(url.pathname!=='/api/duo/business'){
   let access=null;
   return createWorkspaceHttp({appId,origin,clock,commandHandler,resolveBrowserSession:async()=>{access=await directory.access(req);return access},loadReferences:()=>directory.references(access)})(req);
  }
  if(url.origin!==new URL(origin).origin||url.protocol!=='https:'||url.search||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')&&req.headers.get('origin')!==url.origin)return json({status:'denied'},403);
  if(req.method!=='GET'&&(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json'))return json({status:'denied'},403);
  try{const a=await directory.access(req);if(!a)return json({status:'session_required'},401);
   if(req.method==='GET'){const rows=await directory.business(a);return json({references:rows.map(x=>({id:x.command.id,siteId:a.scope.siteId,action:x.action}))})}
   const reader=req.body?.getReader();if(!reader)return json({status:'invalid'},400);let size=0,parts=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>256){await reader.cancel();return json({status:'invalid'},413)}parts.push(value)}const bytes=new Uint8Array(size);let off=0;for(const p of parts){bytes.set(p,off);off+=p.length}let body;try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{return json({status:'invalid'},400)}
   if(!body||Object.keys(body).join(',')!=='id'||typeof body.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(body.id))return json({status:'invalid'},400);
   const rows=await directory.business(a,body.id);if(rows.length!==1)return json({status:'review_required'},422);
   const {operation,command}=rows[0],options={pool:businessPool,scope:a.scope,authorize:identityBusinessAuthorizer({claims:a.claims,clock}),clock};
   const result=await executeBusiness({operation,command,options});return result?.status==='committed'?json({status:'committed',id:body.id,actorId:a.session.userId,deviceId:a.session.deviceId}):json({status:'review_required'},422);
  }catch{return json({status:'unavailable'},503)}
 };
}
