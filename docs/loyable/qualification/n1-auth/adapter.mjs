// Adapted from NAXA SERVICES Auth API and ZIPPLE server-only adapter. No donor tables accessed.
import {verifyNaxaEnvelope} from "../n6/naxa-envelope.mjs";
import {handleBillingAction,billingActions} from "../n2/billing-handler.mjs";
import {parseSubscriptionCredit} from "../n2/subscription-credit.mjs";
import {privateAttachment,privateActions} from "../n3/private-storage.mjs";
import {marketReply,cleanCriteria,suggestCriteria} from "../n6/market-ai.mjs";
import {verifyMarket} from "../n6/market-ai-proof.mjs";
import {businessPlan,enhanceBusinessPlan} from "../n6/ai-business.mjs";
import {createAiPriority} from "../n6/ai-priority.mjs";
import {n4BackupStorage} from "../n6/n4-backup-storage.mjs";
const enc=encodeURIComponent, deny=()=>{throw Error("DENIED")};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validRefresh=x=>typeof x==="string"&&x.length>0&&x.length<=3000&&!/\s/.test(x);
const idFormat=/^LY-[A-Z0-9]{4,12}$/;
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(x)))).map(b=>b.toString(16).padStart(2,"0")).join("");
const reply=(status,body)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
function claim(token,key){try{const p=token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");return JSON.parse(atob(p.padEnd(Math.ceil(p.length/4)*4,"=")))[key]}catch{return null}}
export function createLoyableAuth({url,anonKey,serviceKey,fetcher=fetch,diagnostic=()=>{},mediaOrigin="",mediaAuthSecret="",recordingBucket="",turnUrls="",turnSecret="",supportCallbackSecret="",servicesCallbackSecret="",geminiApiKey="",geminiEnabled=false,geminiModel="gemini-2.5-flash-lite",marketAiSecret=""}){
 if(!url||!anonKey||!serviceKey)throw Error("CONFIG");
 const prioritize=createAiPriority({apiKey:geminiApiKey,enabled:geminiEnabled,model:geminiModel,fetcher});
 const base=url.replace(/\/$/,"");
 async function call(path,{key=serviceKey,bearer=key,method="GET",body,headers={}}={}){
  const verifyRead=method==="GET"&&path==="/auth/v1/user"&&body===undefined;
  const options={method,headers:{apikey:key,Authorization:"Bearer "+bearer,"Content-Type":"application/json",...headers},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",cache:"no-store"};
  // Only authoritative read-only identity verification can be retried on transient 5xx.
  // No retry of credentials, refresh rotation, writes, 401/403/429; no JWT-only authorization.
  for(let attempt=0;;attempt++){
   const r=await fetcher(base+path,options);
   if(r.ok){const t=await r.text();return t?JSON.parse(t):null;}
   // Drain unsuccessful upstream responses too; leaving bodies unread under bulk CI can exhaust connections.
   // Never log response bodies, credentials, or user data.
   let errorCode="";
   try{const raw=await r.text();if(path.startsWith("/auth/v1/")){const j=JSON.parse(raw);const c=j.error_code??j.code;if(typeof c==="string"&&/^[a-z_]{1,64}$/.test(c))errorCode=":"+c;}}catch{}
   diagnostic("upstream:"+path.split("?")[0].replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi,"<id>")+":"+r.status+errorCode);
   if(verifyRead&&[500,502,503,504].includes(r.status)){
    if(attempt>=2)throw Error("AUTH_UPSTREAM_UNAVAILABLE");
    diagnostic("auth_user_read_retry:"+String(attempt+1));
    await new Promise(resolve=>setTimeout(resolve,attempt===0?250:750));continue;
   }
   deny();
  }
 }
 const rest=(path,opts)=>call("/rest/v1/"+path,opts),auth=(path,body,bearer,method="POST")=>call("/auth/v1/"+path,{key:anonKey,bearer:bearer??anonKey,method,body});
 const rpc=(name,body)=>rest("rpc/"+name,{method:"POST",body});
 const one=async path=>{const rows=await rest(path);if(!Array.isArray(rows)||rows.length!==1)deny();return rows[0]};
 async function account(id){const a=await one("ly_auth_accounts?active=eq.true&reset_pending=eq.false&id=eq."+enc(id));await one("ly_auth_orgs?active=eq.true&id=eq."+enc(a.org_id));return a}
 async function personalTenant(a){if(a.role_code==="tenant")await one("ly_auth_personal_tenants?account_id=eq."+enc(a.id)+"&personal_org_id=eq."+enc(a.org_id))}
 async function payload(a,d,g){
  await personalTenant(a);
  if(!a.active||a.reset_pending||!g?.access_token||!validRefresh(g?.refresh_token)||!g?.user?.id||g.user.id!==a.auth_user_id||!uuid.test(d.session_id)||claim(g.access_token,"session_id")!==d.session_id)deny();
  const scopes=await rest("ly_auth_scopes?select=site_id&account_id=eq."+enc(a.id)+"&org_id=eq."+enc(a.org_id));
  const sites=await rest("ly_auth_sites?select=id,name&active=eq.true&org_id=eq."+enc(a.org_id));
  const allowed=sites.filter(s=>a.role_code==="owner"||scopes.some(x=>x.site_id===s.id));
  return {app_code:"loyable",device_id:d.id,access_token:g.access_token,refresh_token:g.refresh_token,expires_in:g.expires_in,require_password_change:a.password_change_required===true,account:{member_id:a.id,organization_id:a.org_id,display_name:a.display_name,role_code:a.role_code,default_locale:a.locale,active_site_ids:allowed.map(x=>x.id),active_sites:allowed,accepted_legal_documents:a.accepted_legal_documents,discovery_completed:a.discovery_completed===true,tour_completed:a.tour_completed===true}};
 }
 async function verified(bearer,installation){
  if(!bearer)deny();const u=await auth("user",undefined,bearer,"GET");
  const a=await one("ly_auth_accounts?active=eq.true&auth_user_id=eq."+enc(u.id));await account(a.id);
  const sid=claim(bearer,"session_id");if(!uuid.test(sid)||claim(bearer,"sub")!==u.id)deny();
  const d=await one("ly_auth_devices?revoked=eq.false&account_id=eq."+enc(a.id)+"&installation_id=eq."+enc(installation)+"&session_id=eq."+enc(sid));
  await personalTenant(a);
  return {a,d,u};
 }
 const mediaBase=(()=>{try{const u=new URL(mediaOrigin);return u.protocol==="https:"&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==="/"?u.origin:""}catch{return ""}})();
 const recordingReady=/^[a-z0-9-]{3,63}$/.test(recordingBucket)&&recordingBucket==="loyable-recordings";
 const turns=String(turnUrls).split(",").map(x=>x.trim()).filter(x=>/^turns?:[^\s]+$/.test(x));
 const recordPath=id=>base+"/storage/v1/object/"+recordingBucket+"/"+id+".mp4";
 const serviceHeaders={apikey:serviceKey,Authorization:"Bearer "+serviceKey};
 return async req=>{
  const routePath=new URL(req.url).pathname;
  const cb=/\/integration\/(naxa_support|naxa_services)$/.exec(routePath);
  if(cb){try{const source=cb[1],{id,body}=await verifyNaxaEnvelope(req,source==="naxa_support"?supportCallbackSecret:servicesCallbackSecret);if(!await rpc("ly_n6_remote_receive",{p_source:source,p_event:id,p:body}))return reply(409,{acknowledged:false});return reply(200,{acknowledged:true,idempotency_key:id,remote_ref:id})}catch{return reply(403,{acknowledged:false})}}

  const recordingMatch=/\/recording\/(upload|read)\/([0-9a-f-]{36})$/.exec(routePath);
  if(recordingMatch){
   if(!recordingReady||!uuid.test(recordingMatch[2]))return reply(503,{});
   const id=recordingMatch[2],token=(req.headers.get("authorization")??"").replace(/^Bearer /i,"");
   if(!/^[a-f0-9]{64}$/.test(token))return reply(403,{});
   try{
    if(recordingMatch[1]==="upload"&&req.method==="PUT"){
     const gateway=req.headers.get("x-loyable-gateway"),sha=req.headers.get("x-content-sha256"),length=Number(req.headers.get("content-length"));
     if(!uuid.test(gateway??"")||!/^[a-f0-9]{64}$/.test(sha??"")||!Number.isSafeInteger(length)||length<1||length>33554432||!await rpc("ly_n6_recording_upload_authorize",{p_gateway:gateway,p_secret:token,p_recording:id,p_sha:sha}))deny();
     const bytes=await req.arrayBuffer();if(bytes.byteLength!==length||Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(b=>b.toString(16).padStart(2,"0")).join("")!==sha)deny();
     const stored=await fetcher(recordPath(id),{method:"POST",headers:{...serviceHeaders,"Content-Type":"video/mp4","x-upsert":"true"},body:bytes,redirect:"error"});
     if(!stored.ok||!await rpc("ly_n6_recording_stored",{p_gateway:gateway,p_secret:token,p_recording:id,p_sha:sha}))deny();return reply(200,{ok:true});
    }
    if(recordingMatch[1]==="read"&&req.method==="GET"){
     if(!await rpc("ly_n6_replay_authorize",{p_token:token,p_recording:id}))deny();
     const range=req.headers.get("range");if(range&&!/^bytes=\d*-\d*$/.test(range))deny();
     const source=await fetcher(recordPath(id),{headers:{...serviceHeaders,...(range?{Range:range}:{})},redirect:"error",cache:"no-store"});
     if(![200,206].includes(source.status))return reply(404,{});
     const headers=new Headers({"Content-Type":"video/mp4","Cache-Control":"private, no-store","Accept-Ranges":"bytes","X-Content-Type-Options":"nosniff"});for(const key of ["content-range","content-length"])if(source.headers.has(key))headers.set(key,source.headers.get(key));
     return new Response(source.body,{status:source.status,headers});
    }
   }catch{return reply(403,{})}return reply(405,{});
  }

  // A separate, server-authenticated MediaMTX callback; no browser access to service_role.
  if(new URL(req.url).pathname.endsWith("/media-auth")){
   if(req.method!=="POST"||!mediaAuthSecret||mediaAuthSecret.length<32||req.headers.get("authorization")!=="Bearer "+mediaAuthSecret)return reply(403,{});
   try{const raw=await req.text();if(raw.length>8192)deny();const p=JSON.parse(raw),match=/^loyable\/([a-f0-9-]{36})$/.exec(p.path??"");
    if(!match||!uuid.test(match[1]))deny();
    if(p.action==="publish"&&p.protocol==="rtsp"){if(!uuid.test(p.user??"")||! /^[a-f0-9]{64}$/.test(p.password??"")||!await rpc("ly_n6_publish_authorize",{p_gateway:p.user,p_secret:p.password,p_link:match[1]}))deny();return reply(200,{});}
    if(p.action!=="read"||!["webrtc","hls"].includes(p.protocol)||p.user!=="loyable"||! /^[a-f0-9]{64}$/.test(p.password??""))deny();
    if(!await rpc("ly_n6_media_authorize",{p_token:p.password,p_link:match[1],p_kind:"live"}))deny();return reply(200,{});
   }catch{return reply(403,{})}
  }

  if(req.method!=="POST")return reply(405,{message:"Requête refusée."});
  let body;try{const raw=await req.text();if(raw.length>7*1024*1024)deny();body=JSON.parse(raw);if(raw.length>3*1024*1024&&!(body.action==="property_workspace"&&["n6_backup_media_restore","n6_backup_business_preview","n6_backup_business_restore","n6_backup_n4_restore"].includes(body.operation)))deny();if(raw.length>8192&&body.action!=="private_attachment_put"&&!(body.action==="property_workspace"&&["contract_put","proof_put","expense_proof_put","unit_photo_put","n6_attachment_put","n6_rtc_signal","owner_profile_put","tenant_profile_put","n6_backup_media_restore","n6_backup_business_preview","n6_backup_business_restore","n6_backup_n4_restore"].includes(body.operation)))deny();if(body.app_code!=="loyable"||!uuid.test(body.device?.installation_id??""))deny()}catch{return reply(403,{message:"Requête refusée."})}
  const installation=body.device.installation_id,action=body.action,id=String(body.identifier??"").trim().toUpperCase(),bearer=(req.headers.get("authorization")??"").replace(/^Bearer /i,"");
  let stage="dispatch";
  try{
   if(["operator_mfa_setup","operator_mfa_verify","provision_owner"].includes(action)){
    const {a,d,u}=await verified(bearer,installation);
    if(a.role_code!=="support"||a.password_change_required||(a.role_code!=="owner"&&(!a.discovery_completed||!a.tour_completed))||(await rest("ly_auth_operators?active=eq.true&account_id=eq."+enc(a.id))).length!==1)deny();
    if(action==="operator_mfa_setup"){
     stage="operator_mfa_setup";
     if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:operator-mfa-setup:"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
     const factors=Array.isArray(u.factors)?u.factors:[];
     const existing=factors.filter(f=>f.factor_type==="totp"&&f.status==="verified"&&uuid.test(f.id));
     if(existing.length)return reply(200,{factors:existing.map(f=>({id:f.id})),enrollment_required:false});
     // Avoid accumulating partially enrolled factors after an interrupted setup.
     for(const f of factors.filter(f=>f.factor_type==="totp"&&f.status==="unverified"&&uuid.test(f.id)))await auth("factors/"+enc(f.id),undefined,bearer,"DELETE");
     stage="operator_mfa_enroll";const enrolled=await auth("factors",{factor_type:"totp",friendly_name:"LOYABLE support"},bearer);
     if(!uuid.test(enrolled?.id)||typeof enrolled?.totp?.secret!=="string")deny();
     return reply(200,{factors:[{id:enrolled.id}],enrollment_required:true,secret:enrolled.totp.secret});
    }
    if(action==="operator_mfa_verify"){
     stage="operator_mfa_verify";
     if(!uuid.test(body.factor_id??"")||!/^\d{6}$/.test(body.code??"")||!Array.isArray(u.factors)||!u.factors.some(f=>f.id===body.factor_id&&f.factor_type==="totp"))deny();
     if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:operator-mfa-verify:"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
     stage="operator_mfa_challenge";const factor=enc(body.factor_id);const challenge=await auth("factors/"+factor+"/challenge",{},bearer);
     if(!uuid.test(challenge?.id??""))deny();
     stage="operator_mfa_verify_upstream";const g=await auth("factors/"+factor+"/verify",{challenge_id:challenge.id,code:body.code},bearer);
     if(claim(g.access_token,"sub")!==a.auth_user_id||claim(g.access_token,"session_id")!==d.session_id||claim(g.access_token,"aal")!=="aal2"||!validRefresh(g.refresh_token))deny();
     const user=await auth("user",undefined,g.access_token,"GET");if(user.id!==a.auth_user_id)deny();
     const rows=await rest("ly_auth_devices?id=eq."+enc(d.id)+"&revoked=eq.false&refresh_hash=eq."+enc(d.refresh_hash),{method:"PATCH",headers:{Prefer:"return=representation"},body:{refresh_hash:await hash(g.refresh_token)}});
     if(rows?.length!==1)deny();return reply(200,await payload(a,rows[0],{...g,user}));
    }
    const amr=claim(bearer,"amr");if(claim(bearer,"aal")!=="aal2"||!Array.isArray(amr)||!amr.some(x=>x.method==="totp"&&Number.isFinite(x.timestamp)&&x.timestamp>=Date.now()/1000-600&&x.timestamp<=Date.now()/1000+30))deny();
    const orgName=String(body.organization_name??"").trim(),name=String(body.display_name??"").trim(),note=String(body.identity_check_note??"").trim();
    if(!orgName||orgName.length>160||!name||name.length>120||note.length<10||note.length>500)deny();
    if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:provision-owner:"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
    const org=crypto.randomUUID(),id=crypto.randomUUID(),login="LY-"+id.replaceAll("-","").slice(0,12).toUpperCase(),alias="ly-"+id+"@example.invalid",password="Ly7!"+crypto.randomUUID()+crypto.randomUUID().slice(0,8);
    const user=await call("/auth/v1/admin/users",{method:"POST",body:{email:alias,password,email_confirm:true}});if(!uuid.test(user.id??""))deny();
    try{
     if(!await rpc("ly_auth_bootstrap_owner",{p_actor:a.id,p_org:org,p_org_name:orgName,p_id:id,p_auth_id:user.id,p_login:login,p_alias:alias,p_name:name,p_note:note}))deny();
     return reply(200,{login_id:login,temporary_password:password,require_password_change:true});
    }catch{await call("/auth/v1/admin/users/"+enc(user.id),{method:"DELETE"}).catch(()=>{});deny()}
   }
   if(action==="property_journal_share_read"){
    if(typeof body.token!=="string"||!(/^[a-f0-9]{64}$/).test(body.token))deny();
    const tokenHash=await hash(body.token);if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:journal-share:"+tokenHash)}))return reply(429,{message:"Réessayez plus tard."});
    const data=await rpc("ly_property_journal_share_read",{p_hash:tokenHash});if(!data||!Array.isArray(data.rows))deny();return reply(200,{journal:data});
   }
   if(action==="property_receipt_list"){
    const {a,d}=await verified(bearer,installation);
    if(!Number.isInteger(body.offset)||body.offset<0||body.offset>1000000||body.organization_id!==undefined||body.member_id!==undefined)deny();
    const data=await rpc("ly_property_receipt_list",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_offset:body.offset});
    if(!data||!Array.isArray(data.documents))deny();return reply(200,data);
   }
   if(action==="property_receipt"){
    const {a,d}=await verified(bearer,installation);
    if(!uuid.test(body.lookup_id??"")||body.organization_id!==undefined||body.member_id!==undefined)deny();
    const data=await rpc("ly_property_receipt_read",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_lookup:body.lookup_id});
    if(!data)deny();return reply(200,{receipt:data});
   }
   if(action==="n6_public_photo"){
    if(!uuid.test(body.input?.listing_id??"")||(body.input.photo_id!=null&&!uuid.test(body.input.photo_id)))deny();
    const result=await rpc("ly_n6_public_photo",{p_listing:body.input.listing_id,p_photo:body.input.photo_id??null});
    if(!result)deny();return reply(200,{ok:true,data:result});
   }
   if(action==="n6_gateway_report"){
    if(!uuid.test(body.gateway_id??"")||! /^[a-f0-9]{64}$/.test(bearer)||!body.input||typeof body.input!=="object"||Array.isArray(body.input))deny();
    if(!await rpc("ly_n6_gateway_report",{p_gateway:body.gateway_id,p_secret:bearer,p:body.input}))deny();
    return reply(200,{ok:true});
   }
   if(action==="n6_market_proposal"){
    if(!body.input||!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:market-proposal:"+installation)}))return reply(429,{message:"Réessayez plus tard."});
    const result=await rpc("ly_n6_market_submit",{p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
   }
   if(action==="n5_marketplace_detail"){
    if(!uuid.test(body.input?.listing_id??"")||!uuid.test(body.input?.event_id??""))deny();
    const result=await rpc("ly_n5_market_detail",{p_listing:body.input.listing_id,p_event:body.input.event_id});
    if(!result)deny();return reply(200,{ok:true,data:result});
   }
   if(action==="n6_market_ai"){
    const p=body.input;
    if(!p||typeof p!=="object"||Array.isArray(p)||Object.keys(p).some(k=>!["message","criteria","ai_consent"].includes(k))||typeof p.message!=="string"||!p.message.trim()||p.message.length>500||!await verifyMarket(marketAiSecret,body.market_proof,p))deny();
    const criteria=cleanCriteria(p.criteria??{});
    const left=await rpc("ly_n6_market_ai_take",{p_key:body.market_proof.key,p_nonce:body.market_proof.nonce});
    if(left===-2)return reply(200,{ok:true,data:{intent:"throttle",criteria,rows:[],partial:false,retry_after:2}});
    if(!Number.isInteger(left)||left<0||left>19)return reply(429,{message:"Quota atteint."});
    let result=await marketReply(p.message,criteria,filters=>rpc("ly_n5_market_search",{p:filters}));
    if(result.intent==="clarify"&&p.ai_consent===true){const suggestion=await suggestCriteria(p.message,criteria,{enabled:geminiEnabled,apiKey:geminiApiKey,model:geminiModel,fetcher,reserve:async()=>await rpc("ly_n6_market_ai_provider_reserve",{p_key:body.market_proof.key,p_nonce:body.market_proof.nonce})===true});if(suggestion)result={criteria:suggestion,intent:"confirm",rows:[],partial:false};}
    return reply(200,{ok:true,data:{...result,remaining:left}});
   }
   if(action==="n5_marketplace_public"){
    if(!body.input||typeof body.input!=="object"||Array.isArray(body.input))deny();
    const result=await rpc("ly_n5_market_search",{p:body.input});if(!result||!Array.isArray(result.rows))deny();return reply(200,{ok:true,data:result});
   }
   if(action==="property_workspace"){
    const {a,d}=await verified(bearer,installation);
    if(body.organization_id!==undefined||body.member_id!==undefined||typeof body.operation!=="string"||!body.input||typeof body.input!=="object"||Array.isArray(body.input))deny();
    if(["owner_profile_get","owner_profile_put","owner_profile_delete","tenant_profile_get","tenant_profile_put","tenant_profile_delete"].includes(body.operation)){
     const role=body.operation.startsWith("tenant_")?"tenant":"owner";
     if(a.role_code!==role||a.password_change_required||a.reset_pending)deny();
     if(role==="tenant"&&(!a.discovery_completed||!a.tour_completed||(await rest("ly_auth_personal_tenants?account_id=eq."+enc(a.id)+"&personal_org_id=eq."+enc(a.org_id)+"&select=account_id")).length!==1))deny();
     const op=body.operation,input=body.input,keys=Object.keys(input);
     if(keys.some(k=>k!=="content")||(!op.endsWith("_put")&&keys.length))deny();
     const path=[a.org_id,a.id,role+"-profile","avatar.jpg"].map(enc).join("/");
     const root=base+"/storage/v1/object/",bucket="loyable-private-staging",headers={apikey:serviceKey,Authorization:"Bearer "+serviceKey};
     const valid=b=>b.length>=4&&b.length<=262144&&b[0]===255&&b[1]===216&&b[2]===255&&b[b.length-2]===255&&b[b.length-1]===217;
     const read=async()=>{const r=await fetcher(root+"authenticated/"+bucket+"/"+path,{headers,redirect:"error",cache:"no-store"});if(r.status===404)return null;if(r.status===400){const j=await r.json().catch(()=>null);if(j?.statusCode==="404"||j?.statusCode===404||j?.error==="not_found"||j?.code==="NoSuchKey")return null;deny()}if(!r.ok)deny();const b=new Uint8Array(await r.arrayBuffer());if(!valid(b))deny();return b};
     const encode=b=>{let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
     if(op.endsWith("_put")){
      if(typeof input.content!=="string"||input.content.length>349528||input.content.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(input.content))deny();
      const bytes=Uint8Array.from(atob(input.content),x=>x.charCodeAt(0));if(!valid(bytes))deny();
      if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:"+role+"-profile:"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
      const r=await fetcher(root+bucket+"/"+path,{method:"POST",headers:{...headers,"Content-Type":"image/jpeg","x-upsert":"true"},body:bytes,redirect:"error",cache:"no-store"});if(!r.ok)deny();
      const saved=await read();if(!saved||saved.length!==bytes.length||!saved.every((x,i)=>x===bytes[i]))deny();
      return reply(200,{ok:true,data:{photo:encode(saved)}});
     }
     if(op.endsWith("_delete")){
      if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:"+role+"-profile:"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
      if(await read()){const r=await fetcher(root+bucket,{method:"DELETE",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({prefixes:[path]}),redirect:"error",cache:"no-store"});if(!r.ok||await read())deny()}
      return reply(200,{ok:true,data:{photo:null}});
     }
     const photo=await read();return reply(200,{ok:true,data:{photo:photo?encode(photo):null}});
    }
    if(["draft_allowance","draft_generate"].includes(body.operation)){
     if(a.role_code!=="owner")deny();
     const scope={p_actor:a.id,p_org:a.org_id,p_device:d.id,p_input:body.input};const result=body.operation==="draft_generate"?await rpc("ly_property_draft_generate",scope):await rpc("ly_property_draft_allowance",{...scope,p_operation:body.operation});
     if(!result)deny();return reply(result.ok===true?200:409,result);
    }
    if(["n6_owner_decision_history","n6_owner_decision_record"].includes(body.operation)){
     if(a.role_code!=="owner")deny();const result=await rpc("ly_n6_owner_decision_journal",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
    }
    if(body.operation.startsWith("n6_")){
     if(a.role_code==="support"){
      const amr=claim(bearer,"amr");if(claim(bearer,"aal")!=="aal2"||!Array.isArray(amr)||!amr.some(x=>x.method==="totp"&&Number.isFinite(x.timestamp)&&x.timestamp>=Date.now()/1000-600&&x.timestamp<=Date.now()/1000+30))deny();
     }
     if(["n6_backup_n4_export","n6_backup_n4_restore"].includes(body.operation)){
      if(a.role_code!=="owner")deny();const restore=body.operation==="n6_backup_n4_restore";
      if(restore&&(body.input.confirmed!==true||body.input.organization!==a.org_id))deny();
      const result=await n4BackupStorage({organization:a.org_id,mode:restore?"restore":"export",items:body.input.items,load:()=>rpc("ly_n6_backup_n4_documents",{p_actor:a.id,p_org:a.org_id,p_device:d.id}),transfer:async(op,m,x)=>{
       const response=await privateAttachment({action:op==="get"?"private_attachment_get":"private_attachment_put",body:{attachment_id:m.id,content:x?.content,mime:m.mime},account:{org_id:m.org_id,id:m.uploaded_by},membership:{id:m.storage_scope},base,serviceKey,fetcher,reply,deny});
       if(op==="get"&&response.status===404)return null;if(!response.ok)deny();const value=await response.json();if(op==="put"&&value.stored!==true)deny();return value;
      }});
      return reply(200,{ok:true,data:restore?result:{organization:a.org_id,items:result}});
     }
     if(["n6_backup_media_export","n6_backup_media_restore"].includes(body.operation)){
      if(a.role_code!=="owner")deny();const result=await rpc("ly_n6_backup_media",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
     }
     if(["n6_backup_business_preview","n6_backup_business_restore"].includes(body.operation)){
      if(a.role_code!=="owner")deny();const result=await rpc("ly_n6_backup_business_restore",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
     }
     if(["n6_ai_priorities","n6_ai_business_plan"].includes(body.operation)){
      if(a.role_code!=="owner"||a.password_change_required===true||(a.role_code!=="owner"&&((a.role_code!=="owner"&&(!a.discovery_completed||!a.tour_completed)))))deny();
      const p=body.input;if(Object.keys(p).some(k=>!["month","site_id"].includes(k))||typeof p.month!=="string"||!/^\d{4}-(0[1-9]|1[0-2])$/.test(p.month)||(p.site_id!==undefined&&!uuid.test(p.site_id)))deny();
      const report=await rpc("ly_n6_owner_tools",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:"n6_owner_insights",p});
      if(!report||report.month!==p.month)deny();
      const reserve=async()=>await rpc("ly_n6_ai_reserve",{p_actor:a.id,p_org:a.org_id,p_device:d.id})===true;
      if(body.operation==="n6_ai_priorities")return reply(200,{ok:true,data:await prioritize(report,reserve)});
      const [year,month]=p.month.split("-").map(Number),prior=(month===1?year-1:year)+"-"+String(month===1?12:month-1).padStart(2,"0");
      const [previous,context]=await Promise.all([rpc("ly_n6_owner_tools",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:"n6_owner_insights",p:{...p,month:prior}}),rpc("ly_n6_ai_context",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p})]);
      const plan=businessPlan(report,previous,context);
      return reply(200,{ok:true,data:await enhanceBusinessPlan(plan,{apiKey:geminiApiKey,enabled:geminiEnabled,model:geminiModel,fetcher,reserve})});
     }
     if(["n6_backup_snapshot","n6_backup_compare","n6_owner_insights"].includes(body.operation)){
      if(a.role_code!=="owner")deny();const result=await rpc("ly_n6_owner_tools",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
     }
     if(["n6_push_register","n6_push_unregister"].includes(body.operation)){
      if(!await rpc("ly_n6_push_registration",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_token:body.operation==="n6_push_register"?body.input.token:null,p_enable:body.operation==="n6_push_register"}))deny();return reply(200,{ok:true,data:{saved:true}});
     }
     if(["n6_call_request","n6_call_get","n6_call_transition","n6_share_start","n6_share_stop"].includes(body.operation)){
      const result=await rpc("ly_n6_support_call_action",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
     }
     if(body.operation==="n6_photo_publish"){
      const x=body.input;if(!uuid.test(x.photo_id??"")||!uuid.test(x.listing_id??"")||typeof x.published!=="boolean"||!await rpc("ly_n6_photo_publish",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_photo:x.photo_id,p_listing:x.listing_id,p_publish:x.published}))deny();
      return reply(200,{ok:true,data:{published:x.published}});
     }
     if(["n6_tenant_archive","n6_publication_export"].includes(body.operation)){
      const offset=body.input.offset??0;if(!Number.isSafeInteger(offset)||offset<0||offset>10000)deny();
      const result=await rpc(body.operation==="n6_tenant_archive"?"ly_n6_tenant_archive":"ly_n6_publication_export",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_offset:offset});if(!result)deny();return reply(200,{ok:true,data:result});
     }
     if(["n6_market_proposals","n6_market_decide"].includes(body.operation)){
      const result=await rpc("ly_n6_market_owner",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
     }
     if(["n6_maintenance_quote_list","n6_maintenance_quote_decide","n6_maintenance_quality"].includes(body.operation)){
      const result=await rpc("ly_n6_maintenance_review",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
     }
     if(["n6_maintenance_history","n6_maintenance_followup_add"].includes(body.operation)){
      const result=await rpc("ly_n6_maintenance_followup",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
     }
     if(body.operation==="n6_maintenance_expense_link"){
      if(!uuid.test(body.input.request_id??"")||!uuid.test(body.input.expense_id??"")||!await rpc("ly_n6_maintenance_expense_link",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_request:body.input.request_id,p_expense:body.input.expense_id}))deny();
      return reply(200,{ok:true,data:{linked:true}});
     }
     if(["n6_attachment_put","n6_attachment_get","n6_attachment_list","n6_attachment_withdraw"].includes(body.operation)){
      const result=await rpc("ly_n6_attachment",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
     }
     if(["n6_gateway_list","n6_camera_pending","n6_call_list","n6_camera_events"].includes(body.operation)){
      const result=await rpc("ly_n6_lists",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();return reply(200,{ok:true,data:result});
     }
     if(["n6_rtc_signal","n6_rtc_poll","n6_rtc_presence","n6_rtc_ice"].includes(body.operation)){
      if(!uuid.test(body.input.call_id??""))deny();
      const result=await rpc("ly_n6_rtc",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();
      if(body.operation==="n6_rtc_ice"){
       if(!turns.length||turnSecret.length<24)return reply(503,{message:"Relais audio indisponible."});
       const username=(Math.floor(Date.now()/1000)+600)+":"+a.id;
       const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(turnSecret),{name:"HMAC",hash:"SHA-1"},false,["sign"]);
       const credential=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(username)))));
       return reply(200,{ok:true,data:{iceServers:[{urls:turns,username,credential}]}});
      }return reply(200,{ok:true,data:result});
     }
     if(body.operation==="n6_camera_session"){
      if(!["live","replay"].includes(body.input.kind)||!uuid.test(body.input.link_id??""))deny();
      if(body.input.kind==="live"&&!mediaBase||body.input.kind==="replay"&&!recordingReady)return reply(503,{message:"Flux vidéo indisponible."});
      if(body.input.kind==="replay"&&(!uuid.test(body.input.recording_id??"")||!await rpc("ly_n6_replay_available",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_link:body.input.link_id,p_recording:body.input.recording_id})))deny();
      const result=await rpc("ly_n6_workspace",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});if(!result)deny();
      return reply(200,{ok:true,data:{...result,...(body.input.kind==="live"?{whep_url:mediaBase+"/loyable/"+body.input.link_id+"/whep",hls_url:mediaBase+"/loyable/"+body.input.link_id+"/index.m3u8"}:{recording_id:body.input.recording_id})}});
     }
     const result=await rpc("ly_n6_workspace",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_op:body.operation,p:body.input});
     if(!result)deny();return reply(200,{ok:true,data:result});
    }
    if(["n5_dossiers","n5_maintenance_list","n5_maintenance_create","n5_maintenance_similar"].includes(body.operation)){
     if(a.role_code!=="tenant")deny();
     const result=await rpc("ly_n5_tenant_workspace",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_operation:body.operation.slice(3),p_input:body.input});
     if(!result||result.ok!==true)deny();
     return reply(200,{ok:true,data:body.operation==="n5_maintenance_create"?{id:result.id,state:result.state}:{rows:result.data}});
    }
    if(body.operation.startsWith("n5_")){
     if(a.role_code==="support"&&body.operation.startsWith("n5_assisted_listing_")&&body.operation!=="n5_assisted_listing_list"){
      const amr=claim(bearer,"amr");if(claim(bearer,"aal")!=="aal2"||!Array.isArray(amr)||!amr.some(x=>x.method==="totp"&&Number.isFinite(x.timestamp)&&x.timestamp>=Date.now()/1000-600&&x.timestamp<=Date.now()/1000+30))deny();
     }
     const result=await rpc("ly_n5_application",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_operation:body.operation,p:body.input});
     if(!result)deny();return reply(200,{ok:true,data:result});
    }
    if(body.operation==="architecture_entitlement_set"){
     const amr=claim(bearer,"amr"),input=body.input;
     if(a.role_code!=="support"||claim(bearer,"aal")!=="aal2"||!Array.isArray(amr)||!amr.some(x=>x.method==="totp"&&Number.isFinite(x.timestamp)&&x.timestamp>=Date.now()/1000-600&&x.timestamp<=Date.now()/1000+30)||!idFormat.test(input.identifier??"")||typeof input.enabled!=="boolean"||typeof input.note!=="string")deny();
     if(!await rpc("ly_arch_entitlement_set",{p_actor:a.id,p_login:input.identifier,p_enabled:input.enabled,p_note:input.note}))deny();
     return reply(200,{ok:true,data:{saved:true}});
    }
    const architectureOps=["architecture_status","architecture_members","architecture_save","architecture_site_create","member_active","member_sites","manager_grant","manager_assign_caretaker","manager_view","associate_share","associate_view","associate_payment","associate_payment_reverse","associate_scope_revoke","associate_proof_access","associate_close_month","associate_notification_read","supervision_tasks","supervision_task_create","supervision_task_state"];
    if(architectureOps.includes(body.operation)){
     const result=await rpc("ly_arch_workspace",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_operation:body.operation,p:body.input});
     if(!result)deny();return reply(result.ok===true?200:409,result);
    }
    if(body.operation==="associate_proof_get"){
     if(a.role_code!=="associate"||!uuid.test(body.input.proof_id??""))deny();
     const authorize=()=>rpc("ly_arch_workspace",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_operation:"associate_proof_get",p:{proof_id:body.input.proof_id}});
     const authz=await authorize();if(authz?.ok!==true)deny();const meta=authz.data;
     const stored=await privateAttachment({action:"private_attachment_get",body:{attachment_id:meta.id},account:{org_id:meta.org_id,id:meta.uploaded_by},membership:{id:"expense-proof-"+meta.expense_id},base,serviceKey,fetcher,reply,deny});
     if(!stored.ok)return stored;const actual=await stored.json(),bytes=Uint8Array.from(atob(actual.content),x=>x.charCodeAt(0));
     const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(x=>x.toString(16).padStart(2,"0")).join("");
     if(actual.mime!==meta.mime||bytes.length!==meta.byte_count||sha!==meta.sha256||(await authorize())?.ok!==true)deny();
     return reply(200,{ok:true,data:{id:meta.id,mime:meta.mime,content:actual.content}});
    }
    if(a.role_code==="associate")deny();
    const bulk=(op,input)=>rpc("ly_property_bulk",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_operation:op,p_input:input});
    if(body.operation==="create_journal_share"){
     const input=body.input;if(typeof input.token!=="string"||!(/^[a-f0-9]{64}$/).test(input.token)||!uuid.test(input.event_id??""))deny();
     const result=await bulk("create_journal_share",{event_id:input.event_id,token_hash:await hash(input.token),month:input.month,hours:input.hours,confirmed:input.confirmed===true});
     if(result?.ok!==true)deny();return reply(200,result);
    }
    if(["create_journal_share","contract_register","contract_prepare","proof_register","proof_prepare","unit_photo_register","unit_photo_prepare"].includes(body.operation))deny();
    if(["unit_photo_put","unit_photo_get"].includes(body.operation)){
     const input=body.input,put=body.operation==="unit_photo_put";
     if(!uuid.test(input.unit_id??"")||!uuid.test(input.photo_id??"")||put&&(typeof input.content!=="string"||input.content.length>2796204||!["image/jpeg","image/png"].includes(input.mime)))deny();
     const key={unit_id:input.unit_id,photo_id:input.photo_id},authorization=await bulk(put?"unit_photo_prepare":"unit_photo_get",key);
     if(authorization?.ok!==true)deny();const meta=authorization.data;
     const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(x=>x.toString(16).padStart(2,"0")).join("");
     const stored=await privateAttachment({action:put?"private_attachment_put":"private_attachment_get",body:{attachment_id:meta.id,content:input.content,mime:input.mime},account:{org_id:meta.org_id,id:meta.uploaded_by},membership:{id:"unit-photo-"+meta.unit_id},base,serviceKey,fetcher,reply,deny});
     if(!stored.ok)return stored;const actual=await stored.json();
     if(put){if(actual.stored!==true)deny();const bytes=Uint8Array.from(atob(input.content),x=>x.charCodeAt(0));const reg=await bulk("unit_photo_register",{event_id:meta.id,unit_id:meta.unit_id,mime:input.mime,byte_count:bytes.length,sha256:await sha(bytes)});if(reg?.ok!==true)deny();return reply(200,{ok:true,data:{id:meta.id}})}
     const bytes=Uint8Array.from(atob(actual.content),x=>x.charCodeAt(0));if(actual.mime!==meta.mime||bytes.length!==meta.byte_count||await sha(bytes)!==meta.sha256||(await bulk("unit_photo_get",key))?.ok!==true)deny();
     return reply(200,{ok:true,data:{id:meta.id,mime:meta.mime,content:actual.content}});
    }
    if(["expense_proof_put","expense_proof_get"].includes(body.operation)){
     const input=body.input,put=body.operation==="expense_proof_put";
     if(!uuid.test(input.expense_id??"")||!uuid.test(input.proof_id??"")||put&&(typeof input.content!=="string"||input.content.length>2796204||!["application/pdf","image/jpeg","image/png"].includes(input.mime)))deny();
     const key={expense_id:input.expense_id,proof_id:input.proof_id},authorization=await bulk(put?"expense_proof_prepare":"expense_proof_get",key);
     if(authorization?.ok!==true)deny();const meta=authorization.data;
     const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(x=>x.toString(16).padStart(2,"0")).join("");
     const stored=await privateAttachment({action:put?"private_attachment_put":"private_attachment_get",body:{attachment_id:meta.id,content:input.content,mime:input.mime},account:{org_id:meta.org_id,id:meta.uploaded_by},membership:{id:"expense-proof-"+meta.expense_id},base,serviceKey,fetcher,reply,deny});
     if(!stored.ok)return stored;const actual=await stored.json();
     if(put){if(actual.stored!==true)deny();const bytes=Uint8Array.from(atob(input.content),x=>x.charCodeAt(0));const reg=await bulk("expense_proof_register",{event_id:meta.id,expense_id:meta.expense_id,mime:input.mime,byte_count:bytes.length,sha256:await sha(bytes)});if(reg?.ok!==true)deny();return reply(200,{ok:true,data:{id:meta.id}})}
     const bytes=Uint8Array.from(atob(actual.content),x=>x.charCodeAt(0));if(actual.mime!==meta.mime||bytes.length!==meta.byte_count||await sha(bytes)!==meta.sha256||(await bulk("expense_proof_get",key))?.ok!==true)deny();
     return reply(200,{ok:true,data:{id:meta.id,mime:meta.mime,content:actual.content}});
    }
    if(["proof_put","proof_get"].includes(body.operation)){
     const input=body.input,put=body.operation==="proof_put";
     if(!uuid.test(input.declaration_id??"")||!uuid.test(input.proof_id??"")||put&&(typeof input.content!=="string"||input.content.length>2796204||!["application/pdf","image/jpeg","image/png"].includes(input.mime)))deny();
     const key={declaration_id:input.declaration_id,proof_id:input.proof_id},authorization=await bulk(put?"proof_prepare":"proof_get",key);
     if(authorization?.ok!==true)deny();const meta=authorization.data;
     const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(x=>x.toString(16).padStart(2,"0")).join("");
     const stored=await privateAttachment({action:put?"private_attachment_put":"private_attachment_get",body:{attachment_id:meta.id,content:input.content,mime:input.mime},account:{org_id:meta.org_id,id:meta.uploaded_by},membership:{id:"proof-"+meta.declaration_id},base,serviceKey,fetcher,reply,deny});
     if(!stored.ok)return stored;const actual=await stored.json();
     if(put){if(actual.stored!==true)deny();const bytes=Uint8Array.from(atob(input.content),x=>x.charCodeAt(0));const reg=await bulk("proof_register",{event_id:meta.id,declaration_id:meta.declaration_id,mime:input.mime,byte_count:bytes.length,sha256:await sha(bytes)});if(reg?.ok!==true)deny();return reply(200,{ok:true,data:{id:meta.id}})}
     const bytes=Uint8Array.from(atob(actual.content),x=>x.charCodeAt(0));if(actual.mime!==meta.mime||bytes.length!==meta.byte_count||await sha(bytes)!==meta.sha256||(await bulk("proof_get",key))?.ok!==true)deny();
     return reply(200,{ok:true,data:{id:meta.id,mime:meta.mime,content:actual.content}});
    }
    if(body.operation==="contract_put"||body.operation==="contract_get"){
     const input=body.input;
     if(!uuid.test(input.contract_id??""))deny();
     const put=body.operation==="contract_put";
     if(put&&(!uuid.test(input.lease_id??"")||typeof input.content!=="string"||input.content.length>2796204||!["application/pdf","image/jpeg","image/png"].includes(input.mime)))deny();
     const authorization=await bulk(put?"contract_prepare":"contract_get",put?{lease_id:input.lease_id,contract_id:input.contract_id}:{contract_id:input.contract_id});
     if(authorization?.ok!==true)deny();
     const meta=authorization.data;
     const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(x=>x.toString(16).padStart(2,"0")).join("");
     const stored=await privateAttachment({action:put?"private_attachment_put":"private_attachment_get",body:{attachment_id:meta.id,content:input.content,mime:input.mime},account:{org_id:meta.org_id,id:meta.uploaded_by},membership:{id:"contract-"+meta.lease_id},base,serviceKey,fetcher,reply,deny});
     if(!stored.ok)return stored;
     const actual=await stored.json();
     if(put){
      if(actual.stored!==true)deny();const bytes=Uint8Array.from(atob(input.content),x=>x.charCodeAt(0));
      const reg=await bulk("contract_register",{event_id:meta.id,lease_id:meta.lease_id,mime:input.mime,byte_count:bytes.length,sha256:await sha(bytes)});
      if(reg?.ok!==true)deny();return reply(200,{ok:true,data:{id:meta.id}});
     }
     const bytes=Uint8Array.from(atob(actual.content),x=>x.charCodeAt(0));
     if(actual.mime!==meta.mime||bytes.length!==meta.byte_count||await sha(bytes)!==meta.sha256)deny();
     // Recheck revocation/membership after reading private bytes.
     if((await bulk("contract_get",{contract_id:meta.id}))?.ok!==true)deny();
     return reply(200,{ok:true,data:{id:meta.id,mime:meta.mime,content:actual.content}});
    }
    const advanced=["bulk_list","accounting_journal","declare_rent","decide_declaration","confirm_batch","draft_reminder","decide_reminder","prepare_reminder_share","save_renewal_reminder","queue_manual_reminder_email","queue_manual_receipt_email","revoke_journal_share","attest_external_reminder","record_rebill","contract_revoke","settle_rebill","publish_rent_reminder","read_rent_reminder","receive_advance","refund_advance","allocate_advance","record_lease_notice","close_lease","renew_lease","submit_lease_request","decide_lease_request"];
    const result=advanced.includes(body.operation)?await bulk(body.operation,body.input):await rpc("ly_property_workspace",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_operation:body.operation,p_input:body.input});
    if(!result)deny();return reply(result.ok===true?200:409,result);
   }
   if(privateActions.includes(action)){
    const {a,d}=await verified(bearer,installation);
    if(a.role_code!=="tenant"||a.password_change_required||a.reset_pending||(a.role_code!=="owner"&&(!a.discovery_completed||!a.tour_completed))||!uuid.test(body.membership_id??"")||!uuid.test(body.attachment_id??"")||body.organization_id!==undefined||body.member_id!==undefined)deny();
    const membership=await one("ly_auth_tenant_memberships?id=eq."+enc(body.membership_id)+"&tenant_id=eq."+enc(a.id)+"&state=eq.active");
    await one("ly_auth_sites?id=eq."+enc(membership.site_id)+"&org_id=eq."+enc(membership.landlord_org_id)+"&active=eq.true");
    await one("ly_auth_orgs?id=eq."+enc(membership.landlord_org_id)+"&active=eq.true");
    return await privateAttachment({action,body,account:a,membership,base,serviceKey,fetcher,reply,deny});
   }
   if(action==="sync_reminder_read"){
    const {a,d}=await verified(bearer,installation);
    if(!uuid.test(body.event_id??"")||typeof body.deadline!=="string"||!Number.isFinite(Date.parse(body.deadline)))deny();
    const receipt=await rpc("ly_sync_reminder_read",{p_actor:a.id,p_org:a.org_id,p_device:d.id,p_event:body.event_id,p_deadline:new Date(body.deadline).toISOString()});
    if(!receipt||receipt.event_id!==body.event_id)deny();return reply(200,receipt);
   }
   if(action==="billing_capture_credit"){
    const {a,d}=await verified(bearer,installation);
    if(a.role_code!=="support"||a.password_change_required||body.capture_source!=="sms_receiver"||!["mtn_momo","orange_money"].includes(body.channel)||typeof body.captured_at!=="string")deny();
    const channel=body.channel,sender=channel==="mtn_momo"?"MobileMoney":"OrangeMoney";
    if(body.sender_origin_id!==sender)deny();
    const capture=await one("ly_bill_beneficiary_device?device_id=eq."+enc(d.id)+"&session_id=eq."+enc(d.session_id)+"&channel=eq."+enc(channel)+"&active=eq.true");
    const captured=new Date(body.captured_at);if(!Number.isFinite(captured.getTime())||captured.getTime()>Date.now()+300000||captured.getTime()<Date.now()-86400000)deny();
    const proof=parseSubscriptionCredit(body.sms,channel,capture.destination,captured.toISOString());if(!proof)deny();
    const status=await rpc("ly_bill_ingest_credit",{p_device:d.id,p_actor:a.id,p_session:d.session_id,p_channel:channel,p_ref:proof.ref,p_destination:proof.destination,p_amount:proof.amount,p_payer:proof.payer,p_occurred:proof.occurredAt,p_captured:captured.toISOString(),p_sha:await hash(body.sms)});
    return reply(status==="denied"?409:200,{status});
   }
   if(action==="billing_referral_review"){
    const {a}=await verified(bearer,installation);
    const amr=claim(bearer,"amr");
    if(a.role_code!=="support"||a.password_change_required||a.reset_pending||(a.role_code!=="owner"&&(!a.discovery_completed||!a.tour_completed))||(await rest("ly_auth_operators?active=eq.true&account_id=eq."+enc(a.id))).length!==1||claim(bearer,"aal")!=="aal2"||!Array.isArray(amr)||!amr.some(x=>x.method==="totp"&&Number.isFinite(x.timestamp)&&x.timestamp>=Date.now()/1000-600&&x.timestamp<=Date.now()/1000+30))deny();
    const login=String(body.identifier??"").trim().toUpperCase();if(!idFormat.test(login))deny();
    const target=await one("ly_auth_accounts?login_id=eq."+enc(login)+"&role_code=eq.owner&select=id,org_id");
    const refs=await rest("ly_bill_referral?child_org=eq."+enc(target.org_id)+"&select=review_reason,invalidated_at,qualified_at,first_intent");
    const rewards=await rest("ly_bill_reward?parent_org=eq."+enc(target.org_id)+"&state=eq.review&select=wave,state,applied_at&order=wave.asc&limit=100");
    const r=refs[0];const state=!r?"none":r.invalidated_at?"invalidated":r.review_reason?"review":r.qualified_at?"qualified":"pending";
    await rest("ly_auth_audit",{method:"POST",body:{actor_id:a.id,target_id:target.id,action:"billing.referral.review.read"}});
    return reply(200,{state,reason:r?.review_reason??null,reward_reviews:rewards.map(x=>({wave:x.wave,applied:x.applied_at!==null}))});
   }
   if(action==="operator_sticker_status"){
    const {a}=await verified(bearer,installation),amr=claim(bearer,"amr");
    if(a.role_code!=="support"||a.password_change_required||a.reset_pending||!a.discovery_completed||!a.tour_completed||(await rest("ly_auth_operators?active=eq.true&account_id=eq."+enc(a.id))).length!==1||claim(bearer,"aal")!=="aal2"||!Array.isArray(amr)||!amr.some(x=>x.method==="totp"&&Number.isFinite(x.timestamp)&&x.timestamp>=Date.now()/1000-600&&x.timestamp<=Date.now()/1000+30))deny();
    const login=String(body.identifier??"").trim().toUpperCase();if(!idFormat.test(login))deny();
    if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:operator-sticker:"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
    const target=await one("ly_auth_accounts?login_id=eq."+enc(login)+"&role_code=eq.owner&active=eq.true&select=id,org_id,password_change_required,reset_pending");
    await one("ly_auth_orgs?id=eq."+enc(target.org_id)+"&active=eq.true");
    if(target.password_change_required||target.reset_pending)deny();
    const funding=await rest("ly_auth_sticker_funding?org_id=eq."+enc(target.org_id)+"&select=mode"),mode=funding[0]?.mode??"unconfirmed";
    const org=mode==="owner"?await one("ly_auth_orgs?id=eq."+enc(target.org_id)+"&select=name"):null;
    const rows=await rpc("ly_bill_active",{p_org:target.org_id})?await rest("ly_auth_landlord_qr?org_id=eq."+enc(target.org_id)+"&active=eq.true&select=code"):[];
    await rest("ly_auth_audit",{method:"POST",body:{actor_id:a.id,target_id:target.id,action:"landlord.qr.operator.read"}});
    return reply(200,{code:rows[0]?.code??null,funding_mode:mode,sticker_name:org?String(org.name).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").trim().slice(0,160):null});
   }
   if(action==="sticker_funding_set"){
    const {a}=await verified(bearer,installation);
    const amr=claim(bearer,"amr");if(a.role_code!=="support"||claim(bearer,"aal")!=="aal2"||!Array.isArray(amr)||!amr.some(x=>x.method==="totp"&&Number.isFinite(x.timestamp)&&x.timestamp>=Date.now()/1000-600&&x.timestamp<=Date.now()/1000+30))deny();
    const login=String(body.identifier??"").trim().toUpperCase(),mode=body.funding_mode,note=String(body.verification_note??"").trim();
    if(!idFormat.test(login)||!["owner","naxa"].includes(mode)||note.length<10||note.length>500)deny();
    if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:sticker-funding:"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
    if(!await rpc("ly_auth_sticker_funding_set",{p_actor:a.id,p_login:login,p_mode:mode,p_note:note}))deny();
    return reply(200,{saved:true});
   }
   if(["landlord_qr_status","landlord_qr_generate","landlord_qr_rotate","landlord_qr_revoke"].includes(action)){
    const {a}=await verified(bearer,installation);
    if(a.role_code!=="owner"||a.password_change_required||a.reset_pending||(a.role_code!=="owner"&&(!a.discovery_completed||!a.tour_completed)))deny();
    const funding=await rest("ly_auth_sticker_funding?org_id=eq."+enc(a.org_id)+"&select=mode");
    const mode=funding[0]?.mode??"unconfirmed";
    const org=mode==="owner"?await one("ly_auth_orgs?id=eq."+enc(a.org_id)+"&select=name"):null;
    const sticker={funding_mode:mode,sticker_name:org?String(org.name).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").trim().slice(0,160):null};
    if(action==="landlord_qr_status"){const rows=await rest("ly_auth_landlord_qr?org_id=eq."+enc(a.org_id)+"&active=eq.true&select=code");return reply(200,{code:rows[0]?.code??null,...sticker})}
    if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:"+action+":"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
    const c=await rpc("ly_auth_landlord_qr_change",{p_actor:a.id,p_action:action.slice("landlord_qr_".length)});
    if(!uuid.test(c??""))deny();return reply(200,{code:action==="landlord_qr_revoke"?null:c,...sticker});
   }
   if(["tenant_create","tenant_invite","tenant_membership_end","tenant_list","tenant_memberships","tenant_membership_accept","tenant_membership_decline"].includes(action)){
    const {a}=await verified(bearer,installation);
    if(a.password_change_required||a.reset_pending||(a.role_code!=="owner"&&(!a.discovery_completed||!a.tour_completed)))deny();
    const owner=a.role_code==="owner",tenant=a.role_code==="tenant";
    if(!owner&&!tenant)deny();
    if(owner&&!await rpc("ly_bill_core_active",{p_org:a.org_id})&&!await rpc("ly_bill_setup_open",{p_org:a.org_id}))deny();
    if(action==="tenant_list"||action==="tenant_memberships"){
     if(action==="tenant_list"&&!owner||action==="tenant_memberships"&&!tenant)deny();
     let focus=null;if(!owner&&body.landlord_code!==undefined){if(!uuid.test(body.landlord_code))deny();const found=await rest("ly_auth_landlord_qr?active=eq.true&code=eq."+enc(body.landlord_code)+"&select=org_id");if(found.length!==1)return reply(200,{memberships:[],focused:false});focus=found[0].org_id;}
     const rows=await rest("ly_auth_tenant_memberships?"+(owner?"landlord_org_id=eq."+enc(a.org_id):"tenant_id=eq."+enc(a.id))+(focus?"&landlord_org_id=eq."+enc(focus):"")+"&select=id,tenant_id,landlord_org_id,site_id,state,created_at&order=created_at.desc&limit=200");
     const result=[];
     for(const m of rows){
      const site=await one("ly_auth_sites?id=eq."+enc(m.site_id)+"&org_id=eq."+enc(m.landlord_org_id));
      if(owner){const t=await one("ly_auth_accounts?id=eq."+enc(m.tenant_id)+"&role_code=eq.tenant&select=login_id,display_name");result.push({id:m.id,login_id:t.login_id,display_name:m.state==="active"?t.display_name:null,site_name:site.name,state:m.state})}
      else{const org=await one("ly_auth_orgs?id=eq."+enc(m.landlord_org_id)+"&select=name");result.push({id:m.id,landlord_name:org.name,site_name:site.name,state:m.state})}
     }
     return reply(200,{memberships:result,...(body.landlord_code!==undefined&&!owner?{focused:result.length>0}:{})});
    }
    if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:"+action+":"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
    if(action.startsWith("tenant_membership_")){
     if(!uuid.test(body.membership_id??""))deny();
     const transition=action.slice("tenant_membership_".length);
     if(!await rpc("ly_auth_tenant_transition",{p_actor:a.id,p_membership:body.membership_id,p_action:transition}))deny();
     return reply(200,{changed:true});
    }
    if(!owner)deny();
    const site=body.site_id;if(!uuid.test(site??""))deny();
    await one("ly_auth_sites?active=eq.true&org_id=eq."+enc(a.org_id)+"&id=eq."+enc(site));
    if(action==="tenant_invite"){
     const login=String(body.identifier??"").trim().toUpperCase();if(!idFormat.test(login))deny();
     const membership=await rpc("ly_auth_tenant_invite",{p_actor:a.id,p_site:site,p_login:login});
     if(!uuid.test(membership??""))deny();
     return reply(200,{invited:true});
    }
    const name=String(body.display_name??"").trim();if(!name||name.length>120)deny();
    const id=crypto.randomUUID(),personal=crypto.randomUUID(),login="LY-"+id.replaceAll("-","").slice(0,12).toUpperCase(),alias="ly-"+id+"@example.invalid",password="Ly7!"+crypto.randomUUID()+crypto.randomUUID().slice(0,8);
    const u=await call("/auth/v1/admin/users",{method:"POST",body:{email:alias,password,email_confirm:true}});if(!uuid.test(u.id??""))deny();
    try{
     const membership=await rpc("ly_auth_tenant_bootstrap",{p_actor:a.id,p_site:site,p_org:personal,p_id:id,p_auth:u.id,p_login:login,p_alias:alias,p_name:name});
     if(!uuid.test(membership??""))deny();
     return reply(200,{login_id:login,temporary_password:password,require_password_change:true});
    }catch{await call("/auth/v1/admin/users/"+enc(u.id),{method:"DELETE"}).catch(()=>{});deny()}
   }
   if(billingActions.includes(action)){
    const {a}=await verified(bearer,installation);
    return await handleBillingAction({action,body,account:a,rpc,rest,reply,deny});
   }
   if(["complete_onboarding_step","provision_member","list_recovery_requests","complete_recovery"].includes(action)){
    const {a}=await verified(bearer,installation);if(a.password_change_required||a.reset_pending)deny();
    const locale=String(body.locale??a.locale);if(!["fr","en","ff-CM","ar"].includes(locale))deny();
    if(action==="complete_onboarding_step"){const step=body.step;if(!["discovery","tour"].includes(step)||step==="tour"&&!a.discovery_completed)deny();await rest("ly_auth_accounts?id=eq."+enc(a.id),{method:"PATCH",body:step==="discovery"?{discovery_completed:true}:{tour_completed:true}});return reply(200,{completed:true,step})}
    const operator=a.role_code==="support"&&(await rest("ly_auth_operators?active=eq.true&account_id=eq."+enc(a.id))).length===1&&claim(bearer,"aal")==="aal2"&&Array.isArray(claim(bearer,"amr"))&&claim(bearer,"amr").some(x=>x.method==="totp"&&Number.isFinite(x.timestamp)&&x.timestamp>=Date.now()/1000-600&&x.timestamp<=Date.now()/1000+30);
    if((a.role_code!=="owner"&&(!a.discovery_completed||!a.tour_completed))||!operator&&a.role_code!=="owner")deny();
    if(action==="provision_member"&&!operator&&(!Array.isArray(body.site_ids)||!body.site_ids.length))deny();
    if(action==="list_recovery_requests"){const rows=await rest("ly_auth_recovery?select=id,account_id,created_at,status&status=eq.pending");const visible=[];for(const row of rows){const target=await account(row.account_id).catch(()=>null);if(target&&target.id!==a.id&&(operator||target.org_id===a.org_id&&["manager","concierge","associate"].includes(target.role_code)))visible.push({id:row.id,login_id:target.login_id,display_name:target.display_name,created_at:row.created_at})}return reply(200,{requests:visible})}
    if(action==="complete_recovery"){if(!uuid.test(body.request_id??"")||typeof body.identity_check_note!=="string"||body.identity_check_note.trim().length<10||body.identity_check_note.length>500)deny();const attempt=crypto.randomUUID();const uid=await rpc("ly_auth_recovery_begin",{p_actor:a.id,p_request:body.request_id,p_attempt:attempt,p_note:body.identity_check_note.trim()});if(!uuid.test(uid??""))deny();const password="Ly7!"+crypto.randomUUID()+crypto.randomUUID().slice(0,8);try{await call("/auth/v1/admin/users/"+enc(uid),{method:"PUT",body:{password}});if(!await rpc("ly_auth_recovery_finish",{p_actor:a.id,p_request:body.request_id,p_attempt:attempt,p_success:true}))deny();return reply(200,{temporary_password:password,require_password_change:true})}catch{await rpc("ly_auth_recovery_finish",{p_actor:a.id,p_request:body.request_id,p_attempt:attempt,p_success:false}).catch(()=>{});deny()}}
    if(action==="provision_member"){const role=String(body.role_code??""),org=String(body.organization_id??""),name=String(body.display_name??"").trim();if(!uuid.test(org)||!name||name.length>120||!(operator?["owner","manager","concierge","publisher"].includes(role):org===a.org_id&&["manager","concierge","associate"].includes(role)))deny();await one("ly_auth_orgs?active=eq.true&id=eq."+enc(org));if(role==="associate"&&(a.role_code!=="owner"||!await rpc("ly_arch_associate_enabled",{p_org:org})))deny();const sites=Array.isArray(body.site_ids)?body.site_ids:[];if(sites.length>50||new Set(sites).size!==sites.length||sites.some(x=>!uuid.test(x)))deny();for(const site of sites)await one("ly_auth_sites?active=eq.true&org_id=eq."+enc(org)+"&id=eq."+enc(site));const id=crypto.randomUUID(),login="LY-"+id.replaceAll("-","").slice(0,12).toUpperCase(),alias="ly-"+id+"@example.invalid",password="Ly7!"+crypto.randomUUID()+crypto.randomUUID().slice(0,8);const u=await call("/auth/v1/admin/users",{method:"POST",body:{email:alias,password,email_confirm:true}});if(!uuid.test(u.id??""))deny();try{await rest("ly_auth_accounts",{method:"POST",body:{id,auth_user_id:u.id,login_id:login,auth_alias:alias,org_id:org,display_name:name,role_code:role,active:false}});if(sites.length)await rest("ly_auth_scopes",{method:"POST",body:sites.map(site_id=>({account_id:id,org_id:org,site_id}))});await rest("ly_auth_audit",{method:"POST",body:{actor_id:a.id,target_id:id,action:"provision.member"}});if(role==="associate"&&!await rpc("ly_arch_associate_enabled",{p_org:org}))deny();await rest("ly_auth_accounts?id=eq."+enc(id),{method:"PATCH",body:{active:true}});return reply(200,{login_id:login,temporary_password:password,require_password_change:true})}catch{await rest("ly_auth_accounts?id=eq."+enc(id),{method:"PATCH",body:{active:false}}).catch(()=>{});deny()}}
   }
   if(action==="login"||action==="request_recovery"){
    if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:installation:"+action+":"+installation)})||!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:"+action+":"+id.slice(0,80))}))return reply(429,{message:"Réessayez plus tard."});
    if(action==="request_recovery"){
     if(idFormat.test(id)){const rows=await rest("ly_auth_accounts?select=id&active=eq.true&login_id=eq."+enc(id));if(rows.length===1)await rest("ly_auth_recovery",{method:"POST",body:{account_id:rows[0].id,note:String(body.request_note??"").slice(0,500)}})}
     return reply(200,{accepted:true,message:"Demande reçue."});
    }
    if(!idFormat.test(id)||typeof body.password!=="string"||!body.password||body.password.length>256)deny();
    const a=await one("ly_auth_accounts?active=eq.true&login_id=eq."+enc(id));await account(a.id);
    await personalTenant(a);if(body.entry_token!==undefined&&body.entry_token!=="")deny();
    const g=await auth("token?grant_type=password",{email:a.auth_alias,password:body.password});
    if(g.user?.id!==a.auth_user_id)deny();const sid=claim(g.access_token,"session_id");if(!uuid.test(sid))deny();
    const rows=await rest("ly_auth_devices?on_conflict=account_id,installation_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=representation"},body:{account_id:a.id,installation_id:installation,session_id:sid,refresh_hash:await hash(g.refresh_token),remember_device:body.remember_device===true,revoked:false}});
    if(rows?.length!==1)deny();return reply(200,await payload(a,rows[0],g));
   }
   if(action==="refresh"){
    if(!validRefresh(body.refresh_token))deny();
    stage="refresh_claim";const reservation=await hash(crypto.randomUUID());const did=await rpc("ly_auth_claim_refresh",{p_hash:await hash(body.refresh_token),p_installation:installation,p_claim:reservation});if(!uuid.test(did))deny();
    const d=await one("ly_auth_devices?id=eq."+enc(did)+"&revoked=eq.false&refresh_hash=eq."+enc(reservation));const a=await account(d.account_id);await personalTenant(a);
    stage="refresh_gotrue";const g=await auth("token?grant_type=refresh_token",{refresh_token:body.refresh_token});if(g.user?.id!==a.auth_user_id||claim(g.access_token,"session_id")!==d.session_id)deny();
    stage="refresh_commit";const rows=await rest("ly_auth_devices?id=eq."+enc(did)+"&revoked=eq.false&refresh_hash=eq."+enc(reservation),{method:"PATCH",headers:{Prefer:"return=representation"},body:{refresh_hash:await hash(g.refresh_token)}});
    if(rows?.length!==1)deny();return reply(200,await payload(a,rows[0],g));
   }
   if(action==="verify_pin_reset"){
    const {a}=await verified(bearer,installation);
    if(a.password_change_required||a.reset_pending)deny();
    if(typeof body.current_password!=="string"||!body.current_password||body.current_password.length>256)deny();
    if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:pin-reset:"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
    const proof=await auth("token?grant_type=password",{email:a.auth_alias,password:body.current_password});
    if(proof.user?.id!==a.auth_user_id||claim(proof.access_token,"session_id")===claim(bearer,"session_id"))deny();
    await auth("logout?scope=local",undefined,proof.access_token);
    await verified(bearer,installation);
    return reply(200,{verified:true});
   }
   if(action==="logout"){
    const {d}=await verified(bearer,installation);
    await rest("ly_auth_devices?id=eq."+enc(d.id),{method:"PATCH",body:{revoked:true,remember_device:false}});
    await auth("logout?scope=local",undefined,bearer);return reply(200,{signed_out:true});
   }
   if(action==="change_password"){
    const {a,d}=await verified(bearer,installation);
    if(typeof body.new_password!=="string"||body.new_password.length<10||body.new_password.length>256||typeof body.current_password!=="string"||!body.current_password||body.current_password.length>256||typeof body.refresh_token!=="string"||await hash(body.refresh_token)!==d.refresh_hash)deny();
    if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:change:"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
    const proof=await auth("token?grant_type=password",{email:a.auth_alias,password:body.current_password});if(proof.user?.id!==a.auth_user_id)deny();
    await auth("logout?scope=local",undefined,proof.access_token);
    await auth("user",{password:body.new_password},bearer,"PUT");
    await rest("ly_auth_accounts?id=eq."+enc(a.id),{method:"PATCH",body:{password_change_required:false}});
    // Re-authenticate and issue a new session after password change, never reuse the pre-change token.
    const g=await auth("token?grant_type=password",{email:a.auth_alias,password:body.new_password});if(g.user?.id!==a.auth_user_id)deny();
    const sid=claim(g.access_token,"session_id");if(!uuid.test(sid))deny();
    const rows=await rest("ly_auth_devices?id=eq."+enc(d.id)+"&revoked=eq.false&session_id=eq."+enc(d.session_id),{method:"PATCH",headers:{Prefer:"return=representation"},body:{session_id:sid,refresh_hash:await hash(g.refresh_token)}});
    if(rows?.length!==1)deny();return reply(200,await payload({...a,password_change_required:false},rows[0],g));
   }
   return reply(400,{message:"Requête refusée."});
  }catch(e){diagnostic(stage);if(e instanceof Error&&e.message==="AUTH_UPSTREAM_UNAVAILABLE")return reply(503,{message:"Authentification temporairement indisponible. Réessayez."});return reply(401,{message:"Identifiant ou mot de passe incorrect, ou session expirée."})}
 };
}
