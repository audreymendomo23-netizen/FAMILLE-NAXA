// Signed Form Studio HTTP route. Server injects role and current time; never accepts them from browser.
import {executeFormStudio} from './form-studio-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const json=(code,body)=>new Response(JSON.stringify(body),{status:code,headers:{'content-type':'application/json','cache-control':'no-store'}});
export function createFormStudioHandler({authenticate,roleFor,clock=()=>new Date(),execute=executeFormStudio}){
 if([authenticate,roleFor,clock,execute].some(x=>typeof x!=='function'))throw Error('INVALID_SERVER_PORTS');
 return async request=>{try{
  const u=new URL(request.url),m=/^\/v1\/tenants\/([^/]+)\/form-studio$/.exec(u.pathname);
  if(!m||u.search||!id(m[1]))return json(404,{status:'NOT_FOUND'});
  if(!['GET','POST'].includes(request.method))return json(405,{status:'METHOD_NOT_ALLOWED'});
  const bearer=/^Bearer ([^\s,]+)$/.exec(request.headers.get('authorization')??'');
  const principal=bearer&&bearer[1].length<=8192?await authenticate(bearer[1]):null;
  if(!principal||!id(principal.subject)||!id(principal.tenantId))return json(401,{status:'UNAUTHENTICATED'});
  if(principal.tenantId!==m[1])return json(403,{status:'FORBIDDEN'});
  const role=await roleFor(principal);if(typeof role!=='string'||!/^n360_form_[a-z0-9_]+$/.test(role))return json(403,{status:'FORBIDDEN'});
  let command={action:'list',data:{}};
  if(request.method==='POST'){
   if((request.headers.get('content-type')??'').split(';')[0].trim().toLowerCase()!=='application/json')return json(415,{status:'UNSUPPORTED_MEDIA_TYPE'});
   const reader=request.body?.getReader();if(!reader)return json(400,{status:'INVALID_INPUT'});
   let size=0;const chunks=[];while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>262144){await reader.cancel();return json(413,{status:'PAYLOAD_TOO_LARGE'})}chunks.push(part.value)}
   try{command=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))}catch{return json(400,{status:'INVALID_INPUT'})}
  }
  const result=await execute({role,tenantId:principal.tenantId,actorId:principal.subject,asOf:clock().toISOString(),command});
  return json(200,result);
 }catch(e){const status=e.message,code=['FORBIDDEN','SELF_APPROVAL'].includes(status)?403:status==='NOT_FOUND'?404:['STALE_REVISION','PUBLICATION_CONFLICT'].includes(status)?409:['INVALID_FORM','INVALID_INPUT'].includes(status)?422:503;return json(code,{status:code===503?'SERVICE_UNAVAILABLE':status})}};
}
