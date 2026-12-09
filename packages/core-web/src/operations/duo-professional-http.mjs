import {createWorkspaceHttp} from './duo-workspace-http.mjs';
import {createWorkspaceDirectory} from './duo-workspace-directory.mjs';
import {identityBusinessAuthorizer} from './duo-business-postgres.mjs';
// Host factory: cookie resolver and pools are deliberately not provisioned by this module.
export function createProfessionalHttp({appId,origin,authClient,issuer,pool,businessPool,readCredential,commandHandler,executeBusiness,clock=Date.now}={}){
 const directory=createWorkspaceDirectory({appId,authClient,issuer,pool,businessPool,readCredential,clock});
 const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json','cache-control':'no-store, private','x-content-type-options':'nosniff'}});
 return async req=>{
  const url=new URL(req.url);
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
