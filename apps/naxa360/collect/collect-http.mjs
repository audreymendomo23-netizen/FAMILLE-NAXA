// Trusted reference HTTP adapter. Authentication and role mapping are injected server-side.
import {ingestCollectReference} from './collect-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const json=(code,body)=>new Response(JSON.stringify(body),{status:code,headers:{'content-type':'application/json','cache-control':'no-store'}});
export function createCollectHandler({authenticate,roleFor,clock=()=>new Date(),ingest=ingestCollectReference}){
 if([authenticate,roleFor,clock,ingest].some(f=>typeof f!=='function'))throw Error('INVALID_SERVER_PORTS');
 return async request=>{
  try{
   const url=new URL(request.url),match=/^\/v1\/tenants\/([A-Za-z0-9][A-Za-z0-9_.:-]{0,127})\/collect\/events$/.exec(url.pathname);
   if(!match||url.search)return json(404,{status:'NOT_FOUND'});
   if(request.method!=='POST')return json(405,{status:'METHOD_NOT_ALLOWED'});
   const bearer=/^Bearer ([^\s,]+)$/.exec(request.headers.get('authorization')||'');
   if(!bearer||bearer[1].length>8192)return json(401,{status:'UNAUTHENTICATED'});
   const principal=await authenticate(bearer[1]);
   if(!principal||!['tenantId','actorId','deviceId'].every(k=>id(principal[k])))return json(401,{status:'UNAUTHENTICATED'});
   if(principal.tenantId!==match[1])return json(403,{status:'REJECTED',reason:'FORBIDDEN'});
   const role=await roleFor(principal);
   if(typeof role!=='string'||!/^n360_collect_[a-z0-9_]+$/.test(role))return json(403,{status:'REJECTED',reason:'FORBIDDEN'});
   if((request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json(415,{status:'UNSUPPORTED_MEDIA_TYPE'});
   const reader=request.body?.getReader();if(!reader)return json(400,{status:'INVALID_REQUEST'});
   let total=0;const chunks=[];
   while(true){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>65536){await reader.cancel();return json(413,{status:'PAYLOAD_TOO_LARGE'});}chunks.push(part.value);}
   let event;try{const bytes=new Uint8Array(total);let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.length;}event=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{return json(400,{status:'INVALID_REQUEST'});}
   if(!id(event?.eventId))return json(400,{status:'INVALID_REQUEST'});
   const now=clock();if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw Error('INVALID_CLOCK');
   // Never take role, identity or server time from request body.
   const p={tenantId:principal.tenantId,actorId:principal.actorId,deviceId:principal.deviceId};
   const result=await ingest({role,principal:p,event,asOf:now.toISOString()});
   if(result?.status==='ACKNOWLEDGED'&&id(result.eventId)&&result.eventId===event?.eventId&&typeof result.replayed==='boolean')return json(result.replayed?200:201,result);
   if(result?.status==='CONFLICT'&&id(result.eventId)&&result.eventId===event?.eventId)return json(409,result);
   if(result?.status==='REJECTED'&&id(result.eventId)&&result.eventId===event?.eventId)return json(result.reason==='FORBIDDEN'?403:422,result);
   throw Error('INVALID_INGEST_RESULT');
  }catch{return json(503,{status:'SERVICE_UNAVAILABLE'});}
 };
}
