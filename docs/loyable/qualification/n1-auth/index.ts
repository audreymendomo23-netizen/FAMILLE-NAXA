// Candidate Edge entrypoint. Not deployed; validate local adapter first.
import {createLoyableAuth} from "./adapter.mjs";
const env=(n:string)=>Deno.env.get(n)??"";
Deno.serve(createLoyableAuth({url:env("SUPABASE_URL"),anonKey:env("SUPABASE_ANON_KEY"),serviceKey:env("SUPABASE_SERVICE_ROLE_KEY"),mediaOrigin:env("LOYABLE_MEDIAMTX_PUBLIC_URL"),mediaAuthSecret:env("LOYABLE_MEDIAMTX_AUTH_SECRET"),recordingBucket:env("LOYABLE_RECORDING_BUCKET"),turnUrls:env("LOYABLE_TURN_URLS"),turnSecret:env("LOYABLE_TURN_SHARED_SECRET"),supportCallbackSecret:env("LOYABLE_NAXA_SUPPORT_CALLBACK_SECRET"),servicesCallbackSecret:env("LOYABLE_NAXA_SERVICES_CALLBACK_SECRET"),geminiApiKey:env("LOYABLE_GEMINI_API_KEY"),geminiEnabled:env("LOYABLE_GEMINI_ENABLED")==="true"}));
