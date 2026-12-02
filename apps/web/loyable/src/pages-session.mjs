// Server-only Pages configuration boundary. Never log a binding, JWT or response body.
import {handleBrowserSession} from "./session-bridge.mjs";
export const relayRevision="cf-relay-v4";
// Workers before the fetch_redirect_error flag reject redirect:error before any subrequest.
// Manual mode NEVER follows a redirect; reject the returned 3xx before reading any body.
export async function pagesNoRedirectFetch(url,init,transport=(u,o)=>globalThis.fetch(u,o)){
 const response=await transport(String(url),{...init,redirect:"manual"});
 if(response.type==="opaqueredirect"||(response.status>=300&&response.status<400))throw new TypeError("Unexpected upstream redirect");
 return response;
}
const project="idupfjbkwjcavyisxteo";
const expected="https://"+project+".supabase.co/functions/v1/loyable-auth";
export function pagesEndpoint(value){const endpoint=typeof value==="string"?value.trim():"";return endpoint===expected||endpoint===expected+"/"?expected:""}
export function pagesPublicKey(value){
 if(typeof value!=="string")return "";
 const key=value.trim();
 if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return key;
 try{
  const parts=key.split(".");
  if(parts.length!==3||parts.some(p=>!p||!/^[A-Za-z0-9_-]+$/.test(p)))return "";
  const claims=JSON.parse(atob(parts[1].replace(/-/g,"+").replace(/_/g,"/")));
  return claims.role==="anon"&&claims.ref===project?key:"";
 }catch{return ""}
}
export async function handlePagesSession(request,env={},{
 fetcher=(url,init)=>globalThis.fetch(String(url),init),
 challengeFetcher=(url,init)=>globalThis.fetch(String(url),init),
 diagnostic=(stage,status)=>console.warn(JSON.stringify({app:"loyable",component:"session-bridge",stage,...(typeof status==="number"?{status}:{})}))
}={}){
 const response=await handleBrowserSession(request,{
  endpoint:pagesEndpoint(env.LOYABLE_AUTH_URL),
  publicKey:pagesPublicKey(env.LOYABLE_PUBLIC_KEY),marketAiSecret:env.LOYABLE_MARKET_AI_GATEWAY_SECRET,
  marketChallengeRequired:true,marketChallengeSecret:env.LOYABLE_MARKET_AI_TURNSTILE_SECRET,
  fetcher:(url,init)=>pagesNoRedirectFetch(url,init,fetcher),challengeFetcher:(url,init)=>pagesNoRedirectFetch(url,init,challengeFetcher),diagnostic
 });
 // Non-sensitive artifact identity. Same-origin checks, no-store and cookies remain intact.
 response.headers.set("X-Loyable-Relay-Revision",relayRevision);
 return response;
}
