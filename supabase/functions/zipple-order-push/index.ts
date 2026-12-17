import {sendZippleOrder,zippleProject} from "./fcm-contract.mjs";
const reply = (status: number, value: unknown = {}) =>
  new Response(JSON.stringify(value), {status, headers: {"content-type": "application/json", "cache-control": "no-store"}});
const bytes = (s: string) => new TextEncoder().encode(s);
const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes(s)));
async function matches(given: string, expected: string) {
  if (!given || !expected) return false;
  const a = await digest(given), b = await digest(expected);
  let diff = 0; for (let i = 0; i < a.length; ++i) diff |= a[i] ^ b[i];
  return diff === 0;
}
const b64url = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const form = (fields: Record<string,string>) => new URLSearchParams(fields);
const deadline = () => AbortSignal.timeout(8000);
async function smallBody(req: Request): Promise<string | null> {
  const reader = req.body?.getReader();
  if (!reader) return "";
  const textDecoder = new TextDecoder();
  let size = 0, out = "";
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) return out + textDecoder.decode();
      size += value.byteLength;
      if (size > 8192) { await reader.cancel(); return null; }
      out += textDecoder.decode(value,{stream:true});
    }
  } finally { reader.releaseLock(); }
}

async function accessToken(env: (name:string)=>string|undefined, network:typeof fetch): Promise<string> {
  const service = JSON.parse(env("ZIPPLE_FCM_SERVICE_ACCOUNT_JSON") || "{}");
  if (service.type !== "service_account" || service.project_id !== zippleProject ||
      typeof service.client_email !== "string" || !service.client_email.endsWith("@" + zippleProject + ".iam.gserviceaccount.com") ||
      typeof service.private_key !== "string") throw new Error("FCM_NOT_CONFIGURED");
  const pem = service.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), c => c.charCodeAt(0)),
    {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"}, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const aud = "https://oauth2.googleapis.com/token";
  const unsigned = b64url(bytes(JSON.stringify({alg:"RS256",typ:"JWT"}))) + "." +
    b64url(bytes(JSON.stringify({iss:service.client_email,scope:"https://www.googleapis.com/auth/firebase.messaging",aud,iat:now,exp:now+300})));
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,bytes(unsigned)));
  const r = await network(aud,{method:"POST",body:form({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+b64url(sig)}),signal:deadline(),redirect:"error"});
  if (!r.ok) throw new Error("FCM_AUTH_FAILED");
  const body = await r.json();
  if (typeof body.access_token !== "string" || !body.access_token) throw new Error("FCM_AUTH_FAILED");
  return body.access_token;
}

async function rpc(method: string, payload: unknown, env:(name:string)=>string|undefined, network:typeof fetch) {
  const endpoint = env("SUPABASE_URL");
  const role = env("SUPABASE_SERVICE_ROLE_KEY");
  if (endpoint?.replace(/\/$/, "") !== "https://idupfjbkwjcavyisxteo.supabase.co" || !role) throw new Error("DB_NOT_CONFIGURED");
  const r = await network(new URL("/rest/v1/rpc/"+method,endpoint), {
    method:"POST",headers:{apikey:role,authorization:"Bearer "+role,"content-type":"application/json"},
    body:JSON.stringify(payload),signal:deadline(),redirect:"error"
  });
  if (!r.ok) throw new Error("DB_RPC_FAILED");
  return r.json();
}

export function makeZippleOrderPush({env,network=fetch,oauth=accessToken}:{env:(name:string)=>string|undefined;network?:typeof fetch;oauth?:typeof accessToken}) {
 const db=(name:string,payload:unknown)=>rpc(name,payload,env,network);
 return async (req:Request)=>{
 if(req.method!=="POST")return reply(405);
 if(env("ZIPPLE_ORDER_PUSH_ENABLED")!=="true")return reply(503,{error:"PUSH_DISABLED"});
 try{
  const action=new URL(req.url).searchParams.get("action");
  if(action==="register"){
   const access=req.headers.get("x-zipple-session")??"";
   if(!/^[0-9a-f]{64}$/i.test(access))return reply(401);
   const body=await smallBody(req);if(body===null)return reply(413);
   let token;try{token=JSON.parse(body)?.token;}catch{return reply(400);}
   if(typeof token!=="string"||!/^[A-Za-z0-9_:-]{20,4096}$/.test(token))return reply(400);
   const hash=[...await digest(access)].map(x=>x.toString(16).padStart(2,"0")).join("");
   const allowed=await db("zp_order_push_register",{p_access_hash:hash,p_token:token});
   return allowed===true?reply(200,{registered:true}):reply(403);
  }
  if(action!=="dispatch")return reply(404);
  if(!await matches(req.headers.get("x-zipple-push-cron")??"",env("ZIPPLE_PUSH_CRON_SECRET")??""))return reply(401);
  if(env("ZIPPLE_ORDER_PUSH_DISPATCH_ENABLED")!=="true")return reply(503,{error:"DISPATCH_DISABLED"});
  // No raw FCM token or IDs in this endpoint's outputs or logs.
  const bearer=await oauth(env,network);
  const claimed=await db("zp_order_push_claim",{});
  if(!Array.isArray(claimed)||claimed.length>1)throw new Error("INVALID_CLAIM");
  if(claimed.length===0)return reply(200,{claimed:0});
  const row=claimed[0];
  let result="unknown";
  try{
   const response=await sendZippleOrder({target:{token:row.device_token,eventId:row.event_id},
    serviceProject:zippleProject,accessToken:bearer,validateOnly:false,dispatchEnabled:true,fetchImpl:network});
   result=response.accepted?"accepted":response.status===408||response.status===429||response.status>=500?"unknown":"refused";
  }catch{ /* ambiguous transport outcome is not retried automatically */ }
  if(await db("zp_order_push_finish",{p_event:row.event_id,p_result:result})!==true)throw new Error("UNFINALIZED_CLAIM");
  return reply(200,{claimed:1,result});
 }catch{return reply(503,{error:"PUSH_UNAVAILABLE"});}
 };
}
if(import.meta.main) Deno.serve(makeZippleOrderPush({env:(name)=>Deno.env.get(name)}));
