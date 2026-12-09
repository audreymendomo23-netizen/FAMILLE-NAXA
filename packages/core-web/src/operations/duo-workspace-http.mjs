import {commandEnvelope} from './duo-command-contract.mjs';
// Server-only gateway. resolveBrowserSession must verify HttpOnly cookie, Identity V2,
// origin/site/app and return a short-lived server-only access token. No token in response.
export function createWorkspaceHttp({appId,origin,resolveBrowserSession,loadReferences,commandHandler,clock=Date.now}={}){
 const base=new URL(origin);
 if(base.protocol!=='https:'||!['naxa-hotel','campus237'].includes(appId)||typeof resolveBrowserSession!=='function'||typeof loadReferences!=='function'||typeof commandHandler!=='function')throw Error('WORKSPACE_CONFIGURATION');
 const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json','cache-control':'no-store, private','x-content-type-options':'nosniff'}});
 const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
 const valid=s=>s?.appId===appId&&s.status==='active'&&s.deviceActive===true&&uuid(s.userId)&&uuid(s.deviceId)&&uuid(s.organizationId)&&Array.isArray(s.siteIds)&&s.siteIds.length>0&&s.siteIds.every(uuid)&&Array.isArray(s.permissions)&&Number.isSafeInteger(s.expiresAt)&&s.expiresAt>clock();
 return async req=>{
  const url=new URL(req.url);if(url.origin!==base.origin)return json({status:'denied'},403);
  if(!['/api/duo/workspace','/api/duo/command'].includes(url.pathname)||url.search)return json({status:'unavailable'},404);
  if(req.headers.get('sec-fetch-site')==='cross-site'||(req.headers.get('origin')&&req.headers.get('origin')!==base.origin))return json({status:'denied'},403);
  if(url.pathname.endsWith('/command')&&(req.method!=='POST'||req.headers.get('origin')!==base.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json'))return json({status:'denied'},403);
  if(url.pathname.endsWith('/workspace')&&req.method!=='GET')return json({status:'denied'},405);
  try{
   const resolved=await resolveBrowserSession(req,appId);const s=resolved?.session;
   if(!valid(s)||typeof resolved.token!=='string'||!resolved.token||/\s/.test(resolved.token))return json({status:'session_required'},401);
   if(url.pathname.endsWith('/command')){
    const reader=req.body?.getReader();if(!reader)return json({status:'invalid'},400);let size=0;const parts=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return json({status:'invalid'},413)}parts.push(value)}
    const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length}let command;try{command=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{return json({status:'invalid'},400)}
    // The selected site and permission at this gateway must also authorize the submitted reference.
    if(commandEnvelope({command,session:s,now:clock()}).status!=='eligible_for_transaction')return json({status:'denied'},403);
    const headers=new Headers({'authorization':'Bearer '+resolved.token,'content-type':'application/json'});
    const forwarded=new Request(req.url,{method:'POST',headers,body:JSON.stringify(command)});
    return await commandHandler(forwarded);
   }
   const refs=await loadReferences({session:s,token:resolved.token});if(!Array.isArray(refs)||refs.length>200||!valid(s))return json({status:'unavailable'},503);
   const counts=new Map();for(const c of refs)counts.set(c?.commandId,(counts.get(c?.commandId)??0)+1);const commands=[];
   for(const command of refs){if(commandEnvelope({command,session:s,now:clock()}).status!=='eligible_for_transaction'||counts.get(command.commandId)!==1)continue;commands.push(command)}
   const {appId:app,organizationId,userId,deviceId,status,deviceActive,siteIds,permissions,expiresAt}=s;
   return json({session:{appId:app,organizationId,userId,deviceId,status,deviceActive,siteIds,permissions,expiresAt},commands});
  }catch{return json({status:'unavailable'},503)}
 };
}
