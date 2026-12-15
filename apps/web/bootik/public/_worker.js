// BOOTIK same-origin proxy for Cloudflare Pages and Workers. No privileged credentials or arbitrary proxy targets.
const gateway="https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/bootik-gateway";
const transports=new Set(["fixed-rpc-v1","fixed-rpc-v2-candidate"]);
const routes=new Set(["login","logout","recovery","refresh","operation","change-password","onboarding-state","onboarding-step"]);
const headers={"Cache-Control":"no-store","Content-Type":"application/json","X-Content-Type-Options":"nosniff","X-Bootik-Proxy":"fixed-rpc-v1"};
const deny=(status,error)=>new Response(JSON.stringify({error}),{status,headers});
const outboundHeaders={"Accept":"application/json","Cache-Control":"no-cache, no-store","Pragma":"no-cache"};
const isRedirect=(status)=>status>=300&&status<400;
function classifyTransport(error){
 const message=typeof error?.message==="string"?error.message.toLowerCase():"";
 if(message.includes("illegal invocation"))return "INVOCATION";
 if(message.includes("cache"))return "CACHE_OPTION";
 if(message.includes("redirect"))return "REDIRECT";
 if(message.includes("dns")||message.includes("resolve"))return "DNS";
 if(message.includes("tls")||message.includes("certificate"))return "TLS";
 if(message.includes("abortsignal")||message.includes("timeout is not a function"))return "ABORT_API";
 if(error?.name==="TimeoutError"||error?.name==="AbortError")return "TIMEOUT";
 if(error?.name==="SyntaxError")return "JSON";
 return error?.name==="TypeError"?"FETCH_TYPE":"OTHER";
}
export function makeHandler(fetcher=(input,init)=>fetch(input,init)){
 return async (request,env)=>{
  const u=new URL(request.url);
  if(!u.pathname.startsWith("/bootik-api/"))return env.ASSETS.fetch(request);
  const route=u.pathname.slice("/bootik-api/".length);
  const origin=request.headers.get("Origin"),site=request.headers.get("Sec-Fetch-Site");
  if(u.protocol!=="https:"||(origin&&origin!==u.origin)||(site&&site!=="same-origin"&&site!=="none"))return deny(403,"ORIGIN_DENIED");
  if(u.search)return deny(400,"REQUEST_REJECTED");
  if(route==="healthz"){
   if(request.method!=="GET")return deny(405,"METHOD");
   try{const r=await fetcher(gateway+"/healthz",{method:"GET",headers:outboundHeaders,redirect:"manual",signal:AbortSignal.timeout(15000)});
    if(!r.ok){console.warn("BOOTIK_HEALTH_UPSTREAM_HTTP",r.status);return deny(503,"BOOTIK_NOT_READY")}
    const v=await r.json();
    if(v?.status!=="ready"||!transports.has(v?.transport)){console.warn("BOOTIK_HEALTH_UPSTREAM_CONTRACT");return deny(503,"BOOTIK_NOT_READY")}
    return new Response(JSON.stringify({status:"ready",transport:v.transport}),{headers});
   }catch(error){
    const category=classifyTransport(error);
    console.warn("BOOTIK_HEALTH_UPSTREAM_EXCEPTION",category);return deny(503,"BOOTIK_NOT_READY");
   }
  }
  if(!routes.has(route))return deny(404,"ROUTE");
  if(request.method!=="POST")return deny(405,"METHOD");
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type")??""))return deny(415,"CONTENT_TYPE");
  const token=request.headers.get("Authorization");
  if(token&&!/^Bearer [0-9a-f]{64}$/.test(token))return deny(401,"UNAUTHORIZED");
  try{
   const reader=request.body?.getReader();if(!reader)return deny(400,"REQUEST_REJECTED");
   const decoder=new TextDecoder("utf-8",{fatal:true});let body="",length=0;
   for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>16384){await reader.cancel();return deny(413,"TOO_LARGE")}body+=decoder.decode(value,{stream:true})}
   body+=decoder.decode();const data=JSON.parse(body);
   if(!data||Array.isArray(data)||data.app_id!=="BOOTIK")return deny(400,"REQUEST_REJECTED");
   const upstream=await fetcher(gateway+"/"+route,{method:"POST",headers:{...outboundHeaders,"Content-Type":"application/json",...(token?{Authorization:token}:{})},body,redirect:"manual",signal:AbortSignal.timeout(20000)});
   if(isRedirect(upstream.status))return deny(502,"UPSTREAM_RESPONSE");
   if(upstream.status===204)return new Response(null,{status:204,headers});
   if(!upstream.headers.get("content-type")?.includes("application/json"))return deny(502,"UPSTREAM_RESPONSE");
   return new Response(upstream.body,{status:upstream.status,headers});
  }catch{return deny(503,"REQUEST_UNAVAILABLE")}
 };
}
export default {fetch:makeHandler()};
