// Candidate Edge entrypoint. Not deployed; validate local adapter first.
import {createLoyableAuth} from "./adapter.mjs";
import {createLoyableV2Bridge} from "./identity-v2/loyable-v2-bridge.mjs";
import {validPersonalPasswordV2} from "./identity-v2/identity-v2.mjs";
const env=(n:string)=>Deno.env.get(n)??"";
// CAP36: optional explicit model selection; preserve legacy default and fail closed for unknown values.
const model=env("LOYABLE_GEMINI_MODEL")||"gemini-2.5-flash-lite";
const approvedModel=["gemini-2.5-flash-lite","gemini-3.5-flash-lite"].includes(model);
// Provider-only status diagnostics: never log URL parameters, headers, prompts or response content.
const diagnosticFetch:typeof fetch=async(input,init)=>{
 const target=typeof input==="string"?input:input instanceof URL?input.href:input.url;
 const isGemini=target.startsWith("https://generativelanguage.googleapis.com/v1beta/models/");
 if(!isGemini)return fetch(input,init);
 try{const response=await fetch(input,init);console.info("LOYABLE_CAP36_PROVIDER",model,"HTTP",response.status);return response}
 catch(error){console.info("LOYABLE_CAP36_PROVIDER",model,"TRANSPORT_FAILURE");throw error}
};
// Both central issuer and native gateway must share the same server-only HMAC key.
let identityV2:ReturnType<typeof createLoyableV2Bridge>|null=null;
if(env("LOYABLE_IDENTITY_V2_ENABLED")==="true"){
 const raw=env("LOYABLE_IDENTITY_V2_HMAC_KEY");
 if(!/^[a-f0-9]{64}$/.test(raw))throw Error("LOYABLE_V2_CONFIGURATION");
 const url=env("SUPABASE_URL"),anon=env("SUPABASE_ANON_KEY"),service=env("SUPABASE_SERVICE_ROLE_KEY");
 const key=Uint8Array.from(raw.match(/.{2}/g)!,x=>parseInt(x,16));
 const rpc=async(name:string,body:Record<string,unknown>)=>{
  const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:service,authorization:"Bearer "+service,"content-type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error("LOYABLE_V2_RPC");
  return r.json();
 };
 const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
 identityV2=createLoyableV2Bridge({rpc,url,anon,service,key,
  // Candidate policy: common length/encoding contract plus the actual Auth provider's own enforcement.
  // Production still requires verification of the hosted password security configuration.
  passwordAllowed:async(value:string)=>validPersonalPasswordV2(value),
  allowAttempt:async(context:string,identifier:string)=>{
   if(!/^[a-f0-9-]{36}$/i.test(context)||typeof identifier!=="string"||identifier.length>80)return false;
   return await rpc("ly_auth_rate_limit",{p_bucket:await hash("ly-v2:"+identifier)})===true;
  }
 });
}
Deno.serve(createLoyableAuth({identityV2,url:env("SUPABASE_URL"),anonKey:env("SUPABASE_ANON_KEY"),serviceKey:env("SUPABASE_SERVICE_ROLE_KEY"),mediaOrigin:env("LOYABLE_MEDIAMTX_PUBLIC_URL"),mediaAuthSecret:env("LOYABLE_MEDIAMTX_AUTH_SECRET"),recordingBucket:env("LOYABLE_RECORDING_BUCKET"),turnUrls:env("LOYABLE_TURN_URLS"),turnSecret:env("LOYABLE_TURN_SHARED_SECRET"),supportCallbackSecret:env("LOYABLE_NAXA_SUPPORT_CALLBACK_SECRET"),servicesCallbackSecret:env("LOYABLE_NAXA_SERVICES_CALLBACK_SECRET"),geminiApiKey:env("LOYABLE_GEMINI_API_KEY"),geminiEnabled:approvedModel&&env("LOYABLE_GEMINI_ENABLED")==="true",geminiModel:model,fetcher:diagnosticFetch,marketAiSecret:env("LOYABLE_MARKET_AI_GATEWAY_SECRET")}));
