// Only the documented anonymous action; never forge a browser origin, use service_role or query private tables.
import {landSearchCriteria,projectTerrain} from '../../web/kultiva/land-search.mjs';
const endpoint='https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth';
const publicKey=v=>typeof v==='string'&&/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(v);
const reply=(status,p)=>new Response(JSON.stringify(p),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function boundedJson(response,max){
 const reader=response.body?.getReader();if(!reader)throw Error('BODY');
 const decoder=new TextDecoder('utf-8',{fatal:true});let total=0,raw='';
 try{for(;;){const r=await reader.read();if(r.done)break;total+=r.value.byteLength;if(total>max)throw Error('BOUND');raw+=decoder.decode(r.value,{stream:true});}raw+=decoder.decode();return JSON.parse(raw)}finally{await reader.cancel().catch(()=>{});}
}
export async function handleLandSearch(request,env={},fetcher=fetch){
 const url=new URL(request.url),origin=request.headers.get('origin');
 if(request.method!=='POST'||url.pathname!=='/land-search'||origin!==null&&origin!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return reply(403,{error:'DENIED'});
 if(env.AGRICOLTE_LOYABLE_READ_ENABLED!=='true'||!publicKey(env.LOYABLE_PUBLIC_KEY)||!env.AGRICOLTE_LAND_RATE_LIMIT?.limit)return reply(503,{error:'NOT_CONFIGURED'});
 const ip=request.headers.get('CF-Connecting-IP');if(!ip||ip.length>80)return reply(403,{error:'DENIED'});
 let criteria;try{criteria=landSearchCriteria(await boundedJson(request,2048));if(!criteria)throw Error('criteria')}catch{return reply(400,{error:'INVALID_CRITERIA'})}
 try{
  if(!(await env.AGRICOLTE_LAND_RATE_LIMIT.limit({key:ip})).success)return reply(429,{error:'RATE_LIMIT'});
  const r=await fetcher(endpoint,{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json',apikey:env.LOYABLE_PUBLIC_KEY},body:JSON.stringify({app_code:'loyable',action:'n5_marketplace_public',device:{installation_id:crypto.randomUUID(),platform:'web',label:'AGRICOLTE public source'},input:criteria})});
  if(!r.ok)throw Error('UPSTREAM');const d=await boundedJson(r,524288);if(d.ok!==true)throw Error('UPSTREAM');
  const page=projectTerrain(d.data,criteria.offset);
  return reply(200,{...page,source:'loyable',status:'public_search',agriculturalSuitabilityVerified:false});
 }catch{return reply(503,{error:'LAND_SOURCE_UNAVAILABLE'});}
}
