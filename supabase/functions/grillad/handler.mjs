import {activationActions,handleActivationAction} from './identity-v2-candidate/http-routes.mjs';
import {rotateFirstUse} from './first-use.mjs';
import {delegateEmployee,employeeTypes,validateDelegation} from './employee-delegation.mjs';
import {resolveReadableLogin,readableLogin,validReadableRequest} from './readable-login.mjs';
import {start as startDrive} from '../grillad-drive/worker.mjs';
// Dedicated GRILLAD gateway, adapted from the family accounting bearer/RPC pattern.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const date=/^\d{4}-\d{2}-\d{2}$/;
// Routes preserved from the native branch but absent from hosted V22. The deployed entrypoint must opt in explicitly.
const extendedRoutes=new Set(["signup_internal","naxa_exchange","central_overview","referral","support_call","support_thread","support_list","support_open","drive_begin","drive_control","backup_export","backup_preferences"]);
const actions=new Set(['add_item','prepare','sell','sell_basket','reconcile_mobile','cancel_sale','cancel_basket','open_cash','close_cash','expense','target','change_price','change_cost','set_item_active','adjust_stock','cancel_expense','set_network_mode','set_service_hours','attendance_request','attendance_decide','set_cost_composition','create_site','set_team_assignment','dimension_target','set_site_enabled','missing_departure_request','missing_departure_decide','schedule_service_hours','employee_request','renewal_request','central_request_cancel','cash_recount_request','cash_recount_decide','record_purchase','cancel_purchase','missing_arrival_request','missing_arrival_decide','set_attendance_policy','connect_item_set','connect_link_set']);
export async function handle(request,env,fetcher=fetch){
 const origin=request.headers.get('origin');const allowed=env.origins||[];
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type'};
 if(origin&&allowed.includes(origin))headers['Access-Control-Allow-Origin']=origin;
 const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!allowed.includes(origin))return reply(403,{error:'ORIGIN_DENIED'});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return reply(405,{error:'METHOD'});
 const base=(env.url||'').replace(/\/$/,'');if(!/^https?:\/\/[^/]+$/.test(base)||!env.key)return reply(503,{error:'NOT_CONFIGURED'});
 let body;try{const raw=await request.text();if(raw.length>700000)return reply(413,{error:'TOO_LARGE'});body=JSON.parse(raw);if(!body||typeof body!=='object'||Array.isArray(body))throw Error()}catch{return reply(400,{error:'INVALID_BODY'})}
 const bearer=request.headers.get('authorization')||'';
 // The production entrypoint always passes an explicit array. In-process legacy test callers keep their existing contract.
 const extensionAllowed=action=>env.extendedRoutes===undefined||Array.isArray(env.extendedRoutes)&&env.extendedRoutes.includes(action);
 if(body.action==='signup_internal'||body.action==='naxa_exchange')return reply(403,{error:'CENTRAL_PROVISION_REQUIRED'});
 if(extendedRoutes.has(body.action)&&!extensionAllowed(body.action))return reply(403,{error:'FEATURE_UNAVAILABLE'});
 async function post(path,data,token=env.key,apiKey=token===env.service?env.service:env.key){
  const r=await fetcher(base+path,{method:'POST',headers:{apikey:apiKey,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(15000)});
  const result=await r.json().catch(()=>null);
  return {status:r.status,ok:r.ok,result};
 }
 function upstream(x){return x.ok?reply(200,{result:x.result}):reply(x.status===401?401:x.status===403||x.result?.code==='42501'?403:x.status===429?429:x.status>=500?503:400,{error:x.result?.code==='42501'?'ACCESS_DENIED':'OPERATION_REFUSED'});}
 try{
  if(activationActions.has(body.action)){
   const out=await handleActivationAction(body,env.identityV2Service,{trustedNetworkKey:env.identityV2NetworkKey});
   return reply(out.status,out.body);
  }
  // Close only the newly created/rotated session, never other devices or the user's other applications.
  async function closeDeniedSession(token){
   if(typeof token!=='string'||!token)return;
   const r=await fetcher(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:env.key,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw Error('DENIED_SESSION_CLOSE');
  }
  async function workspaceFor(token){
   const w=await post('/rest/v1/rpc/grillad_workspace',{},token);
   if(!w.ok||!Array.isArray(w.result))return null;
   if(w.result.length)return {sites:w.result,renewal_only:false};
   const b=await post('/rest/v1/rpc/grillad_renewal_workspace',{},token);
   return b.ok&&Array.isArray(b.result)&&b.result.length?{sites:b.result,renewal_only:true}:null;
  }
  // Optional native alias resolution. Known aliases use the same internal login and limiter as historical identifiers.
  if(['first_use','login','recovery'].includes(body.action)&&env.readableLoginEnabled===true&&env.service){
   if(body.action==='first_use'&&env.firstUseEnabled!==true)return reply(503,{error:'FIRST_USE_NOT_CONFIGURED'});
   if(readableLogin(body.phone)&&!validReadableRequest(body))return reply(400,{error:body.action==='first_use'?'INVALID_FIRST_USE':body.request!=null||body.invite!=null?'INVALID_INVITATION':'INVALID_LOGIN'});
   const resolved=await resolveReadableLogin(body.phone,true,async(p_app,p_login)=>{
    const x=await post('/rest/v1/rpc/naxa_control_resolve_client_login_alias',{p_app,p_login},env.service,env.service);
    if(!x.ok)throw Error('ALIAS_RESOLUTION_UNAVAILABLE');return x.result;
   });
   if(resolved.kind==='resolved')body.phone=resolved.native;
   if(resolved.kind==='unknown'){
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('grillad:readable:'+resolved.canonical));
    const p_hash=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
    const r=await post('/rest/v1/rpc/grillad_auth_begin',{p_hash,p_recovery:body.action==='recovery'},env.service,env.service);
    if(body.action==='recovery')return reply(200,{result:{received:true}});
    if(!r.ok||r.result!==true)return reply(429,{error:'TEMPORARILY_LOCKED'});
    return reply(401,{error:'INVALID_CREDENTIALS'});
   }
  }
  if(body.action==='first_use'){
   if(env.firstUseEnabled!==true||!env.service)return reply(503,{error:'FIRST_USE_NOT_CONFIGURED'});
   const adminRpc=async(name,data)=>{const r=await post('/rest/v1/rpc/grillad_'+name,data,env.service,env.service);if(!r.ok)throw Error('FIRST_USE_RPC');return r.result};
   const out=await rotateFirstUse(body,{
    rateLimit:async p_hash=>await adminRpc('auth_begin',{p_hash,p_recovery:false})===true,
    verify:async(email,password)=>{
     const x=await post('/auth/v1/token?grant_type=password',{email,password});
     if(!x.ok)return null;
     if(!x.result?.access_token||!x.result?.user)throw Error('FIRST_USE_PROOF');
     const closed=await fetcher(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:env.key,Authorization:'Bearer '+x.result.access_token},redirect:'error',signal:AbortSignal.timeout(15000)});
     if(!closed.ok)throw Error('FIRST_USE_SESSION_CLOSE');
     return x.result.user;
    },
    attempt:()=>crypto.randomUUID(),
    context:(p_user,p_request)=>adminRpc('first_use_context',{p_user,p_request}),
    begin:async(p_user,p_request,p_attempt,p_generation)=>await adminRpc('first_use_begin_generation',{p_user,p_request,p_attempt,p_generation:p_generation??null})===true,
    finish:async(p_user,p_request,p_attempt)=>await adminRpc('first_use_finish',{p_user,p_request,p_attempt})===true,
    change:async(id,password,app_metadata)=>{
     const x=await fetcher(base+'/auth/v1/admin/users/'+id,{method:'PUT',headers:{apikey:env.service,Authorization:'Bearer '+env.service,'Content-Type':'application/json'},body:JSON.stringify({password,app_metadata}),redirect:'error',signal:AbortSignal.timeout(15000)});
     if(!x.ok)throw Error('FIRST_USE_WRITE');
    }
   });
   return reply(out.status,out.status===200?{result:out.result}:out.result);
  }
  const usernameOf=v=>typeof v==='string'&&/^[a-z][a-z0-9_.-]{3,31}$/.test(v.trim().toLowerCase())?v.trim().toLowerCase():null;
  if(body.action==='login'||body.action==='recovery'){
   if(!env.service)return reply(503,{error:'AUTH_NOT_CONFIGURED'});
   const rawIdentifier=String(body.phone||'').trim().toLowerCase();
   const central=/^gr-[0-9a-f]{20}$/.test(rawIdentifier);
   const username=central?rawIdentifier:readableLogin(rawIdentifier)||!extensionAllowed('legacy_internal_login')?null:usernameOf(rawIdentifier);
   const phone=String(body.phone||'').replace(/[\s().-]/g,'');
   if(!username&&!/^\+[1-9]\d{7,14}$/.test(phone))return reply(400,{error:'INVALID_PHONE'});
   const alias=username?'grillad-'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('grillad:internal:'+username))),x=>x.toString(16).padStart(2,'0')).join('').slice(0,48)+'@accounts.grillad.invalid':null;
   const recovery=body.action==='recovery';
   if(!recovery&&(typeof body.password!=='string'||body.password.length<1||body.password.length>256||!uuid.test(body.installation)||!['web','android'].includes(body.platform)))return reply(400,{error:'INVALID_LOGIN'});
   const hasInvite=!recovery&&(body.request!=null||body.invite!=null);
   if(hasInvite&&(username||!uuid.test(body.request)||typeof body.invite!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(body.invite)))return reply(400,{error:'INVALID_INVITATION'});
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('grillad:'+(username?'internal:'+username:phone)));const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
   async function control(path,data){const r=await fetcher(base+'/rest/v1/rpc/'+path,{method:'POST',headers:{apikey:env.service,Authorization:'Bearer '+env.service,'Content-Type':'application/json'},body:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(15000)});return r.ok&&await r.json()===true}
   const allowed=await control('grillad_auth_begin',{p_hash:hash,p_recovery:recovery});
   if(recovery)return reply(200,{result:{received:true}}); // uniform response; not proof of delivery or account existence
   if(!allowed)return reply(429,{error:'TEMPORARILY_LOCKED'});
   const x=await post('/auth/v1/token?grant_type=password',{...(alias?{email:alias}:{phone}),password:body.password});
   if(!x.ok)return reply(401,{error:'INVALID_CREDENTIALS'});
   const s=x.result;let delivered=false;
   try{
   if(!s?.access_token||!s?.refresh_token||!uuid.test(s.user?.id)||s.user?.app_metadata?.must_change_password)return reply(403,{error:'ACCOUNT_SETUP_REQUIRED'});
   if(central){
    const m=s.user.app_metadata??{};
    if(s.user.email!==alias||!s.user.email_confirmed_at||s.user.is_anonymous===true||m.grillad_internal!==true||m.grillad_username!==username||!uuid.test(m.control_client_request??'')||username!=='gr-'+m.control_client_request.replaceAll('-','').slice(0,20)||!(/^[0-9a-f]{64}$/.test(m.grillad_central_phone_hash??'')))return reply(403,{error:'ACCOUNT_SETUP_REQUIRED'});
   }else if(username){
    const m=s.user.app_metadata??{};
    if(s.user.email!==alias||m.grillad_internal!==true||m.grillad_username!==username||Object.hasOwn(m,'control_client_request')||Object.hasOwn(m,'grillad_central_phone_hash'))return reply(403,{error:'ACCOUNT_SETUP_REQUIRED'});
   }
   let sid;try{sid=JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).session_id}catch{return reply(403,{error:'SESSION'})}
   if(hasInvite){const accepted=await post('/rest/v1/rpc/grillad_employee_accept',{p_request:body.request,p_token:body.invite},s.access_token);if(!accepted.ok||accepted.result?.status!=='processed')return reply(403,{error:'INVITATION_DENIED'});}
   if(!uuid.test(sid)||!await control('grillad_auth_finish',{p_hash:hash,p_user:s.user.id,p_session:sid,p_installation:body.installation,p_platform:body.platform}))return reply(403,{error:'DEVICE_OR_GRANT_DENIED'});
   const w=await workspaceFor(s.access_token);if(!w)return reply(403,{error:'NO_WORKSPACE'});
   const response=reply(200,{result:{user_id:s.user.id,access:s.access_token,refresh:s.refresh_token,...w}});delivered=true;return response;
   }finally{if(!delivered)await closeDeniedSession(s?.access_token)}
  }
  if(body.action==='refresh'){
   if(typeof body.refresh!=='string'||body.refresh.length<10||body.refresh.length>8192)return reply(400,{error:'INVALID_REFRESH'});
   const x=await post('/auth/v1/token?grant_type=refresh_token',{refresh_token:body.refresh});
   if(!x.ok)return upstream(x);const s=x.result;let delivered=false;
   try{
   if(!s?.access_token||!s?.refresh_token)return reply(401,{error:'SESSION'});
   let uid=s.user?.id;try{uid=uid||JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub}catch{}if(!uuid.test(uid))return reply(401,{error:'SESSION'});
   const w=await workspaceFor(s.access_token);if(!w)return reply(403,{error:'NO_WORKSPACE'});
   const response=reply(200,{result:{user_id:uid,access:s.access_token,refresh:s.refresh_token,...w}});delivered=true;return response;
   }finally{if(!delivered)await closeDeniedSession(s?.access_token)}
  }
  if(body.action==='menu_public_read'){
   if(!env.service||!uuid.test(body.slug))return reply(403,{error:'MENU_UNAVAILABLE'});
   const r=await fetcher(base+'/rest/v1/rpc/grillad_menu_public_read',{method:'POST',headers:{apikey:env.service,Authorization:'Bearer '+env.service,'Content-Type':'application/json'},body:JSON.stringify({p_slug:body.slug}),redirect:'error',signal:AbortSignal.timeout(15000)});
   return upstream({ok:r.ok,status:r.status,result:await r.json().catch(()=>null)});
  }
  if(['market_list','market_request'].includes(body.action)){
   if(!env.service||typeof body.table!=='string'||!/^[a-f0-9]{64}$/.test(body.table))return reply(403,{error:'PARTNER_UNAVAILABLE'});
   const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.table));const p_table=Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('');
   let rpc='grillad_market_list',params={p_table};
   if(body.action==='market_request'){if(!uuid.test(body.link)||!['catalog','design','submit','status'].includes(body.operation)||(['submit','status'].includes(body.operation)&&!uuid.test(body.order))||(body.operation==='submit'&&!Array.isArray(body.lines)))return reply(400,{error:'MARKET_INPUT'});rpc='grillad_market_request';params={p_table,p_link:body.link,p_action:body.operation,p_order:body.order??null,p_lines:body.lines??null}}
   const r=await fetcher(base+'/rest/v1/rpc/'+rpc,{method:'POST',headers:{apikey:env.service,Authorization:'Bearer '+env.service,'Content-Type':'application/json'},body:JSON.stringify(params),redirect:'error',signal:AbortSignal.timeout(15000)});return upstream({ok:r.ok,status:r.status,result:await r.json().catch(()=>null)});
  }
  if(['connect_catalog','connect_submit','connect_status','connect_pair','menu_design_public'].includes(body.action)){
   if(!env.service||typeof body.qr!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(body.qr))return reply(403,{error:'PARTNER_UNAVAILABLE'});
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.qr));const hash=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
   let rpc=body.action==='menu_design_public'?'grillad_menu_design_public':'grillad_connect_catalog',params={p_hash:hash};
   if(body.action==='connect_pair'){if(typeof body.table!=='string'||!/^[0-9a-f]{64}$/.test(body.table))return reply(400,{error:'TABLE_TOKEN'});const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.table));rpc='grillad_connect_pair_check';params={...params,p_zipple_hash:Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('')}}
   if(body.action==='connect_submit'){if(!uuid.test(body.order)||!Array.isArray(body.lines))return reply(400,{error:'ORDER'});rpc='grillad_connect_submit';params={...params,p_order:body.order,p_lines:body.lines}}
   if(body.action==='connect_status'){if(!uuid.test(body.order))return reply(400,{error:'ORDER'});rpc='grillad_connect_status';params={...params,p_order:body.order}}
   const r=await fetcher(base+'/rest/v1/rpc/'+rpc,{method:'POST',headers:{apikey:env.service,Authorization:'Bearer '+env.service,'Content-Type':'application/json'},body:JSON.stringify(params),redirect:'error',signal:AbortSignal.timeout(15000)});
   return upstream({ok:r.ok,status:r.status,result:await r.json().catch(()=>null)});
  }
  if(!/^Bearer \S+$/.test(bearer))return reply(401,{error:'SESSION'});
  const token=bearer.slice(7);
  if(body.action==='subscription_debit_share'||body.action==='subscription_credit_capture'){
   const level=body.action==='subscription_debit_share'?1:2;
   const auto=level===2&&body.request==null;
   if(level===2){body.device=body.device??body.deviceId;body.sms=body.sms??body.smsText;body.sender=body.sender??body.senderOriginAddress;}
   if(!env.service||(!auto&&!uuid.test(body.request))||typeof body.sms!=='string'||body.sms.length<12||body.sms.length>8000)return reply(400,{error:'CAPTURE_INPUT'});
   if(level===2&&(!uuid.test(body.device)||typeof body.deviceToken!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(body.deviceToken)||body.source!=='sms_receiver'||!['MobileMoney','OrangeMoney'].includes(body.sender)))return reply(403,{error:'CAPTURE_DEVICE_REQUIRED'});
   const id=await fetcher(base+'/auth/v1/user',{method:'GET',headers:{apikey:env.key,Authorization:bearer},redirect:'error',signal:AbortSignal.timeout(10000)});const user=id.ok?await id.json():null;let sid;try{sid=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).session_id}catch{}if(!uuid.test(user?.id)||!uuid.test(sid))return reply(401,{error:'SESSION'});
   const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),x=>x.toString(16).padStart(2,'0')).join('');
   const {parsePromoteurPaymentSms,normalizePaymentSms}=await import('./naxa-payment-sms.ts');
   const deviceHash=level===2?await digest(body.deviceToken):null;
   if(auto){
    const channel=body.sender==='MobileMoney'?'mtn_momo':'orange_money';
    if(body.canal!==channel)return reply(400,{error:'CAPTURE_CHANNEL'});
    const received=Date.parse(body.smsReceivedAt);if(!Number.isFinite(received)||received>Date.now()+60000||received<Date.now()-86400000)return reply(400,{error:'CAPTURE_TIME'});
    const p=parsePromoteurPaymentSms(body.sms,channel,body.sender);const payer=String(p?.payerNumber??'').replace(/\D/g,'').slice(-9);
    if(!p||p.direction!=='merchant_credit'||!p.success||!Number.isSafeInteger(p.amount)||p.amount<=0||!p.reference||p.reference.length<5||!/^6\d{8}$/.test(payer)||!p.occurredAt||Math.abs(Date.parse(p.occurredAt)-received)>300000)return reply(202,{result:{status:'manual_review',level:3}});
    const found=await post('/rest/v1/rpc/grillad_capture_match',{p_actor:user.id,p_session:sid,p_device:body.device,p_hash:deviceHash,p_channel:channel,p_reference:p.reference,p_amount:p.amount,p_payer:payer,p_occurred:p.occurredAt},env.service);
    if(!found.ok)return upstream(found);if(!uuid.test(found.result))return reply(202,{result:{status:'manual_review',level:3}});
    body.request=found.result;
   }
   const args={p_request:body.request,p_actor:user.id,p_session:sid,p_device:level===2?body.device:null,p_hash:deviceHash,p_level:level};
   const ctx=await post('/rest/v1/rpc/grillad_capture_context',args,env.service);if(!ctx.ok)return upstream(ctx);
