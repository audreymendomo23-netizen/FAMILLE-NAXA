import {billingAmount,billingVersion} from "./billing-catalogue.mjs";
import {verifyMarketChallenge} from "./market-ai-antibot.mjs";
import {signMarket} from "./market-ai-proof.mjs";
// LOYABLE same-origin browser session boundary; no credentials/tokens in JS or localStorage.
const names={access:"__Host-ly-access",refresh:"__Host-ly-refresh",device:"__Host-ly-device",remember:"__Host-ly-remember"};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function cookies(req){const m=new Map();for(const part of (req.headers.get("cookie")??"").split(";")){const p=part.indexOf("=");if(p<0)continue;try{m.set(part.slice(0,p).trim(),decodeURIComponent(part.slice(p+1)))}catch{}}return m}
function set(h,name,value,maxAge){h.append("Set-Cookie",name+"="+encodeURIComponent(value)+"; Path=/; Secure; HttpOnly; SameSite=Strict"+(maxAge===undefined?"":"; Max-Age="+maxAge))}
const clear=h=>{for(const name of Object.values(names))set(h,name,"",0)};
const reply=(status,body,h=new Headers())=>{h.set("Content-Type","application/json");h.set("Cache-Control","no-store");return new Response(JSON.stringify(body),{status,headers:h})};
export async function handleBrowserSession(req,{endpoint,publicKey,marketAiSecret="",marketChallengeRequired=false,marketChallengeSecret="",challengeFetcher=fetch,fetcher=fetch,diagnostic=()=>{}}){
 const report=(stage,status)=>{try{diagnostic(stage,status)}catch{}};
 const url=new URL(req.url);const action=url.pathname.split("/").pop();
 if(req.method!=="POST"||req.headers.get("origin")!==url.origin||req.headers.get("sec-fetch-site")==="cross-site"||!["activation_begin","activation_complete","login","refresh","logout","request_recovery","change_password","complete_onboarding_step","provision_member","list_recovery_requests","complete_recovery","billing_status","billing_enable_free","billing_create_intent","billing_referral_code","billing_attach_referral","billing_declare_credit","billing_reminder_read","operator_mfa_setup","operator_mfa_verify","provision_owner","tenant_create","tenant_invite","tenant_membership_end","tenant_list","tenant_memberships","tenant_membership_accept","tenant_membership_decline","landlord_qr_status","landlord_qr_generate","landlord_qr_rotate","landlord_qr_revoke","sticker_funding_set","operator_sticker_status","billing_referral_review","sync_reminder_read","property_workspace","property_receipt","property_receipt_list","property_journal_share_read","n5_marketplace_public","n5_marketplace_detail","n6_market_proposal","n6_public_photo","n6_market_ai"].includes(action))return reply(403,{message:"Requête refusée."});
 let body;try{const raw=await req.text();if(raw.length>7*1024*1024)throw Error();body=JSON.parse(raw);const archive=action==="property_workspace"&&["n6_backup_media_restore","n6_backup_business_preview","n6_backup_business_restore","n6_backup_n4_restore"].includes(body.operation);if(raw.length>3*1024*1024&&!archive)throw Error();if(raw.length>8192&&!archive&&!(action==="property_workspace"&&["contract_put","proof_put","unit_photo_put","expense_proof_put","n6_attachment_put","n6_rtc_signal","owner_profile_put","tenant_profile_put"].includes(body.operation)))throw Error();if(body.app_code!=="loyable"||body.action!==action)throw Error()}catch{return reply(400,{message:"Requête refusée."})}
 let api;try{api=new URL(endpoint);if(api.protocol!=="https:"||api.username||api.password||api.search||api.hash||!publicKey)throw Error()}catch{report("config");return reply(503,{message:"Service indisponible."})}
 const c=cookies(req),headers=new Headers(),isLogin=action==="login",remember=isLogin?body.remember_device===true:c.get(names.remember)==="yes";
 let installation=c.get(names.device);if(!uuid.test(installation??""))installation=crypto.randomUUID();
 // The upstream device flag enables rotation. Browser persistence remains an
 // independent cookie lifetime choice (session-only when unchecked).
 const input={app_code:"loyable",action,device:{installation_id:installation,platform:"web",label:"Web"},remember_device:isLogin?true:remember};
 if(isLogin||action==="request_recovery"){input.identifier=String(body.identifier??"");if(isLogin){input.password=String(body.password??"")}else input.request_note=String(body.request_note??"").slice(0,500)}
 if(action==="activation_begin"){
  if(typeof body.identifier!=="string"||!/^LY-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(body.identifier)||body.identifier.length<5||body.identifier.length>49||typeof body.code!=="string"||!/^\d{6}$/.test(body.code))return reply(400,{ok:false,error:"ACTIVATION_DENIED"});
  input.identifier=body.identifier;input.code=body.code;
 }
 if(action==="activation_complete"){
  const f=body.fields;
  if(typeof body.ticket!=="string"||!(/^[a-f0-9]{64}$/).test(body.ticket)||!f||Object.keys(f).sort().join(",")!=="confirmation,identifier,password"||typeof f.identifier!=="string"||typeof f.password!=="string"||typeof f.confirmation!=="string"||f.password.length>128||f.confirmation.length>128)return reply(400,{ok:false,error:"ACTIVATION_DENIED"});
  input.ticket=body.ticket;input.fields=f;
 }
 if(action==="refresh"){if(!["yes","no"].includes(c.get(names.remember))||!uuid.test(c.get(names.device)??"")||!c.get(names.refresh))return reply(401,{message:"Session expirée."});input.refresh_token=c.get(names.refresh)}
 if(action==="change_password"){input.current_password=String(body.current_password??"");input.new_password=String(body.new_password??"");input.refresh_token=c.get(names.refresh)??""}
 const scoped=["change_password","logout","complete_onboarding_step","provision_member","list_recovery_requests","complete_recovery","billing_status","billing_enable_free","billing_create_intent","billing_referral_code","billing_attach_referral","billing_declare_credit","billing_reminder_read","operator_mfa_setup","operator_mfa_verify","provision_owner","tenant_create","tenant_invite","tenant_membership_end","tenant_list","tenant_memberships","tenant_membership_accept","tenant_membership_decline","landlord_qr_status","landlord_qr_generate","landlord_qr_rotate","landlord_qr_revoke","sticker_funding_set","operator_sticker_status","billing_referral_review","sync_reminder_read","property_workspace","property_receipt","property_receipt_list"].includes(action);if(action==="complete_onboarding_step")input.step=body.step;
 if(action==="provision_member"){input.role_code=body.role_code;input.organization_id=body.organization_id;input.display_name=body.display_name;input.site_ids=body.site_ids}
 if(action==="complete_recovery"){input.request_id=body.request_id;input.identity_check_note=body.identity_check_note}
 if(action==="billing_create_intent"){input.request_id=body.request_id;input.cadence=body.cadence;input.channel=body.channel;if(body.plan!==undefined){if(!["access","premium"].includes(body.plan))return reply(400,{message:"Formule invalide."});input.plan=body.plan}}
 if(action==="billing_attach_referral")input.code=body.code;
 if(action==="billing_reminder_read")input.deadline=body.deadline;
 if(action==="billing_declare_credit"){input.intent_id=body.intent_id;input.reference=body.reference;input.payer=body.payer;input.occurred_at=body.occurred_at;}
 if(action==="operator_mfa_verify"){input.factor_id=body.factor_id;input.code=body.code}
 if(action==="billing_referral_review"||action==="operator_sticker_status")input.identifier=body.identifier;
 if(action==="property_journal_share_read"){if(typeof body.token!=="string"||!(/^[a-f0-9]{64}$/).test(body.token))return reply(400,{message:"Requête refusée."});input.token=body.token}
 if(action==="property_receipt_list")input.offset=body.offset;
 if(action==="property_receipt")input.lookup_id=body.lookup_id;
 if(action==="property_workspace"){input.operation=body.operation;input.input=body.input}
 if(action==="n6_market_ai"){try{if(!body.input||typeof body.input.message!=="string"||body.input.message.length>500)return reply(400,{message:"Requête refusée."});const {challenge_token,...chat}=body.input;if(marketChallengeRequired&&!marketChallengeSecret)return reply(503,{message:"Assistant indisponible."});if(marketChallengeRequired&&!await verifyMarketChallenge({secret:marketChallengeSecret,token:challenge_token,hostname:url.hostname,fetcher:challengeFetcher}))return reply(200,{ok:true,data:{intent:"challenge",rows:[],partial:false}});input.input=chat;input.market_proof=await signMarket(marketAiSecret,req.headers.get("cf-connecting-ip"),chat)}catch{return reply(503,{message:"Assistant indisponible."})}}
 if(action==="n5_marketplace_public"||action==="n5_marketplace_detail"||action==="n6_market_proposal"||action==="n6_public_photo")input.input=body.input;
 if(action==="sync_reminder_read"){input.event_id=body.event_id;input.deadline=body.deadline}
 if(action==="sticker_funding_set"){input.identifier=body.identifier;input.funding_mode=body.funding_mode;input.verification_note=body.verification_note}
 if(action==="provision_owner"){input.organization_name=body.organization_name;input.display_name=body.display_name;input.identity_check_note=body.identity_check_note}
 if(action==="tenant_create"){input.display_name=body.display_name;input.site_id=body.site_id}
 if(action==="tenant_invite"){input.identifier=body.identifier;input.site_id=body.site_id}
 if(action==="tenant_memberships"&&body.landlord_code!==undefined)input.landlord_code=body.landlord_code;
 if(["tenant_membership_end","tenant_membership_accept","tenant_membership_decline"].includes(action))input.membership_id=body.membership_id;
 const bearer=scoped?c.get(names.access):undefined;
 if(scoped&&!bearer){if(action==="logout")clear(headers);return reply(401,{message:"Session expirée."},headers)}
 let stage="upstream_fetch";
 try{
  const encoded=JSON.stringify(input);if(encoded.length>7*1024*1024)return reply(400,{message:"Requête refusée."},headers);
  // POST is not cacheable by default. Explicit headers keep credentials and session replies out of caches,
  // without RequestInit.cache (unsupported by older Cloudflare compatibility dates).
  const authorization=bearer??(publicKey.startsWith("sb_publishable_")?undefined:publicKey);
  const upstream=await fetcher(api,{method:"POST",headers:{apikey:publicKey,...(authorization?{Authorization:"Bearer "+authorization}:{}),"Content-Type":"application/json","Cache-Control":"no-store"},body:encoded,redirect:"error"});
  stage="upstream_response";
  if(!upstream.ok)report("upstream_status",upstream.status);
  if(action==="logout"){clear(headers);return reply(upstream.ok?200:401,{signed_out:upstream.ok},headers)}
  if(!upstream.ok){if(action==="refresh"&&(upstream.status===401||upstream.status===403))clear(headers);return reply(upstream.status===429?429:upstream.status===401||upstream.status===403?401:upstream.status===409&&["property_workspace","tenant_create"].includes(action)?409:503,{message:"Demande non aboutie."},headers)}
  const j=await upstream.json();
  if(action==="activation_begin"||action==="activation_complete"){
   const validId=x=>typeof x==="string"&&x.length>=5&&x.length<=49&&/^LY-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(x);
   if(j.ok!==true)return reply(200,{ok:false,error:["IDENTIFIER_UNAVAILABLE","PASSWORD_REJECTED","ACTIVATION_REVIEW_REQUIRED"].includes(j.error)?j.error:"ACTIVATION_DENIED"});
   if(!validId(j.identifier))throw Error("invalid activation");
   if(action==="activation_begin"){
    if(typeof j.ticket!=="string"||!(/^[a-f0-9]{64}$/).test(j.ticket)||!Number.isInteger(j.expiresIn)||j.expiresIn<1||j.expiresIn>300)throw Error("invalid ticket");
    set(headers,names.device,installation);
    return reply(200,{ok:true,identifier:j.identifier,ticket:j.ticket,expiresIn:j.expiresIn},headers);
   }
   return reply(200,{ok:true,identifier:j.identifier},headers);
  }
  if(action==="request_recovery")return reply(j.accepted===true?200:503,{accepted:j.accepted===true});


  if(action==="complete_onboarding_step")return reply(j.completed===true&&j.step===input.step?200:503,{completed:j.completed===true,step:j.step});
  if(action==="list_recovery_requests"){if(!Array.isArray(j.requests)||j.requests.some(r=>!uuid.test(r.id??"")||typeof r.login_id!=="string"||!/^LY-[A-Z0-9]{4,12}$/.test(r.login_id)||typeof r.display_name!=="string"||typeof r.created_at!=="string"))throw Error("invalid recovery list");return reply(200,{requests:j.requests.map(r=>({id:r.id,login_id:r.login_id,display_name:r.display_name,created_at:r.created_at}))})}
  if(action==="provision_member"||action==="complete_recovery"){if(j.require_password_change!==true||typeof j.temporary_password!=="string"||j.temporary_password.length<10||j.temporary_password.length>256||action==="provision_member"&&!/^LY-[A-Z0-9]{4,12}$/.test(j.login_id??""))throw Error("invalid credential");return reply(200,{temporary_password:j.temporary_password,require_password_change:true,...(action==="provision_member"?{login_id:j.login_id}:{})})}
  if(action==="billing_enable_free"){if(j.activated!==true)throw Error("invalid activation");return reply(200,{activated:true})}
  if(action==="billing_status"){
   if(typeof j.configured!=="boolean"||typeof j.active!=="boolean")throw Error("invalid billing");
   const freeFields=j.free_available!==undefined||j.free_active!==undefined;
   if(freeFields&&(typeof j.free_available!=="boolean"||typeof j.free_active!=="boolean"||j.free_active&&j.active))throw Error("invalid Free status");
   const free=freeFields?{free_available:j.free_available,free_active:j.free_active,management_active:j.active||j.free_active}:{};
   if(!j.configured){if(j.active||j.free_active)throw Error("invalid configuration");return reply(200,{configured:false,active:false,setup_open:j.setup_open===true,...free})}
   const versioned=j.catalogue_version==="marginal-v1",plan=versioned?j.paid_plan:"legacy";
   if(!Number.isSafeInteger(j.rooms)||j.rooms<0||billingVersion(plan)===null||j.monthly_amount!==billingAmount(plan,j.rooms)||!(j.annual_amount===null||j.annual_amount===billingAmount(plan,j.rooms,"annual"))||!Array.isArray(j.history)||!j.referrals||!Array.isArray(j.referrals.rewards)||!Array.isArray(j.referrals.members)||!Array.isArray(j.reminders))throw Error("invalid billing");
   let catalogue={};if(versioned){const quotes={};for(const tier of ["access","premium"]){const x=j.plan_quotes?.[tier];if(!x||x.monthly!==billingAmount(tier,j.rooms)||!(x.annual===null||x.annual===billingAmount(tier,j.rooms,"annual")))throw Error("invalid catalogue quote");quotes[tier]={monthly:x.monthly,annual:x.annual}}catalogue={catalogue_version:"marginal-v1",paid_plan:plan,plan_quotes:quotes}}
   return reply(200,{configured:true,active:j.active,setup_open:j.setup_open===true,rooms:j.rooms,paid_rooms:j.paid_rooms,monthly_amount:j.monthly_amount,annual_amount:j.annual_amount,valid_until:j.valid_until,cadence:j.cadence,suspended:j.suspended,...free,...catalogue,history:j.history.map(x=>({starts_at:x.starts_at,ends_at:x.ends_at,rooms:x.rooms,amount:x.amount})),referrals:{attached:j.referrals.attached,qualified:j.referrals.qualified,progress:j.referrals.progress,members:j.referrals.members.map(x=>({name:x.name,attached_at:x.attached_at,qualified_at:x.qualified_at,cadence:x.cadence,state:x.state})),rewards:j.referrals.rewards.map(x=>({wave:x.wave,state:x.state,earned_at:x.earned_at,applied_at:x.applied_at}))},reminders:j.reminders.map(x=>({deadline:x.deadline,rooms:x.rooms,amount:x.amount,state:x.state}))});
  }
  if(action==="billing_create_intent"){
   const i=j.intent,plan=i?.plan??"legacy",version=billingVersion(plan);
   if(!i||!uuid.test(i.id??"")||!Number.isSafeInteger(i.rooms)||i.rooms<1||!version||i.tariff_version!==undefined&&i.tariff_version!==version||plan!=="legacy"&&i.tariff_version!==version||input.plan!==undefined&&input.plan!==plan||i.unit_price!==(plan==="access"?500:1000)||!["monthly","annual"].includes(i.cadence)||i.amount!==billingAmount(plan,i.rooms,i.cadence)||!["mtn_momo","orange_money"].includes(i.channel)||!["pending","confirmed","cancelled","refunded"].includes(i.status))throw Error("invalid intent");
   return reply(200,{intent:{id:i.id,rooms:i.rooms,unit_price:i.unit_price,cadence:i.cadence,amount:i.amount,channel:i.channel,status:i.status,...(i.plan!==undefined?{plan,tariff_version:version}:{})}});
  }
  if(action==="billing_referral_code"){if(typeof j.active!=="boolean"||j.active&&!/^LYR-[A-F0-9]{24}$/.test(j.code??""))throw Error("invalid referral");return reply(200,{active:j.active,code:j.active?j.code:null})}
  if(action==="billing_reminder_read")return reply(j.read===true?200:409,{read:j.read===true});
  if(action==="billing_attach_referral")return reply(j.attached===true?200:409,{attached:j.attached===true});
  if(action==="billing_declare_credit"){if(!["pending","confirmed"].includes(j.status))throw Error("invalid declaration");return reply(200,{status:j.status})}
  if(action==="operator_mfa_setup"){
   if(typeof j.enrollment_required!=="boolean"||!Array.isArray(j.factors)||!j.factors.length||j.factors.some(f=>!uuid.test(f.id??""))||j.enrollment_required&&(typeof j.secret!=="string"||!/^[A-Z2-7]+=*$/i.test(j.secret)))throw Error("invalid MFA setup");
   return reply(200,{enrollment_required:j.enrollment_required,factors:j.factors.map(f=>({id:f.id})),...(j.enrollment_required?{secret:j.secret}:{})});
  }
  if(action==="provision_owner"){if(j.require_password_change!==true||typeof j.temporary_password!=="string"||j.temporary_password.length<10||j.temporary_password.length>256||!/^LY-[A-Z0-9]{4,12}$/.test(j.login_id??""))throw Error("invalid credential");return reply(200,{login_id:j.login_id,temporary_password:j.temporary_password,require_password_change:true})}
  if(action==="billing_referral_review"){if(!["none","pending","review","qualified","invalidated"].includes(j.state)||!(j.reason===null||["duplicate_name","duplicate_payer"].includes(j.reason))||!Array.isArray(j.reward_reviews)||j.reward_reviews.some(x=>!Number.isSafeInteger(x.wave)||x.wave<1||typeof x.applied!=="boolean"))throw Error("invalid review");return reply(200,{state:j.state,reason:j.reason,reward_reviews:j.reward_reviews.map(x=>({wave:x.wave,applied:x.applied}))})}
  if(action==="property_journal_share_read"){if(!j.journal||!Array.isArray(j.journal.rows)||j.journal.rows.length>10000)throw Error("invalid journal");return reply(200,{journal:j.journal})}
  if(action==="property_receipt_list"){if(!Array.isArray(j.documents)||j.documents.length>50)throw Error("invalid archive list");return reply(200,{documents:j.documents})}
  if(action==="property_receipt"){if(j.receipt?.lookup_id!==input.lookup_id||j.receipt.template_version!==1)throw Error("invalid receipt");return reply(200,{receipt:j.receipt})}
  if(action==="property_workspace"||action==="n5_marketplace_public"||action==="n5_marketplace_detail"||action==="n6_market_proposal"||action==="n6_public_photo"||action==="n6_market_ai"){if(j.ok!==true||typeof j.data!=="object")throw Error("invalid property response");if(!scoped&&!c.get(names.device))set(headers,names.device,installation,86400);return reply(200,{ok:true,data:j.data},headers)}
  if(action==="sync_reminder_read"){if(j.app_id!=="LOYABLE"||j.event_id!==input.event_id||!uuid.test(j.organization_id??"")||!uuid.test(j.member_id??"")||!uuid.test(j.device_id??"")||!["acknowledged","rejected","conflict"].includes(j.state))throw Error("invalid receipt");return reply(200,{app_id:j.app_id,event_id:j.event_id,organization_id:j.organization_id,member_id:j.member_id,device_id:j.device_id,state:j.state})}
  if(action==="sticker_funding_set"){if(j.saved!==true)throw Error("not saved");return reply(200,{saved:true})}
  if(["landlord_qr_status","landlord_qr_generate","landlord_qr_rotate","landlord_qr_revoke","operator_sticker_status"].includes(action)){if(j.code!==null&&!uuid.test(j.code??""))throw Error("invalid qr");if(!["owner","naxa","unconfirmed"].includes(j.funding_mode)||j.funding_mode==="owner"&&(typeof j.sticker_name!=="string"||!j.sticker_name.trim()||j.sticker_name.length>160)||j.funding_mode!=="owner"&&j.sticker_name!==null)throw Error("invalid sticker funding");return reply(200,{code:j.code,funding_mode:j.funding_mode,sticker_name:j.sticker_name})}
  if(action==="tenant_list"||action==="tenant_memberships"){
   const owner=action==="tenant_list";if(!Array.isArray(j.memberships)||j.memberships.some(m=>!uuid.test(m.id??"")||typeof m.site_name!=="string"||!["pending","active","declined","ended"].includes(m.state)||owner&&(!/^LY-[A-Z0-9]{4,12}$/.test(m.login_id??"")||m.display_name!==null&&typeof m.display_name!=="string")||!owner&&typeof m.landlord_name!=="string"))throw Error("invalid memberships");
   return reply(200,{memberships:j.memberships.map(m=>({id:m.id,site_name:m.site_name,state:m.state,...(owner?{login_id:m.login_id,display_name:m.display_name}:{landlord_name:m.landlord_name})})),...(typeof j.focused==="boolean"?{focused:j.focused}:{})});
  }
  if(action==="tenant_create"){if(!/^LY-[A-Z0-9]{4,12}$/.test(j.login_id??"")||typeof j.temporary_password!=="string"||j.temporary_password.length<10||j.temporary_password.length>256||j.require_password_change!==true)throw Error("invalid tenant account");return reply(200,{login_id:j.login_id,temporary_password:j.temporary_password,require_password_change:true})}
  if(action==="tenant_invite")return reply(j.invited===true?200:503,{invited:j.invited===true});
  if(["tenant_membership_end","tenant_membership_accept","tenant_membership_decline"].includes(action))return reply(j.changed===true?200:503,{changed:j.changed===true});
  const a=j.account;
  if(j.app_code!=="loyable"||typeof j.access_token!=="string"||j.access_token.length<20||j.access_token.length>3000||typeof j.refresh_token!=="string"||j.refresh_token.length===0||j.refresh_token.length>3000||/\s/.test(j.refresh_token)||!Number.isSafeInteger(j.expires_in)||j.expires_in<1||j.expires_in>86400||typeof j.device_id!=="string"||typeof j.require_password_change!=="boolean"||!a||!["owner","manager","concierge","associate","tenant","publisher","support"].includes(a.role_code)||typeof a.member_id!=="string"||typeof a.organization_id!=="string"||!Array.isArray(a.active_site_ids)||!a.active_site_ids.every(x=>typeof x==="string"))throw Error("invalid response");
  // Non-persistent browser sessions use only session cookies; reload is not logout.
  set(headers,names.access,j.access_token,remember?j.expires_in:undefined);
  set(headers,names.refresh,j.refresh_token,remember?30*86400:undefined);
  set(headers,names.device,installation,remember?30*86400:undefined);
  set(headers,names.remember,remember?"yes":"no",remember?30*86400:undefined);
  return reply(200,{app_code:"loyable",device_id:j.device_id,expires_in:j.expires_in,require_password_change:j.require_password_change,account:{member_id:a.member_id,organization_id:a.organization_id,role_code:a.role_code,...(a.role_code==="owner"&&typeof a.display_name==="string"&&a.display_name.trim()&&a.display_name.length<=120?{display_name:a.display_name.trim()}:{}),default_locale:["fr","en","ff-CM","ar"].includes(a.default_locale)?a.default_locale:"fr",discovery_completed:a.discovery_completed===true,tour_completed:a.tour_completed===true,active_site_ids:a.active_site_ids,active_sites:Array.isArray(a.active_sites)?a.active_sites.filter(s=>a.active_site_ids.includes(s.id)&&typeof s.name==="string").map(s=>({id:s.id,name:s.name})):[],accepted_legal_documents:Array.isArray(a.accepted_legal_documents)?a.accepted_legal_documents.filter(x=>typeof x==="string"):[]}},headers)
 }catch{report(stage);if(action==="logout")clear(headers);return reply(503,{message:"Service indisponible."},headers)}
}
