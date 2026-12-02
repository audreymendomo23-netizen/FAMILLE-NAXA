// LOYABLE B8: isolated, explicit one-shot server entrypoint. No automatic scheduler.
// Never import into a browser. Never put credentials in source, arguments or artifacts.
import {createSign} from "node:crypto";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {createFcmTransport} from "../n6/fcm-transport.mjs";
import {dispatchNotification} from "../n6/delivery-worker.mjs";
import {createGmailTransport} from "../n4/gmail-transport.mjs";
import {processMailJob,renderArchivedReceipt} from "../n4/mail-worker.mjs";
const base="https://idupfjbkwjcavyisxteo.supabase.co/rest/v1/";
const googleToken="https://oauth2.googleapis.com/token";
const expectedProject="idupfjbkwjcavyisxteo";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const scopeFcm="https://www.googleapis.com/auth/firebase.messaging";
const allowedRpc=new Set(["ly_n6_delivery_claim","ly_n6_delivery_authorize","ly_n6_delivery_finish","ly_n6_push_targets","ly_n6_push_invalid","ly_property_mail_claim","ly_property_mail_dispatch","ly_property_mail_finish"]);
function validServiceKey(key){
 try{const p=key.split(".");if(p.length!==3)return false;const c=JSON.parse(Buffer.from(p[1],"base64url"));return c.role==="service_role"&&c.ref===expectedProject}catch{return false}
}
export function serverDb({key,fetcher=fetch}){
 if(!validServiceKey(key))throw Error("LOYABLE_SERVER_KEY_REQUIRED");
 async function request(path,body){
  const r=await fetcher(base+path,{method:body===undefined?"GET":"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json","Cache-Control":"no-store"},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error("LOYABLE_DB_REQUEST_FAILED");
  return r.json();
 }
 return {
  async readiness(){
   const [docs,operators]=await Promise.all([request("ly_auth_legal_documents?select=kind,locale&approved=eq.true&version=eq.2026-11-v1&limit=9"),request("ly_auth_operators?select=active&active=eq.true&limit=1")]);
   const keys=new Set(Array.isArray(docs)?docs.map(x=>x.kind+":"+x.locale):[]);
   const complete=Array.isArray(docs)&&docs.length===8&&["terms","privacy"].every(k=>["fr","en","ar","ff-CM"].every(l=>keys.has(k+":"+l)));
   return {legalReady:complete,operatorReady:Array.isArray(operators)&&operators.some(x=>x.active===true)};
  },
  async rpc(name,args){if(!allowedRpc.has(name))throw Error("LOYABLE_RPC_NOT_ALLOWED");return request("rpc/"+name,args)}
 };
}
export function deliveryReady(ready){return ready?.legalReady===true&&ready?.operatorReady===true}
export async function guardedDelivery({enabled,db,run}){
 if(enabled!==true)return "disabled";
 if(!deliveryReady(await db.readiness()))return "blocked_initialization";
 return run();
}
async function tokenRequest(fields,fetcher=fetch){
 const r=await fetcher(googleToken,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(fields),redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error("LOYABLE_OAUTH_FAILED");
 const j=await r.json();
 if(typeof j.access_token!=="string"||!j.access_token||/\s/.test(j.access_token)||String(j.token_type).toLowerCase()!=="bearer")throw Error("LOYABLE_OAUTH_INVALID");
 return j.access_token;
}
export function fcmTokenProvider(account,{fetcher=fetch,clock=Date.now}={}){
 if(account?.type!=="service_account"||account.project_id!=="loyable-5a66e"||typeof account.client_email!=="string"||!account.client_email.endsWith(".iam.gserviceaccount.com")||typeof account.private_key!=="string"||account.token_uri!==googleToken)throw Error("LOYABLE_FCM_ACCOUNT_REQUIRED");
 return async()=>{
  const iat=Math.floor(clock()/1000),encode=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
  const data=encode({alg:"RS256",typ:"JWT"})+"."+encode({iss:account.client_email,scope:scopeFcm,aud:googleToken,iat,exp:iat+300});
  const sig=createSign("RSA-SHA256").update(data).end().sign(account.private_key).toString("base64url");
  return tokenRequest({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:data+"."+sig},fetcher)
 };
}
export function gmailTokenProvider({clientId,clientSecret,refreshToken,fetcher=fetch}){
 if(![clientId,clientSecret,refreshToken].every(x=>typeof x==="string"&&x.length>0&&!/\s/.test(x)))throw Error("LOYABLE_GMAIL_OAUTH_REQUIRED");
 return ()=>tokenRequest({grant_type:"refresh_token",client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken},fetcher)
}
async function main(){
 const [mode,id,...extra]=process.argv.slice(2);
 if(extra.length||!["preflight","fcm-once","mail-once"].includes(mode)||(mode==="mail-once"?!uuid.test(id??""):id!==undefined))throw Error("LOYABLE_USAGE");
 const db=serverDb({key:process.env.LOYABLE_SERVER_SERVICE_ROLE_KEY??""});
 const fcmConfigured=!!process.env.LOYABLE_FCM_SERVICE_ACCOUNT_FILE;
 const gmailConfigured=["LOYABLE_GMAIL_CLIENT_ID","LOYABLE_GMAIL_CLIENT_SECRET","LOYABLE_GMAIL_REFRESH_TOKEN"].every(k=>!!process.env[k]);
 if(mode==="preflight"){
  const ready=await db.readiness();
  console.log(JSON.stringify({...ready,fcmConfigured,gmailConfigured,enabled:process.env.LOYABLE_DELIVERY_ENABLE==="true",note:"Presence only; provider not contacted"}));
  return
 }
 const state=await guardedDelivery({enabled:process.env.LOYABLE_DELIVERY_ENABLE==="true",db,run:async()=>{
  if(mode==="fcm-once"){
   if(!fcmConfigured)throw Error("LOYABLE_FCM_CONFIG_MISSING");
   const account=JSON.parse(await readFile(process.env.LOYABLE_FCM_SERVICE_ACCOUNT_FILE,"utf8"));
   const accessToken=fcmTokenProvider(account);
   const sendPush=createFcmTransport({rpc:db.rpc,accessToken});
   return dispatchNotification({rpc:db.rpc,sendPush});
  }
  if(!gmailConfigured)throw Error("LOYABLE_GMAIL_CONFIG_MISSING");
  const getAccessToken=gmailTokenProvider({clientId:process.env.LOYABLE_GMAIL_CLIENT_ID,clientSecret:process.env.LOYABLE_GMAIL_CLIENT_SECRET,refreshToken:process.env.LOYABLE_GMAIL_REFRESH_TOKEN});
  const send=createGmailTransport({getAccessToken});
  const {chromium}=await import("playwright");
  const logoPng=new Uint8Array(await readFile(new URL("../../../../apps/web/loyable/public/naxa-sticker-logo.png",import.meta.url)));
  const browser=await chromium.launch({headless:true});
  try{return await processMailJob(id,{rpc:db.rpc,render:receipt=>renderArchivedReceipt(browser,"http://127.0.0.1:4177/",receipt),send,logoPng})}
  finally{await browser.close()}
 }});
 console.log(JSON.stringify({mode,state}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 main().catch(()=>{console.error("LOYABLE_DELIVERY_STOPPED: inspect configuration privately; no credentials or provider body logged.");process.exitCode=1})
}
