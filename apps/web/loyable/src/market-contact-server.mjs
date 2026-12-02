// Public contact ingress. Only fixed NAXA destinations; no anonymous DB or account access.
// Explicit provider selection: existing Cloudflare transport or Zoho Mail OAuth. Server-only credentials.
const routes={16:["contact@naxa.cm","Publier une annonce"],17:["support@naxa.cm","Signaler une annonce"],18:["contact@naxa.cm","Partenariats"],19:["support@naxa.cm","Assistance technique"],20:["contact@naxa.cm","Feedback"]};
const reply=(status,accepted=false)=>new Response(JSON.stringify({accepted}),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const str=(v,min,max)=>typeof v==="string"&&v.trim().length>=min&&v.trim().length<=max;
// Same manual/no-follow contract as the existing Pages session bridge; older Workers reject redirect:error.
async function noRedirect(fetcher,url,init){const r=await fetcher(url,{...init,redirect:"manual"});if(r.type==="opaqueredirect"||(r.status>=300&&r.status<400))throw Error("unexpected_redirect");return r}
async function limitedJson(req){const reader=req.body?.getReader();if(!reader)throw Error("missing_body");const decoder=new TextDecoder("utf-8",{fatal:true});let bytes=0,raw="";try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>12000){await reader.cancel();return null}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode();return {value:JSON.parse(raw)}}finally{reader.releaseLock()}}
// Only the documented regional Zoho endpoints may receive credentials.
const zohoRegions=Object.freeze({US:["https://accounts.zoho.com","https://mail.zoho.com"],EU:["https://accounts.zoho.eu","https://mail.zoho.eu"]});
let cachedZoho=null;
async function zohoAccess(fetcher,region,clientId,clientSecret,refreshToken,now){
 const key=JSON.stringify([region,clientId,clientSecret,refreshToken]);
 if(cachedZoho?.key===key&&cachedZoho.fetcher===fetcher){
  if(cachedZoho.pending)return cachedZoho.pending;
  if(cachedZoho.expires>now+60000)return cachedZoho.token;
 }
 const record={key,fetcher,token:null,expires:0,pending:null};cachedZoho=record;
 record.pending=(async()=>{
  const res=await noRedirect(fetcher,zohoRegions[region][0]+"/oauth/v2/token",{method:"POST",signal:AbortSignal.timeout(10000),headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"refresh_token",client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken}).toString()});
  const j=await res.json().catch(()=>null);
  if(!res.ok||j?.error||!str(j?.access_token,20,4096)||!Number.isFinite(Number(j.expires_in))||Number(j.expires_in)<120)throw Error("zoho_oauth_failed");
  record.token=j.access_token;record.expires=now+Math.min(Number(j.expires_in),3600)*1000;return record.token;
 })();
 try{return await record.pending}catch(e){if(cachedZoho===record)cachedZoho=null;throw e}finally{record.pending=null}
}
export async function handleMarketContact(req,env={},fetcher=fetch,now=Date.now()){
 const url=new URL(req.url);
 if(req.method!=="POST"||req.headers.get("origin")!==url.origin||req.headers.get("sec-fetch-site")==="cross-site")return reply(403);
 const account=env.LOYABLE_CONTACT_CF_ACCOUNT_ID,apiToken=env.LOYABLE_CONTACT_CF_EMAIL_TOKEN,from=env.LOYABLE_CONTACT_FROM,secret=env.LOYABLE_MARKET_AI_TURNSTILE_SECRET;
 const provider=env.LOYABLE_CONTACT_PROVIDER??"cloudflare",region=env.LOYABLE_CONTACT_ZOHO_REGION,zohoAccount=env.LOYABLE_CONTACT_ZOHO_ACCOUNT_ID,clientId=env.LOYABLE_CONTACT_ZOHO_CLIENT_ID,clientSecret=env.LOYABLE_CONTACT_ZOHO_CLIENT_SECRET,refreshToken=env.LOYABLE_CONTACT_ZOHO_REFRESH_TOKEN;
 if(!/^[-a-z0-9._]+@naxa\.cm$/i.test(from??"")||!str(secret,1,512))return reply(503);
 if(provider==="cloudflare"){if(!/^[0-9a-f]{32}$/i.test(account??"")||!str(apiToken,20,512))return reply(503)}
 else if(provider==="zoho"){if(!Object.hasOwn(zohoRegions,region)||!/^\d{5,30}$/.test(zohoAccount??"")||!str(clientId,10,512)||!str(clientSecret,10,512)||!str(refreshToken,20,4096))return reply(503)}
 else return reply(503);
 if(!req.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply(415);
 let b;try{if(Number(req.headers.get("content-length"))>12000)return reply(413);const parsed=await limitedJson(req);if(parsed===null)return reply(413);b=parsed.value}catch{return reply(400)}
 if(!b||Array.isArray(b)||typeof b!=="object"||Object.keys(b).some(k=>!["name","email","phone","reason","message","challenge_token"].includes(k))||!Number.isInteger(b.reason)||!Object.hasOwn(routes,b.reason)||!str(b.name,1,120)||!str(b.email,3,254)||!str(b.phone,0,30)||!str(b.message,1,1500)||!str(b.challenge_token,1,2048)||!/^\S+@[^\s@]+\.[^\s@]+$/.test(b.email.trim())||/[\r\n]/.test(b.email)||/[\r\n]/.test(b.name)||/[\r\n]/.test(b.phone))return reply(400);
 try{
  const verify=await noRedirect(fetcher,"https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",signal:AbortSignal.timeout(5000),headers:{"Content-Type":"application/json"},body:JSON.stringify({secret,response:b.challenge_token})});
  if(!verify.ok)return reply(403);const v=await verify.json(),at=Date.parse(v.challenge_ts);
  if(v.success!==true||v.hostname!==url.hostname||v.action!=="loyable_market_contact"||!Number.isFinite(at)||at>now+10000||now-at>300000)return reply(403);
  const [to,subject]=routes[b.reason];
  const fullSubject="[LOYABLE Marketplace] "+subject,text="Nom : "+b.name.trim()+"\nE-mail : "+b.email.trim()+"\nTéléphone : "+b.phone.trim()+"\n\n"+b.message.trim();
  if(provider==="zoho"){
   const token=await zohoAccess(fetcher,region,clientId,clientSecret,refreshToken,now);
   const response=await noRedirect(fetcher,zohoRegions[region][1]+"/api/accounts/"+zohoAccount+"/messages",{method:"POST",signal:AbortSignal.timeout(15000),headers:{Authorization:"Zoho-oauthtoken "+token,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({fromAddress:from,toAddress:to,subject:fullSubject,content:text,mailFormat:"plaintext",encoding:"UTF-8"})});
   const j=await response.json().catch(()=>null);
   if(!response.ok||j?.status?.code!==200||!str(j.data?.messageId,1,128)||j.data?.fromAddress?.toLowerCase()!==from.toLowerCase()||j.data?.toAddress?.toLowerCase()!==to.toLowerCase())return reply(response.status===429||j?.status?.code===429?429:502);
   return reply(202,true);
  }
  const result=await noRedirect(fetcher,"https://api.cloudflare.com/client/v4/accounts/"+account+"/email/sending/send",{method:"POST",signal:AbortSignal.timeout(15000),headers:{Authorization:"Bearer "+apiToken,"Content-Type":"application/json"},body:JSON.stringify({to,from,subject:fullSubject,text})});
  const j=await result.json().catch(()=>null);if(!result.ok||j?.success!==true||typeof j.result?.message_id!=="string"||!j.result.message_id||[...(Array.isArray(j.result.permanent_bounces)?j.result.permanent_bounces:[]),...(Array.isArray(j.result.suppressed_recipients)?j.result.suppressed_recipients:[])].includes(to)||![...(Array.isArray(j.result.delivered)?j.result.delivered:[]),...(Array.isArray(j.result.queued)?j.result.queued:[])].includes(to))return reply(result.status===429?429:502);
  return reply(202,true)
 }catch{return reply(502)}
}
