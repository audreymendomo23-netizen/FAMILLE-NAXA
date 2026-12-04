// HTTP boundary shared by isolated tests and Supabase Edge. No privileged fallback.
const routes=new Set(['login','logout','recovery','refresh','operation','change-password','family-provision','family-pending','onboarding-state','onboarding-step']);
const central=new Set(['family-provision','family-pending']);
export function createEdgeHandler({enabled=false,origin='',getService=/** @type {()=>Promise<(route:string,body:any,token:string)=>Promise<{status:number,body:any}>>} */(async()=>{throw Error('SERVICE_UNAVAILABLE')})}={}){
 return async request=>{
  const h={'Cache-Control':'no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  const reply=(status,body)=>new Response(status===204?null:JSON.stringify(body),{status,headers:h});
  const incoming=request.headers.get('origin');
  if(incoming){if(!origin||incoming!==origin)return reply(403,{error:'ORIGIN_DENIED'});h['Access-Control-Allow-Origin']=origin;h['Access-Control-Allow-Headers']='authorization, content-type, apikey';h['Access-Control-Allow-Methods']='POST, OPTIONS';}
  const path=new URL(request.url).pathname;
  const match=/^(?:\/functions\/v1)?\/bootik-gateway\/([a-z-]+)$/.exec(path);
  if(!match||!routes.has(match[1])&&match[1]!=='healthz')return reply(404,{error:'ROUTE'});
  const route=match[1];
  if(route==='healthz')return request.method==='GET'?reply(enabled?200:503,{status:enabled?'configured':'closed'}):reply(405,{error:'METHOD'});
  if(central.has(route)&&incoming)return reply(403,{error:'SERVER_ONLY'});
  if(request.method==='OPTIONS')return reply(204);
  if(request.method!=='POST')return reply(405,{error:'METHOD'});
  if(!enabled)return reply(503,{error:'BOOTIK_NOT_CONFIGURED'});
  let body;
  try{
   const reader=request.body?.getReader();if(!reader)return reply(400,{error:'REQUEST_REJECTED'});
   const decoder=new TextDecoder('utf-8',{fatal:true});let text='',size=0;
   for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384){await reader.cancel();return reply(413,{error:'TOO_LARGE'})}text+=decoder.decode(value,{stream:true})}
   text+=decoder.decode();body=JSON.parse(text);
   if(!body||Array.isArray(body)||body.app_id!=='BOOTIK')return reply(400,{error:'REQUEST_REJECTED'});
  }catch{return reply(400,{error:'REQUEST_REJECTED'})}
  const auth=request.headers.get('authorization')??'';
  const token=/^Bearer [^\s]+$/.test(auth)?auth.slice(7):'';
  if(central.has(route)&&!token)return reply(401,{error:'UNAUTHORIZED'});
  try{const handler=await getService();const out=await handler(route,body,token);return reply(out.status,out.body)}catch{return reply(503,{error:'SERVICE_UNAVAILABLE'})}
 };
}
