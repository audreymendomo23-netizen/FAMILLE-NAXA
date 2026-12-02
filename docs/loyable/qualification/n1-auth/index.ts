// Candidate Edge entrypoint. Not deployed; validate local adapter first.
import {createLoyableAuth} from "./adapter.mjs";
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
Deno.serve(createLoyableAuth({url:env("SUPABASE_URL"),anonKey:env("SUPABASE_ANON_KEY"),serviceKey:env("SUPABASE_SERVICE_ROLE_KEY"),mediaOrigin:env("LOYABLE_MEDIAMTX_PUBLIC_URL"),mediaAuthSecret:env("LOYABLE_MEDIAMTX_AUTH_SECRET"),recordingBucket:env("LOYABLE_RECORDING_BUCKET"),turnUrls:env("LOYABLE_TURN_URLS"),turnSecret:env("LOYABLE_TURN_SHARED_SECRET"),supportCallbackSecret:env("LOYABLE_NAXA_SUPPORT_CALLBACK_SECRET"),servicesCallbackSecret:env("LOYABLE_NAXA_SERVICES_CALLBACK_SECRET"),geminiApiKey:env("LOYABLE_GEMINI_API_KEY"),geminiEnabled:approvedModel&&env("LOYABLE_GEMINI_ENABLED")==="true",geminiModel:model,fetcher:diagnosticFetch,marketAiSecret:env("LOYABLE_MARKET_AI_GATEWAY_SECRET")}));