const c=ctx.result;const parsed=parsePromoteurPaymentSms(body.sms,c.channel,level===2?body.sender:null);
   if(!parsed||parsed.direction!==(level===1?'payer_debit':'merchant_credit')||!parsed.success||parsed.amount!==c.amount||!parsed.reference||parsed.reference.length<5||(level===2&&body.sender!==(c.channel==='mtn_momo'?'MobileMoney':'OrangeMoney')))return reply(202,{result:{status:'manual_review',level:3}});
   const digits=v=>String(v??'').replace(/\D/g,'');const dest=digits(c.destination);const actual=digits(parsed.merchantNumber);
   const name=v=>normalizePaymentSms(v).replace(/[^a-z0-9]/g,'');
   const destinationOK=actual?dest.length>=9&&actual.slice(-9)===dest.slice(-9):level===1?!!parsed.merchantLabel&&name(parsed.merchantLabel)===name(c.beneficiary):c.channel==='mtn_momo';
   const payer=digits(parsed.payerNumber).slice(-9);
   // Missing or ambiguous values never upgraded by a client field. Manual review remains available.
   if(!destinationOK||!/^6\d{8}$/.test(payer)||!parsed.occurredAt)return reply(202,{result:{status:'manual_review',level:3,reference:parsed.reference,amount:parsed.amount,payer,occurred:parsed.occurredAt}});
   return upstream(await post('/rest/v1/rpc/grillad_capture_submit',{...args,p_reference:parsed.reference,p_amount:parsed.amount,p_payer:payer,p_destination:c.destination,p_occurred:parsed.occurredAt,p_evidence:await digest(body.sms)},env.service));
  }
  if(body.action==='logout'){const r=await fetcher(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:env.key,Authorization:bearer},redirect:'error',signal:AbortSignal.timeout(15000)});return r.ok?reply(200,{result:true}):reply(401,{error:'SESSION'});}
  // RPCs run under the caller token, never under service_role.
  if(body.action==='employee_accept'&&uuid.test(body.request)&&typeof body.invite==='string'&&/^[A-Za-z0-9_-]{32,128}$/.test(body.invite))return upstream(await post('/rest/v1/rpc/grillad_employee_accept',{p_request:body.request,p_token:body.invite},token));
  if(body.action==='central_overview')return upstream(await post('/rest/v1/rpc/grillad_central_overview',{},token));
  if(body.action==='workspace')return upstream(await post('/rest/v1/rpc/grillad_workspace',{},token));
  if(!uuid.test(body.org)||!uuid.test(body.site))return reply(400,{error:'SCOPE'});
  const scope={p_org:body.org,p_site:body.site};
  // Commercial extensions: use caller token and bounded typed payloads, SQL remains authoritative.
  if(body.action==='offers'){
   const write=Object.hasOwn(body,'revision');
   if((body.offer!=null&&!uuid.test(body.offer))||(write?(!uuid.test(body.offer)||!Number.isSafeInteger(body.revision)||body.revision<0||body.revision>=2147483647||!body.rule||typeof body.rule!=='object'||Array.isArray(body.rule)||JSON.stringify(body.rule).length>8192):body.rule!=null))return reply(400,{error:'GRILLAD_OFFER_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_offers',{...scope,p_offer:body.offer??null,p_revision:write?body.revision:null,p_rule:write?body.rule:null},token));
  }
  if(body.action==='sell_offer'){
   const p=body.payload;
   if(!uuid.test(body.event)||!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==4||!uuid.test(p.offer)||!Number.isSafeInteger(p.revision)||p.revision<1||!Number.isSafeInteger(p.received)||p.received<1||p.received>1000000000||!['cash','mtn_momo','orange_money'].includes(p.method))return reply(400,{error:'GRILLAD_OFFER_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_sell_offer',{...scope,p_event:body.event,p_payload:p},token));
  }
  if(body.action==='roster'){
   const write=Object.hasOwn(body,'revision');
   if(!uuid.test(body.employee)||!date.test(body.month)||(write?(!Number.isSafeInteger(body.revision)||body.revision<0||body.revision>=2147483647||!Array.isArray(body.days)||body.days.length<28||body.days.length>31||JSON.stringify(body.days).length>8192):body.days!=null))return reply(400,{error:'GRILLAD_ROSTER_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_roster',{...scope,p_employee:body.employee,p_month:body.month,p_revision:write?body.revision:null,p_days:write?body.days:null},token));
  }
  if(body.action==='envelopes'){
   if(![body.available,body.personnel].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000000))return reply(400,{error:'GRILLAD_ENVELOPES_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_envelopes',{...scope,p_available:body.available,p_personnel:body.personnel},token));
  }
  if(body.action==='team_bonus'){
   const write=Object.hasOwn(body,'revision');
   if(!date.test(body.month)||(write?(!Number.isSafeInteger(body.revision)||body.revision<0||body.revision>=2147483647||!Number.isSafeInteger(body.pool)||body.pool<0||body.pool>1000000000||!Array.isArray(body.employees)||body.employees.length<1||body.employees.length>100||!body.employees.every(x=>typeof x==='string'&&uuid.test(x))):body.pool!=null||body.employees!=null))return reply(400,{error:'GRILLAD_BONUS_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_team_bonus',{...scope,p_month:body.month,p_revision:write?body.revision:null,p_pool:write?body.pool:null,p_employees:write?body.employees:null},token));
  }
  if(body.action==='payroll_award'){
   const write=Object.hasOwn(body,'event');
   if(!uuid.test(body.employee)||!['fixed','individual_bonus','collective_bonus'].includes(body.kind)||!date.test(body.from)||!date.test(body.to)||(write?(!uuid.test(body.event)||!Number.isSafeInteger(body.expected)||body.expected<0):body.expected!=null))return reply(400,{error:'GRILLAD_PAYROLL_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_payroll_award',{...scope,p_employee:body.employee,p_kind:body.kind,p_start:body.from,p_end:body.to,p_event:write?body.event:null,p_expected:write?body.expected:null},token));
  }
  if(body.action==='variant_read'&&uuid.test(body.item))return upstream(await post('/rest/v1/rpc/grillad_variant_read',{...scope,p_item:body.item},token));
  if(body.action==='variant_write'&&uuid.test(body.item)&&Number.isSafeInteger(body.revision)&&body.revision>=0&&body.attributes&&typeof body.attributes==='object'&&!Array.isArray(body.attributes)&&JSON.stringify(body.attributes).length<=2048)return upstream(await post('/rest/v1/rpc/grillad_variant_write',{...scope,p_item:body.item,p_revision:body.revision,p_attributes:body.attributes},token));
  if(body.action==='menu_public_toggle'&&typeof body.enabled==='boolean')return upstream(await post('/rest/v1/rpc/grillad_menu_public_toggle',{...scope,p_enabled:body.enabled},token));
  if(body.action==='menu_design_read')return upstream(await post('/rest/v1/rpc/grillad_menu_design_read',scope,token));
  if(body.action==='menu_design_write'&&Number.isSafeInteger(body.revision)&&body.revision>=0&&typeof body.publish==='boolean'&&body.design&&typeof body.design==='object'&&!Array.isArray(body.design)&&JSON.stringify(body.design).length<=690000)return upstream(await post('/rest/v1/rpc/grillad_menu_design_write',{...scope,p_revision:body.revision,p_design:body.design,p_publish:body.publish},token));
  if(body.action==='referral'&&['list','generate','attach'].includes(body.operation)&&(body.code==null||typeof body.code==='string'&&body.code.length<=40))return upstream(await post('/rest/v1/rpc/grillad_referral',{...scope,p_action:body.operation,p_code:body.code??null},token));
  if(body.action==='support_call'&&uuid.test(body.ticket)&&['read','request','offer','stop_screen','end'].includes(body.operation)&&(body.sdp==null||typeof body.sdp==='string'&&body.sdp.length<=65536))return upstream(await post('/rest/v1/rpc/grillad_customer_call',{...scope,p_ticket:body.ticket,p_action:body.operation,p_sdp:body.sdp??null,p_screen:body.screen===true},token));
  if(body.action==='support_thread'&&uuid.test(body.ticket)&&(body.event==null||uuid.test(body.event)&&typeof body.message==='string'&&body.message.length<=2000))return upstream(await post('/rest/v1/rpc/grillad_support_thread',{...scope,p_ticket:body.ticket,p_event:body.event??null,p_body:body.message??null},token));
  if(body.action==='drive_begin'&&typeof body.password==='string'&&body.password.length>=12&&body.password.length<=128){const url=await startDrive(env.drive??{},body.password,async(hash,sealed)=>{const r=await post('/rest/v1/rpc/grillad_drive_begin',{...scope,p_hash:hash,p_sealed:sealed},token);if(!r.ok||r.result!==true)throw Error('DRIVE_DENIED')});return reply(200,{result:{url}});}
  if(body.action==='drive_control'&&['status','now','disconnect'].includes(body.operation))return upstream(await post('/rest/v1/rpc/grillad_drive_control',{...scope,p_action:body.operation},token));
  if(body.action==='backup_export')return upstream(await post('/rest/v1/rpc/grillad_backup_export',scope,token));
  if(body.action==='backup_preferences'&&(body.frequency==null||['off','daily','weekly','monthly'].includes(body.frequency)&&Number.isInteger(body.minute)&&Number.isInteger(body.weekday)&&Number.isInteger(body.monthday)))return upstream(await post('/rest/v1/rpc/grillad_backup_preferences',{...scope,p_frequency:body.frequency??null,p_minute:body.minute??null,p_weekday:body.weekday??null,p_monthday:body.monthday??null},token));
  if(body.action==='support_list')return upstream(await post('/rest/v1/rpc/grillad_support_list',scope,token));
  if(body.action==='support_open'&&uuid.test(body.event)&&typeof body.subject==='string'&&typeof body.description==='string'&&body.subject.length<=120&&body.description.length<=2000)return upstream(await post('/rest/v1/rpc/grillad_support_open',{...scope,p_event:body.event,p_subject:body.subject,p_description:body.description},token));
  if(body.action==='push_register'&&typeof body.enabled==='boolean'){
   if(body.enabled&&(typeof body.token!=='string'||body.token.length<30||body.token.length>4096||!env.firebaseProject||body.project!==env.firebaseProject))return reply(400,{error:'PUSH_NOT_CONFIGURED'});
   return upstream(await post('/rest/v1/rpc/grillad_push_register',{...scope,p_token:body.enabled?body.token:null,p_project:body.enabled?body.project:null,p_enabled:body.enabled},token));
  }
  if(body.action==='renewal_status')return upstream(await post('/rest/v1/rpc/grillad_renewal_status',scope,token));
  if(body.action==='renewal_action'&&uuid.test(body.event)&&['renewal_request','central_request_cancel'].includes(body.operation)&&body.payload&&typeof body.payload==='object'&&!Array.isArray(body.payload))return upstream(await post('/rest/v1/rpc/grillad_renewal_action',{...scope,p_event:body.event,p_action:body.operation,p_payload:body.payload},token));
  if(body.action==='subscription_sms_candidate'&&uuid.test(body.request)&&['mtn_momo','orange_money'].includes(body.channel)&&typeof body.sms==='string'&&body.sms.length<=8000){
   const {parsePromoteurPaymentSms}=await import('./naxa-payment-sms.ts');const parsed=parsePromoteurPaymentSms(body.sms,body.channel);if(!parsed||parsed.direction!=='payer_debit'||!parsed.success||!parsed.reference||!Number.isSafeInteger(parsed.amount))return reply(400,{error:'SMS_REVIEW_REQUIRED'});
   const q=await post('/rest/v1/rpc/grillad_payment_quote',{...scope,p_request:body.request,p_channel:body.channel},token);if(!q.ok)return upstream(q);if(q.result?.channel!==body.channel||q.result?.status!=='pending'||!q.result?.destination||q.result?.amount!==parsed.amount)return reply(400,{error:'SMS_REVIEW_REQUIRED'});
   return reply(200,{result:{reference:parsed.reference,amount:parsed.amount,payer:parsed.payerNumber?.slice(-9)??'',occurred:parsed.occurredAt,review_required:true,level:3}});
  }
  if(body.action==='subscription_declare'&&uuid.test(body.request)&&typeof body.reference==='string'&&Number.isSafeInteger(body.amount)&&typeof body.payer==='string'&&typeof body.occurred==='string')return upstream(await post('/rest/v1/rpc/grillad_subscription_declare',{...scope,p_request:body.request,p_reference:body.reference,p_amount:body.amount,p_payer:body.payer,p_occurred:body.occurred},token));
  if(body.action==='payment_quote'&&uuid.test(body.request)&&['mtn_momo','orange_money','bank'].includes(body.channel))return upstream(await post('/rest/v1/rpc/grillad_payment_quote',{...scope,p_request:body.request,p_channel:body.channel},token));
  if(['offline_batch','offline_cancel'].includes(body.action)&&uuid.test(body.event)&&date.test(body.day)&&(body.cash==null||uuid.test(body.cash))&&Array.isArray(body.lines)&&body.lines.length>=1&&body.lines.length<=30)return upstream(await post(body.action==='offline_cancel'?'/rest/v1/rpc/grillad_offline_cancel':'/rest/v1/rpc/grillad_offline_batch',{...scope,p_event:body.event,p_day:body.day,p_cash:body.cash??null,p_lines:body.lines},token));
  if(body.action==='employee_delegation_capability'||body.action==='employee_delegation_create'){
   const provider=env.employeeDelegationProvider;
   let providerReady=false;
   try{providerReady=!!provider&&typeof provider.ready==='function'&&typeof provider.issue==='function'&&await provider.ready()===true}catch{/* provider outage: fail closed without leaking details */}
   if(!providerReady)return body.action==='employee_delegation_capability'?reply(200,{result:{enabled:false}}):reply(503,{error:'DELEGATION_NOT_CONFIGURED'});
   const x=await post('/rest/v1/rpc/grillad_employee_delegation_authority',scope,token);
   if(!x.ok)return upstream(x);
   const authority=x.result;
   if(authority?.org!==body.org||authority?.role!=='owner'||authority?.active!==true||!Array.isArray(authority.sites)||!authority.sites.includes(body.site))return reply(403,{error:'DELEGATION_DENIED'});
   if(body.action==='employee_delegation_capability'){
    if(Object.keys(body).sort().join(',')!=='action,org,site')return reply(400,{error:'INVALID_EMPLOYEE'});
    const roles=employeeTypes(authority.plan);
    return reply(200,{result:{enabled:roles.length>0,roles,sites:authority.sites}});
   }
   if(Object.keys(body).sort().join(',')!=='action,employee,org,site')return reply(400,{error:'INVALID_EMPLOYEE'});
   try{validateDelegation(body.employee,authority)}catch{return reply(400,{error:'INVALID_EMPLOYEE_SCOPE'});}
   try{
    // Only a server-injected, qualified central provider can reserve and issue. The token is never sent to the client.
    const v=await delegateEmployee(body.employee,authority,provider,{token,anchor:body.site});
    return reply(200,{result:v});
   }catch{return reply(409,{error:'DELEGATION_REVIEW_REQUIRED'});}
  }
  if(body.action==='organization_preference_get'&&Object.keys(body).sort().join(',')==='action,org,site')return upstream(await post('/rest/v1/rpc/grillad_organization_preference',{...scope,p_mode:null,p_revision:null},token));
  if(body.action==='organization_preference_set'&&Object.keys(body).sort().join(',')==='action,mode,org,revision,site'&&['solo','team','multisite'].includes(body.mode)&&Number.isSafeInteger(body.revision)&&body.revision>=0&&body.revision<=2147483647)return upstream(await post('/rest/v1/rpc/grillad_organization_preference',{...scope,p_mode:body.mode,p_revision:body.revision},token));
  if(body.action==='profile_get')return upstream(await post('/rest/v1/rpc/grillad_profile_get',scope,token));
  if(body.action==='profile_set'&&typeof body.name==='string'&&body.name.trim().length>=2&&body.name.length<=80&&Number.isSafeInteger(body.revision)&&body.revision>=0&&body.revision<=2147483647)return upstream(await post('/rest/v1/rpc/grillad_profile_set',{...scope,p_name:body.name,p_revision:body.revision},token));
  if(body.action==='prediction')return upstream(await post('/rest/v1/rpc/grillad_prediction',scope,token));
  function videoConfig(){try{const broker=new URL(env.videoBrokerUrl||''),media=new URL(env.videoMediaOrigin||'');if(broker.protocol!=='https:'||media.protocol!=='https:'||broker.username||broker.password||broker.search||broker.hash||media.username||media.password||media.pathname!=='/'||media.search||media.hash||typeof env.videoBrokerSecret!=='string'||env.videoBrokerSecret.length<32)return null;return{broker:broker.href,origin:media.origin}}catch{return null}}
  if(body.action==='security_list'){const x=await post('/rest/v1/rpc/grillad_security_list',scope,token);return x.ok?reply(200,{result:{...x.result,live_request_available:x.result?.available===true&&!!videoConfig()}}):upstream(x);}
  if(body.action==='security_live_session'||body.action==='security_live_revoke'){
   const config=videoConfig();if(!config)return reply(503,{error:'VIDEO_BROKER_NOT_CONFIGURED'});
   const isRevoke=body.action==='security_live_revoke';
   if(isRevoke?!uuid.test(body.session):!uuid.test(body.camera))return reply(400,{error:'VIDEO_INPUT'});
   const identity=await fetcher(base+'/auth/v1/user',{method:'GET',headers:{apikey:env.key,Authorization:bearer},redirect:'error',signal:AbortSignal.timeout(10000)});const user=identity.ok?await identity.json():null;if(!uuid.test(user?.id))return reply(401,{error:'SESSION'});
   if(!isRevoke){const allowed=await post('/rest/v1/rpc/grillad_security_list',scope,token);if(!allowed.ok||!allowed.result?.available||!Array.isArray(allowed.result.cameras)||!allowed.result.cameras.some(c=>c.id===body.camera))return reply(403,{error:'CAMERA_DENIED'});}
   const r=await fetcher(config.broker,{method:'POST',headers:{'Content-Type':'application/json','X-Grillad-Video-Secret':env.videoBrokerSecret},body:JSON.stringify({action:isRevoke?'revoke':'issue',app:'grillad',user:user.id,org:body.org,site:body.site,...(isRevoke?{session:body.session}:{camera:body.camera})}),redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!r.ok)return reply(r.status===403?403:503,{error:'VIDEO_RELAY_REFUSED'});const ticket=await r.json().catch(()=>null);
   if(isRevoke)return ticket?.revoked===true?reply(200,{result:true}):reply(503,{error:'VIDEO_REVOKE_UNCONFIRMED'});
   if(!ticket||ticket.user!==user.id||ticket.org!==body.org||ticket.site!==body.site||ticket.camera!==body.camera||!uuid.test(ticket.session)||typeof ticket.authorization!=='string'||!/^Bearer [A-Za-z0-9_-]{43,160}$/.test(ticket.authorization))return reply(503,{error:'VIDEO_TICKET_INVALID'});
   const expires=Date.parse(ticket.expiresAt),now=Date.now();let whep;try{whep=new URL(ticket.whepUrl)}catch{return reply(503,{error:'VIDEO_TICKET_INVALID'})}
   if(!Number.isFinite(expires)||expires<=now+10000||expires>now+900000||whep.protocol!=='https:'||whep.origin!==config.origin||whep.username||whep.password||whep.search||whep.hash||!whep.pathname.endsWith('/whep'))return reply(503,{error:'VIDEO_TICKET_INVALID'});
   return reply(200,{result:{ok:true,session:ticket.session,whepUrl:whep.href,authorization:ticket.authorization,expiresAt:ticket.expiresAt,refreshAfterSeconds:Math.max(1,Math.min(780,Math.floor((expires-now)/1000)-5))}});
  }
  // Explicit paid association; SQL revalidates revision, prices, scope and stock atomically.
  if(body.action==='sell_garnish_basket'){
   const p=body.payload;
   const line=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===3&&typeof x.item==='string'&&uuid.test(x.item)&&Number.isSafeInteger(x.qty)&&x.qty>=1&&x.qty<=1000000&&Number.isSafeInteger(x.price)&&x.price>=1&&x.price<=1000000000;
   const composition=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>['primary','sides','revision'].includes(k))&&line(x.primary)&&Array.isArray(x.sides)&&x.sides.length<=19&&x.sides.every(line)&&Number.isSafeInteger(x.revision)&&x.revision>=1&&x.revision<=2147483647;
   if(typeof body.event!=='string'||!uuid.test(body.event)||!p||typeof p!=='object'||Array.isArray(p)||!Number.isSafeInteger(p.received)||p.received<1||(Object.hasOwn(p,'method')&&!['cash','mtn_momo','orange_money'].includes(p.method)))return reply(400,{error:'GRILLAD_GARNISH_INPUT'});
   const valid=Object.hasOwn(p,'compositions')?Object.keys(p).every(k=>['compositions','received','method'].includes(k))&&Array.isArray(p.compositions)&&p.compositions.length>=1&&p.compositions.length<=10&&p.compositions.every(composition)&&p.compositions.reduce((n,c)=>n+1+c.sides.length,0)<=20:Object.keys(p).every(k=>['primary','sides','revision','received','method'].includes(k))&&composition({primary:p.primary,sides:p.sides,revision:p.revision});
   if(!valid)return reply(400,{error:'GRILLAD_GARNISH_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_sell_garnish_basket',{...scope,p_event:body.event,p_payload:p},token));
  }
  // Configuration-only compatibility; the existing sale contract is unchanged.
  if(body.action==='garnish_rules'){
   const write=body.revision!=null;
   if(typeof body.primary_item!=='string'||!uuid.test(body.primary_item))return reply(400,{error:'GRILLAD_GARNISH_INPUT'});
   if(write?(!Number.isSafeInteger(body.revision)||body.revision<0||body.revision>=2147483647||!Array.isArray(body.rules)||body.rules.length>20||!body.rules.every(r=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===3&&typeof r.item==='string'&&uuid.test(r.item)&&Number.isSafeInteger(r.min)&&Number.isSafeInteger(r.max)&&r.min>=0&&r.max>=1&&r.max<=100&&r.min<=r.max)):body.rules!=null)return reply(400,{error:'GRILLAD_GARNISH_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_garnish_rules',{...scope,p_primary_item:body.primary_item,p_revision:write?body.revision:null,p_rules:write?body.rules:null},token));
  }
  if(body.action==='commission_settlement'){
   if(typeof body.sale!=='string'||!uuid.test(body.sale))return reply(400,{error:'GRILLAD_COMPENSATION_INPUT'});
   const write=Object.hasOwn(body,'event');
   if(write?(!uuid.test(body.event)||!['due','payment_declared','declaration_reversed'].includes(body.kind)||!Number.isSafeInteger(body.amount)||body.amount<1||typeof body.reference!=='string'||body.reference.trim().length<1||body.reference.length>160||(body.kind==='declaration_reversed'?!uuid.test(body.reverses):body.reverses!=null)):['kind','amount','reference','reverses'].some(k=>body[k]!=null))return reply(400,{error:'GRILLAD_COMPENSATION_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_commission_settlement',{...scope,p_sale:body.sale,p_event:write?body.event:null,p_kind:write?body.kind:null,p_amount:write?body.amount:null,p_reference:write?body.reference:null,p_reverses:write?body.reverses??null:null},token));
  }
  if(body.action==='commission_statement'&&date.test(body.from)&&date.test(body.to)&&(body.employee==null||uuid.test(body.employee)))return upstream(await post('/rest/v1/rpc/grillad_commission_statement',{...scope,p_from:body.from,p_to:body.to,p_employee:body.employee??null},token));
  if(body.action==='network_monthly_goals'&&date.test(body.month))return upstream(await post('/rest/v1/rpc/grillad_network_monthly_goals',{...scope,p_month:body.month},token));
  if(body.action==='commission_sale'){
   if(typeof body.sale!=='string'||!uuid.test(body.sale)||(Object.hasOwn(body,'confirm')&&typeof body.confirm!=='boolean'))return reply(400,{error:'GRILLAD_COMPENSATION_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_commission_sale',{...scope,p_sale:body.sale,p_confirm:body.confirm===true},token));
  }
  // Configuration is distinct from payouts; the RPC itself enforces owner/self permissions.
  if(body.action==='financial_policy'||body.action==='compensation_rule'){
   const write=body.revision!=null, employee=body.action==='compensation_rule';
   if(employee&&!uuid.test(body.employee))return reply(400,{error:'GRILLAD_COMPENSATION_INPUT'});
   if(write?(!Number.isSafeInteger(body.revision)||body.revision<0||body.revision>2147483647||!body.rule||typeof body.rule!=='object'||Array.isArray(body.rule)||JSON.stringify(body.rule).length>2048):body.rule!=null)return reply(400,{error:'GRILLAD_POLICY_INPUT'});
   return upstream(await post(employee?'/rest/v1/rpc/grillad_compensation_rule':'/rest/v1/rpc/grillad_financial_policy',{...scope,...(employee?{p_employee:body.employee}:{}),p_revision:write?body.revision:null,p_rule:write?body.rule:null},token));
  }
  // Candidate monthly goal: same caller token and server-side scope. No automatic mutation of existing daily targets.
  if(body.action==='monthly_goal'&&(body.subject==='site'||uuid.test(body.subject))&&date.test(body.month)){
   const write=body.revision!=null;
   if(write?(!Number.isSafeInteger(body.revision)||body.revision<0||body.revision>2147483647||!Number.isSafeInteger(body.amount)||body.amount<0||body.amount>1000000000||!Array.isArray(body.work_days)||body.work_days.length<1||body.work_days.length>31||!body.work_days.every(d=>typeof d==='string'&&date.test(d))||typeof body.reason!=='string'||body.reason.trim().length<1||body.reason.length>300):['amount','work_days','reason'].some(k=>body[k]!=null))return reply(400,{error:'GRILLAD_GOAL_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_monthly_goal',{...scope,p_subject:body.subject,p_month:body.month,p_revision:write?body.revision:null,p_amount:write?body.amount:null,p_work_days:write?body.work_days:null,p_reason:write?body.reason:null},token));
  }
  if(body.action==='pilotage_status')return upstream(await post('/rest/v1/rpc/grillad_pilotage_status',scope,token));
  if(body.action==='report'&&date.test(body.from)&&date.test(body.to)&&typeof body.network==='boolean'&&(body.family==null||['Porc','Poulet','Poisson','Brochettes','Omelettes','Accompagnements'].includes(body.family))&&(body.actor==null||uuid.test(body.actor))&&(body.item==null||uuid.test(body.item)))return upstream(await post('/rest/v1/rpc/grillad_report',{...scope,p_from:body.from,p_to:body.to,p_network:body.network,p_family:body.family??null,p_actor:body.actor??null,p_item:body.item??null},token));
  if(body.action==='connect_deadline_policy'){
   const write=Object.hasOwn(body,'revision');
   if(write?(!Number.isSafeInteger(body.revision)||body.revision<0||body.revision>=2147483647||!Object.hasOwn(body,'minutes')||(body.minutes!==null&&(!Number.isSafeInteger(body.minutes)||body.minutes<1||body.minutes>240))):Object.hasOwn(body,'minutes'))return reply(400,{error:'GRILLAD_DEADLINE_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_connect_deadline_policy',{...scope,p_revision:write?body.revision:null,p_minutes:write?body.minutes:null},token));
  }
  if(body.action==='connect_page'){
   if(!Number.isSafeInteger(body.offset)||body.offset<0||body.offset>1000000||!['all','active','overdue','submitted','accepted','preparing','ready','handed','refused','cancelled'].includes(body.status)||(body.link!=null&&!uuid.test(body.link)))return reply(400,{error:'GRILLAD_QUEUE_FILTER'});
   return upstream(await post('/rest/v1/rpc/grillad_connect_page',{...scope,p_offset:body.offset,p_status:body.status,p_link:body.link??null},token));
  }
  if(body.action==='connect_assign'){
   if(!uuid.test(body.order)||!uuid.test(body.event)||!Number.isSafeInteger(body.revision)||body.revision<0||body.revision>=2147483647||!Object.hasOwn(body,'assignee')||(body.assignee!==null&&!uuid.test(body.assignee)))return reply(400,{error:'GRILLAD_ASSIGNMENT_INPUT'});
   return upstream(await post('/rest/v1/rpc/grillad_connect_assign',{...scope,p_order:body.order,p_event:body.event,p_revision:body.revision,p_assignee:body.assignee},token));
  }
  if(body.action==='connect_list')return upstream(await post('/rest/v1/rpc/grillad_connect_list',scope,token));
  if(body.action==='connect_transition'&&uuid.test(body.order)&&uuid.test(body.event)&&['accepted','preparing','ready','handed','refused','cancelled'].includes(body.next))return upstream(await post(body.method&&body.method!=='cash'?'/rest/v1/rpc/grillad_connect_transition_method':'/rest/v1/rpc/grillad_connect_transition',{...scope,p_order:body.order,p_event:body.event,p_next:body.next,p_received:body.received??null,p_reason:body.reason??null,...(body.method&&body.method!=='cash'?{p_method:body.method}:{})},token));
  if(body.action==='daily_list')return upstream(await post('/rest/v1/rpc/grillad_daily_list',scope,token));
  if(body.action==='notice_feed')return upstream(await post('/rest/v1/rpc/grillad_notice_feed',scope,token));
  if(body.action==='notice_ack'&&typeof body.id==='string'&&body.id.length<=100)return upstream(await post('/rest/v1/rpc/grillad_notice_ack',{...scope,p_id:body.id},token));
  if(body.action==='notice_set'&&['sales','stock','cash','daily','attendance','connect','security','target','subscription'].includes(body.category)&&typeof body.enabled==='boolean')return upstream(await post('/rest/v1/rpc/grillad_notice_set',{...scope,p_category:body.category,p_enabled:body.enabled},token));
  if(body.action==='attendance_photo'&&uuid.test(body.id))return upstream(await post('/rest/v1/rpc/grillad_attendance_photo',{...scope,p_id:body.id},token));
  if(body.action==='attendance_status')return upstream(await post('/rest/v1/rpc/grillad_attendance_status',scope,token));
  if(body.action==='attendance_capture'&&uuid.test(body.event)&&['arrival','departure','departure_without_arrival'].includes(body.kind)&&typeof body.at==='string'&&typeof body.lat==='number'&&typeof body.lon==='number'&&typeof body.accuracy==='number'&&typeof body.photo==='string')return upstream(await post('/rest/v1/rpc/grillad_attendance_capture',{...scope,p_event:body.event,p_kind:body.kind,p_at:body.at,p_lat:body.lat,p_lon:body.lon,p_accuracy:body.accuracy,p_photo:body.photo},token));
  if(body.action==='receipt'&&uuid.test(body.sale))return upstream(await post('/rest/v1/rpc/grillad_receipt',{...scope,p_sale:body.sale},token));
  if(body.action==='snapshot'){
   if(!date.test(body.from)||!date.test(body.to))return reply(400,{error:'PERIOD'});
   return upstream(await post('/rest/v1/rpc/grillad_snapshot',{...scope,p_from:body.from,p_to:body.to},token));
  }
  if(body.action==='mutate'&&uuid.test(body.event)&&actions.has(body.operation)&&body.payload&&typeof body.payload==='object'&&!Array.isArray(body.payload))return upstream(await post('/rest/v1/rpc/grillad_action',{...scope,p_event:body.event,p_action:body.operation,p_payload:body.payload},token));
  return reply(400,{error:'ACTION'});
 }catch{return reply(503,{error:'SERVICE_UNAVAILABLE'});}
}
