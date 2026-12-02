// Private media stream; no redirects, no cache, no credentials in URL or diagnostics.
import {pagesEndpoint,pagesPublicKey,pagesNoRedirectFetch} from "./pages-session.mjs";
const privateHeaders={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const reject=status=>new Response(null,{status,headers:privateHeaders});
export async function handlePagesRecording(req,env,id,{fetcher=(url,init)=>globalThis.fetch(url,init)}={}){
 if(req.method!=="GET"||req.headers.get("sec-fetch-site")==="cross-site"||!/^[0-9a-f-]{36}$/i.test(id))return reject(403);
 const token=req.headers.get("authorization")??"";if(!/^Bearer [a-f0-9]{64}$/.test(token))return reject(403);
 const endpoint=pagesEndpoint(env.LOYABLE_AUTH_URL),key=pagesPublicKey(env.LOYABLE_PUBLIC_KEY);
 if(!endpoint||!key)return reject(503);
 try{
  const r=await pagesNoRedirectFetch(endpoint+"/recording/read/"+id,{headers:{Authorization:token,apikey:key,"Cache-Control":"no-store"},cache:"no-store"},fetcher);
  if(!r.ok)return reject(r.status);
  return new Response(r.body,{headers:{...privateHeaders,"Content-Type":"video/mp4"}});
 }catch{return reject(503)}
}
