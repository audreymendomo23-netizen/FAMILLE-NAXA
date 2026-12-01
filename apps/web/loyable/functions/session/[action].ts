// Cloudflare Pages server-side route; environment configuration required, never use service_role here.
import {handleBrowserSession} from "../../src/session-bridge.mjs";
export async function onRequest(context:{request:Request;env:Record<string,string>}){
 return handleBrowserSession(context.request,{endpoint:context.env.LOYABLE_AUTH_URL,publicKey:context.env.LOYABLE_PUBLIC_KEY,marketAiSecret:context.env.LOYABLE_MARKET_AI_GATEWAY_SECRET,marketChallengeRequired:true,marketChallengeSecret:context.env.LOYABLE_MARKET_AI_TURNSTILE_SECRET,diagnostic:(stage:string,status?:number)=>console.warn(JSON.stringify({app:"loyable",component:"session-bridge",stage,...(typeof status==="number"?{status}:{})}))});
}
