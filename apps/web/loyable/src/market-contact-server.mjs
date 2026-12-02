// Public contact ingress. Only fixed NAXA destinations; no anonymous DB or account access.
// Cloudflare Email Sending REST API; credentials are server-only and must be configured in review first.
const routes={16:["contact@naxa.cm","Publier une annonce"],17:["support@naxa.cm","Signaler une annonce"],18:["contact@naxa.cm","Partenariats"],19:["support@naxa.cm","Assistance technique"],20:["contact@naxa.cm","Feedback"]};
const reply=(status,accepted=false)=>new Response(JSON.stringify({accepted}),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const str=(v,min,max)=>typeof v==="string"&&v.trim().length>=min&&v.trim().length<=max;
// Same manual/no-follow contract as the existing Pages session bridge; older Workers reject redirect:error.
async function noRedirect(fetcher,url,init){const r=await fetcher(url,{...init,redirect:"manual"});if(r.type==="opaqueredirect"||(r.status>=300&&r.status<400))throw Error("unexpected_redirect");return r}
async function limitedJson(req){const reader=req.body?.getReader();if(!reader)throw Error("missing_body");const decoder=new TextDecoder("utf-8",{fatal:true});let bytes=0,raw="";try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>12000){await reader.cancel();return null}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode();return {value:JSON.parse(raw)}}finally{reader.releaseLock()}}
export async function handleMarketContact(req,env={},fetcher=fetch,now=Date.now()){
 const url=new URL(req.url);
 if(req.method!=="POST"||req.headers.get("origin")!==url.origin||req.headers.get("sec-fetch-site")==="cross-site")return reply(403);
 const account=env.LOYABLE_CONTACT_CF_ACCOUNT_ID,apiToken=env.LOYABLE_CONTACT_CF_EMAIL_TOKEN,from=env.LOYABLE_CONTACT_FROM,secret=env.LOYABLE_MARKET_AI_TURNSTILE_SECRET;
 if(!/^[0-9a-f]{32}$/i.test(account??"")||!str(apiToken,20,512)||!/^[-a-z0-9._]+@naxa\.cm$/i.test(from??"")||!str(secret,1,512))return reply(503);
 if(!req.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply(415);
 let b;try{if(Number(req.headers.get("content-length"))>12000)return reply(413);const parsed=await limitedJson(req);if(parsed===null)return reply(413);b=parsed.value}catch{return reply(400)}
 if(!b||Array.isArray(b)||typeof b!=="object"||Object.keys(b).some(k=>!["name","email","phone","reason","message","challenge_token"].includes(k))||!Number.isInteger(b.reason)||!Object.hasOwn(routes,b.reason)||!str(b.name,1,120)||!str(b.email,3,254)||!str(b.phone,0,30)||!str(b.message,1,1500)||!str(b.challenge_token,1,2048)||!/^\S+@[^\s@]+\.[^\s@]+$/.test(b.email.trim())||/[\r\n]/.test(b.email)||/[\r\n]/.test(b.name)||/[\r\n]/.test(b.phone))return reply(400);
 try{
  const verify=await noRedirect(fetcher,"https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",signal:AbortSignal.timeout(5000),headers:{"Content-Type":"application/json"},body:JSON.stringify({secret,response:b.challenge_token})});
  if(!verify.ok)return reply(403);const v=await verify.json(),at=Date.parse(v.challenge_ts);
  if(v.success!==true||v.hostname!==url.hostname||v.action!=="loyable_market_contact"||!Number.isFinite(at)||at>now+10000||now-at>300000)return reply(403);
  const [to,subject]=routes[b.reason];
  const result=await noRedirect(fetcher,"https://api.cloudflare.com/client/v4/accounts/"+account+"/email/sending/send",{method:"POST",signal:AbortSignal.timeout(15000),headers:{Authorization:"Bearer "+apiToken,"Content-Type":"application/json"},body:JSON.stringify({to,from,subject:"[LOYABLE Marketplace] "+subject,text:"Nom : "+b.name.trim()+"\nE-mail : "+b.email.trim()+"\nTéléphone : "+b.phone.trim()+"\n\n"+b.message.trim()})});
  const j=await result.json().catch(()=>null);if(!result.ok||j?.success!==true||typeof j.result?.message_id!=="string"||!j.result.message_id||[...(Array.isArray(j.result.permanent_bounces)?j.result.permanent_bounces:[]),...(Array.isArray(j.result.suppressed_recipients)?j.result.suppressed_recipients:[])].includes(to)||![...(Array.isArray(j.result.delivered)?j.result.delivered:[]),...(Array.isArray(j.result.queued)?j.result.queued:[])].includes(to))return reply(result.status===429?429:502);
  return reply(202,true)
 }catch{return reply(502)}
}
