import {randomBytes,randomInt,createHash,createHmac,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {Buffer} from 'node:buffer';
import {template,previewCsv,previewPartnerCsv} from './stock-import.mjs';
const derive=promisify(scrypt), digest=t=>createHash('sha256').update(t).digest('hex');
export async function verifier(password,salt){return (await derive(password,Buffer.from(salt,'hex'),64)).toString('hex')}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId=x=>typeof x==='string'&&uuid.test(x);
// Same personal-password rule as the Family Identity V2 candidate (3632bdbafc); legacy setup transport is unchanged.
export const validPersonalPasswordV2=value=>typeof value==='string'&&Array.from(value).length>=8&&Array.from(value).length<=64&&new TextEncoder().encode(value).length<=72&&/\S/u.test(value);
export function canonicalSetupIdentifier(value){if(typeof value!=='string')return null;const v=value.trim().normalize('NFKC').toUpperCase();return /^BK-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(v)&&v.length>=5&&v.length<=49?v:null}
export function initialBootikIdentifier(name){if(typeof name!=='string')return null;const n=name.trim().normalize('NFKD').replace(/\p{M}/gu,'').toUpperCase();if(!/^[A-Z][A-Z '\u2019-]*$/.test(n))return null;const v=n.replace(/[^A-Z]+/g,'-').replace(/-$/,'');return v.length>=2&&v.length<=40?'BK-'+v:null}
const activationKeyValid=k=>typeof k==='string'&&/^[a-f0-9]{64}$/i.test(k);
export const activationCode=()=>String(randomInt(0,1000000)).padStart(6,'0');
const activationInput=(key,salt,code)=>createHmac('sha256',Buffer.from(key,'hex')).update('bootik-activation-v2:'+salt+':'+code).digest('hex');
const allowed=new Set(['retailer','distributor']);
const plans=new Set(['access','premium']);
const kinds=new Set(['ticket','camera','alert','audio','video','screen']);
const reject=(status=400)=>({status,body:{error:status===401?'UNAUTHORIZED':'REQUEST_REJECTED'}});
// Adapted from NAXA Services inventory.ts / supplier form: explicit normalization, no implicit stock change.
const clean=(x,n,required=false)=>{if(typeof x!=='string')throw Error('INVALID_TEXT');const v=x.trim();if(v.length>n||(required&&!v))throw Error('INVALID_TEXT');return v};
function normalizeMaster(kind,p){
 const name=clean(p.name,160,true);
 if(kind==='item'){
  if(!Number.isSafeInteger(p.price_fcfa)||p.price_fcfa<0)throw Error('INVALID_PRICE');
  const lot=clean(p.lot_code??'',80),expiry=clean(p.expiry??'',10),location=clean(p.location??'',160);
  if(expiry&&(!lot||!/^\d{4}-\d{2}-\d{2}$/.test(expiry)))throw Error('INVALID_LOT');
  const minimum=p.minimum_quantity??0,target=p.target_quantity??0;
  if(![minimum,target].every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1000000000&&Math.abs(x*1000000-Math.round(x*1000000))<0.001)||target<minimum||(minimum>0&&target===0))throw Error('INVALID_THRESHOLDS');
  return {name,sku:clean(p.sku,80,true).toUpperCase(),unit:clean(p.unit,40,true),barcode:clean(p.barcode??'',80),price_fcfa:p.price_fcfa,lot_code:lot,expiry,location,minimum_quantity:minimum,target_quantity:target};
 }
 const phone=clean(p.phone??'',32),email=clean(p.email??'',160);
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('INVALID_EMAIL');
 if(kind==='customer')return {name,phone,email};
 const whatsapp=clean(p.whatsapp??'',32).replace(/\D/g,'');
 if(whatsapp&&!/^\d{9,15}$/.test(whatsapp))throw Error('INVALID_WHATSAPP');
 if(!Number.isInteger(p.terms_days)||p.terms_days<0||p.terms_days>365)throw Error('INVALID_TERMS');
 return {name,phone,email,whatsapp,terms_days:p.terms_days};
}
// Pure Import 360 staging reuses the exact existing ERP partner normalization.
export function previewPartnerFile(kind,source){return previewPartnerCsv(kind,source,normalizeMaster)}
export function createBootikService(db,{now=Date.now,securityDb=/** @type {null|{query:(q:string,p?:any[])=>Promise<{rows:any[]}>}} */(null),provisionDb=null,provisionToken=null,activationKey=/** @type {string|null} */(null),legalDocuments=/** @type {ReadonlyArray<{kind:string,locale:string,version:string,text:string}>} */([]),requireLegalDocuments=false,enableB2BDeliveryDocs=false,authThrottle=/** @type {null|((identifier:string)=>Promise<boolean>)} */(null)}={}){
 const attempts=new Map();
 // Legal content must be provided by the authorized BOOTIK owner, never borrowed from another brand.
 const invalidLegalDocument=d=>!d||!['terms','privacy'].includes(d.kind)||typeof d.version!=='string'||!d.version.trim()||d.version.length>80
  ||typeof d.text!=='string'||d.text.trim().length<20||d.text.length>100000||!['fr','en','ff-CM'].includes(d.locale);
 if(!Array.isArray(legalDocuments)||legalDocuments.length!==0&&(legalDocuments.length!==2||legalDocuments.some(invalidLegalDocument)||new Set(legalDocuments.map(d=>d.kind)).size!==2))throw Error('INVALID_LEGAL_CONFIGURATION');
 const legal=legalDocuments.map(d=>Object.freeze({kind:d.kind,version:d.version,locale:d.locale,text:d.text,sha256:digest(d.text)}));
 async function onboarding(s){
  const scope=[s.organization_id,s.app_id,s.user_id];const row=await first('select discovery_at,tour_at from bootik.bk_onboarding where organization_id=$1 and app_id=$2 and user_id=$3',scope);
  const accepted=(await query('select document_kind,version,sha256 from bootik.bk_legal_acceptances where organization_id=$1 and app_id=$2 and user_id=$3',scope)).rows;
  const discoveryCompleted=!!row?.discovery_at,tourCompleted=!!row?.tour_at,legalConfigured=legal.length===2;
  return {
   discovery_completed:discoveryCompleted,
   tour_completed:tourCompleted,
   legal_configured:legalConfigured,
   legal_unavailable:requireLegalDocuments&&!legalConfigured&&!(discoveryCompleted&&tourCompleted),
   documents:legal.map(d=>({...d,accepted:accepted.some(a=>a.document_kind===d.kind&&a.version===d.version&&a.sha256===d.sha256)})),
  };
 }

 const query=(q,p=[])=>db.query(q,p);
 const first=async(q,p)=> (await query(q,p)).rows[0];
 async function sites(s){return (await query('select l.id,l.display_name as name from bootik.bk_member_sites ms join bootik.bk_locations l on l.id=ms.location_id and l.organization_id=ms.organization_id and l.app_id=ms.app_id where ms.organization_id=$1 and ms.app_id=$2 and ms.user_id=$3 and (ms.valid_from is null or ms.valid_from<=now()) and (ms.valid_until is null or ms.valid_until>now()) order by l.id',[s.organization_id,s.app_id,s.user_id])).rows}
 async function lease(s,expiresAt){
  const row=await first("select bootik.bk_scope_stamp($1,$2,$3) as scope_stamp,(select function_code from bootik.bk_member_functions where organization_id=$1 and app_id=$2 and user_id=$3) as function_code,(extract(epoch from clock_timestamp())*1000)::bigint as server_now,coalesce((select offline_minutes from bootik.bk_security_settings where organization_id=$1 and app_id=$2),15) as offline_minutes,(select (extract(epoch from min(valid_until))*1000)::bigint from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and (valid_from is null or valid_from<=now()) and valid_until>now()) as assignment_end,(select (extract(epoch from min(valid_from))*1000)::bigint from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and valid_from>now() and (valid_until is null or valid_until>valid_from)) as assignment_start,(select count(*)::int from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and (valid_from is null or valid_from<=now()) and (valid_until is null or valid_until>now())) as active_sites",[s.organization_id,s.app_id,s.user_id]);
  if(!row?.scope_stamp)throw Error('BOOTIK_SCOPE_DENIED');const server_now=Number(row.server_now);return {scope_stamp:row.scope_stamp,function_code:row.function_code??null,server_now,offline_until:s.requires_change||Number(row.active_sites)<1?server_now:Math.max(server_now,Math.min(new Date(expiresAt).getTime(),server_now+Number(row.offline_minutes)*60000,row.assignment_end===null?Infinity:Number(row.assignment_end),row.assignment_start===null?Infinity:Number(row.assignment_start)))};
 }
 async function identity(token){
  if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))return null;
  return first('select s.organization_id,s.app_id,s.user_id,m.role,s.expires_at,s.device_session_id,coalesce(pc.requires_change,false) as requires_change from bootik.bk_sessions s join bootik.bk_members m using(organization_id,app_id,user_id) left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where s.token_hash=$1 and s.revoked_at is null and s.expires_at>now() and m.active',[digest(token)]);
 }
 return async function handle(route,body,token,rateKey='local'){
 try{
  if(!body||body.app_id!=='BOOTIK')return reject();
  if(route==='family-provision'||route==='family-pending'){
   if(!provisionDb||typeof provisionToken!=='string'||provisionToken.length<32)return reject(503);
   if(typeof token!=='string'||!timingSafeEqual(Buffer.from(digest(token),'hex'),Buffer.from(digest(provisionToken),'hex')))return reject(401);
   if(!validId(body.organization_id))return reject();
   if(route==='family-pending'){const rows=(await provisionDb.query("select id,organization_id,location_id,display_name,function_code,activities,created_at from bootik.bk_member_requests where organization_id=$1 and state='pending' order by created_at limit 100",[body.organization_id])).rows;return {status:200,body:{app_id:'BOOTIK',requests:rows}}}
   if(!validId(body.event_id)||!validId(body.central_actor_id)||!['organization','employee','refuse','site','activity','member-site','promoter-recovery'].includes(body.kind))return reject();
   const p={kind:body.kind,organization_id:body.organization_id};
   if(['site','activity','member-site','promoter-recovery'].includes(body.kind)){
    if(!validId(body.site_id)||!validId(body.central_user_id))return reject();Object.assign(p,{site_id:body.site_id,central_user_id:body.central_user_id});
    if(['site','activity'].includes(body.kind)){if(!validId(body.activity_id))return reject();p.activity_id=body.activity_id;}
    if(body.kind==='site')p.site_name=clean(body.site_name,160,true);
    if(body.kind==='activity'){if(!allowed.has(body.universe))return reject();Object.assign(p,{universe:body.universe,profile:clean(body.profile,60,true),activity_name:clean(body.activity_name,160,true)});}
    if(body.kind==='member-site'){if(!Array.isArray(body.activities)||body.activities.length<1||body.activities.length>22||!body.activities.every(validId))return reject();p.activities=[...new Set(body.activities)].sort();}
    if(body.kind==='promoter-recovery')p.note=clean(body.note,500,true);
   }else if(body.kind==='organization'){
    if(!validId(body.site_id)||!validId(body.activity_id)||!allowed.has(body.universe)||typeof body.profile!=='string')return reject();
    Object.assign(p,{site_id:body.site_id,activity_id:body.activity_id,universe:body.universe,profile:clean(body.profile,60,true),organization_name:clean(body.organization_name,160,true),site_name:clean(body.site_name,160,true),activity_name:clean(body.activity_name,160,true),display_name:clean(body.display_name,160,true)});
   }else{if(!validId(body.request_id))return reject();p.request_id=body.request_id;}
   if(body.kind==='refuse')p.reason=clean(body.reason,500,true);
   else if(['organization','employee'].includes(body.kind)){if(!validId(body.central_user_id))return reject();p.central_user_id=body.central_user_id;if(body.identity_version!==2)p.identifier=clean(body.identifier,160,true).toLowerCase()}
   const versioned=body.identity_version===2;
   if(body.identity_version!==undefined&&body.identity_version!==2)return reject();
   if(versioned){
    if(!['organization','employee','promoter-recovery'].includes(body.kind))return reject();
    if(!activationKeyValid(activationKey))return reject(503);
    p.identity_version=2;
    if(body.kind!=='promoter-recovery'){const initial=initialBootikIdentifier(body.verified_family_name);if(!initial)return reject();p.identifier=initial.toLowerCase();}
   }
   const temporary=versioned?activationCode():randomBytes(18).toString('base64url'),salt=randomBytes(16).toString('hex');
   const out=(await provisionDb.query('select bootik.bk_family_provision($1,$2,$3::jsonb,$4,$5) as result',[body.event_id,body.central_actor_id,JSON.stringify(p),salt,await verifier(versioned?activationInput(activationKey,salt,temporary):temporary,salt)])).rows[0].result;
   return {status:200,body:{app_id:'BOOTIK',...out,...(out.fresh&&['organization','employee','promoter-recovery'].includes(body.kind)?{temporary_password:temporary}:{})}};
  }
  if(route==='login'||route==='recovery'){
   if(typeof body.identifier!=='string'||body.identifier.trim().length<1||body.identifier.length>160)return reject();
   const identifier=body.identifier.trim().toLowerCase();
   if(authThrottle){
    try{if(await authThrottle(identifier)!==true)return reject(429)}catch{return reject(503)}
   }else{
    const t=now();for(const [k,v] of attempts)if(v.until<=t)attempts.delete(k);
    if(attempts.size>=10000&&!attempts.has(rateKey))return reject(429);
    const bucket=attempts.get(rateKey)||{count:0,until:t+60000};bucket.count++;attempts.set(rateKey,bucket);if(bucket.count>10)return reject(429);
   }
   if(route==='recovery'){await query('insert into bootik.bk_recovery_requests(identifier) values($1)',[identifier]);return {status:204,body:{}}}
   if(typeof body.password!=='string'||body.password.length<1||body.password.length>256||!validId(body.installation_id)||!['android','web','test'].includes(body.platform))return reject();
   const row=await first('select c.*,m.role,coalesce(pc.version,0) as version,coalesce(pc.requires_change,false) as requires_change,pc.activation_expires_at from bootik.bk_credentials c join bootik.bk_members m using(organization_id,app_id,user_id) left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.identifier=$1 and m.active',[identifier]);
   let candidate=body.password;
   if(row?.activation_expires_at){
    if(!activationKeyValid(activationKey))return reject(503);
    const reserved=await first('select bootik.bk_reserve_activation_attempt($1,$2,$3,$4) as allowed',[row.organization_id,row.app_id,row.user_id,row.version]);
    if(!reserved?.allowed||!/^\d{6}$/.test(body.password))return reject(401);
    candidate=activationInput(activationKey,row.salt_hex,body.password);
   }
   const actual=await verifier(candidate,row?.salt_hex||'00000000000000000000000000000000');
   if(!row||!timingSafeEqual(Buffer.from(actual,'hex'),Buffer.from(row.verifier_hex,'hex')))return reject(401);
   const permitted=await sites(row);if(!permitted.length)return reject(401);
   const raw=randomBytes(32).toString('hex'), refresh=body.remember_device===true&&!row.requires_change?randomBytes(32).toString('hex'):null;
   let s;try{s=await first('select * from bootik.bk_issue_session($1,$2,$3,$4,$5,$6,$7,$8)',[row.organization_id,row.app_id,row.user_id,digest(raw),refresh?digest(refresh):null,row.version,body.installation_id,body.platform])}catch(e){if(row.activation_expires_at)return reject(401);throw e}
   return {status:200,body:{app_id:'BOOTIK',access_token:raw,organization_id:row.organization_id,member_id:row.user_id,role:row.role,require_password_change:row.requires_change,sites:permitted,device_session_id:s.device_session_id,expires_at:new Date(s.expires_at).getTime(),...(await lease(row,s.expires_at)),...(refresh?{refresh_token:refresh}:{})}};
  }
  if(route==='refresh'){
   if(typeof body.refresh_token!=='string'||!/^[0-9a-f]{64}$/.test(body.refresh_token)||!validId(body.installation_id))return reject(401);
   const raw=randomBytes(32).toString('hex'),refresh=randomBytes(32).toString('hex');
   const s=await first("update bootik.bk_sessions s set token_hash=$1,expires_at=now()+interval '15 minutes',refresh_hash=$2 from bootik.bk_members m where s.refresh_hash=$3 and s.installation_id=$4 and s.revoked_at is null and s.refresh_expires_at>now() and m.organization_id=s.organization_id and m.app_id=s.app_id and m.user_id=s.user_id and m.active and not exists(select 1 from bootik.bk_password_controls pc where pc.organization_id=s.organization_id and pc.app_id=s.app_id and pc.user_id=s.user_id and pc.requires_change) returning s.organization_id,s.app_id,s.user_id,s.expires_at,s.device_session_id,m.role",[digest(raw),digest(refresh),digest(body.refresh_token),body.installation_id]);
   if(!s)return reject(401);const permitted=await sites(s);if(!permitted.length)return reject(401);
   return {status:200,body:{app_id:'BOOTIK',access_token:raw,refresh_token:refresh,organization_id:s.organization_id,member_id:s.user_id,role:s.role,sites:permitted,device_session_id:s.device_session_id,expires_at:new Date(s.expires_at).getTime(),...(await lease(s,s.expires_at))}};
  }
  if(route==='logout'){
   const raw=typeof token==='string'&&/^[0-9a-f]{64}$/.test(token)?digest(token):null;
   const refresh=typeof body.refresh_token==='string'&&/^[0-9a-f]{64}$/.test(body.refresh_token)?digest(body.refresh_token):null;
   if(!raw&&!refresh)return reject(401);
   await query('update bootik.bk_sessions set revoked_at=now() where revoked_at is null and (token_hash=$1 or refresh_hash=$2)',[raw,refresh]);return {status:204,body:{}};
  }
  const s=await identity(token);if(!s)return reject(401);
  if(route==='change-password'){
   if(Object.hasOwn(body,'identifier')||Object.hasOwn(body,'confirmation')||Object.hasOwn(body,'password')){
    if(!securityDb)return reject(503);if(!s.requires_change)return reject(403);
    if(Object.keys(body).sort().join(',')!=='app_id,confirmation,identifier,password')return reject();
    const identifier=canonicalSetupIdentifier(body.identifier);if(!identifier||!validPersonalPasswordV2(body.password)||body.password!==body.confirmation)return reject();
    const row=await first('select c.salt_hex,c.verifier_hex,pc.version from bootik.bk_credentials c join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id=$3 and pc.requires_change',[s.organization_id,s.app_id,s.user_id]);if(!row)return reject(403);
    if(timingSafeEqual(Buffer.from(await verifier(body.password,row.salt_hex),'hex'),Buffer.from(row.verifier_hex,'hex')))return reject();
    const salt=randomBytes(16).toString('hex');try{const result=await securityDb.query('select bootik.bk_complete_setup($1,$2,$3,$4,$5,$6,$7,$8) as changed',[s.organization_id,s.app_id,s.user_id,digest(token),row.version,identifier.toLowerCase(),salt,await verifier(body.password,salt)]);return result.rows[0]?.changed?{status:204,body:{}}:reject();}catch(e){if(e?.code==='23505')return {status:409,body:{error:'IDENTIFIER_UNAVAILABLE'}};throw e}
   }
   if(!securityDb)return reject(503);if(typeof body.current_password!=='string'||body.current_password.length<1||body.current_password.length>256||!validPersonalPasswordV2(body.new_password)||body.new_password===body.current_password)return reject();
   const row=await first('select c.salt_hex,c.verifier_hex,coalesce(pc.version,0) as version,pc.activation_expires_at from bootik.bk_credentials c left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id=$3',[s.organization_id,s.app_id,s.user_id]);if(row?.activation_expires_at)return reject(403);if(!row||!timingSafeEqual(Buffer.from(await verifier(body.current_password,row.salt_hex),'hex'),Buffer.from(row.verifier_hex,'hex')))return reject(401);
   const salt=randomBytes(16).toString('hex');const result=await securityDb.query('select bootik.bk_change_password($1,$2,$3,$4,$5,$6,$7) as changed',[s.organization_id,s.app_id,s.user_id,digest(token),row.version,salt,await verifier(body.new_password,salt)]);if(!result.rows[0]?.changed)return reject();return {status:204,body:{}};
  }
  if(s.requires_change)return reject(403);
  const firstUse=route==='onboarding-state'||route==='onboarding-step'||legal.length>0||requireLegalDocuments?await onboarding(s):null;
  if(route==='onboarding-state')return {status:200,body:firstUse};
  if(firstUse?.legal_unavailable)return {status:503,body:{error:'BOOTIK_LEGAL_DOCUMENTS_UNAVAILABLE'}};
  if(route==='onboarding-step'){
   if(body.step==='legal'){
    const d=legal.find(x=>x.kind===body.kind&&x.version===body.version&&x.sha256===body.sha256&&x.locale===body.locale);if(!d||body.accepted!==true)return reject();
    await query('insert into bootik.bk_legal_acceptances(organization_id,app_id,user_id,document_kind,version,sha256,locale) values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing',[s.organization_id,s.app_id,s.user_id,d.kind,d.version,d.sha256,d.locale]);
   }else if(['discovery','tour'].includes(body.step)){
    if(firstUse.documents.some(d=>!d.accepted))return reject(403);
    await query('select bootik.bk_onboarding_step($1,$2,$3,$4)',[s.organization_id,s.app_id,s.user_id,body.step]);
   }else return reject();return {status:200,body:await onboarding(s)};
  }
  if(firstUse?.documents.some(d=>!d.accepted))return reject(403);
  if(route!=='operation'||!validId(body.site_id)||!body.payload||typeof body.payload!=='object'||Array.isArray(body.payload))return reject();
  const site=body.site_id,p=body.payload,action=body.action;
  const scope=[s.organization_id,s.app_id,s.user_id,site];
  await query('select bootik.bk_assert_scope($1,$2,$3,$4)',scope);
  if(!['security-state','admin-action','security-audit','recovery-list','recovery-complete','member-request','member-requests','notification-list','notification-read','notification-preference'].includes(action))await query('select bootik.bk_bind_device_site($1,$2,$3,$4,$5)',[...scope,s.device_session_id]);
  // Assigned delivery function or promoter rights are rechecked in SQL.
  if(action==='network-delivery-document'){
   if(!enableB2BDeliveryDocs)return reject(503);
   if((['document-issue','logistics-issue'].includes(p.kind)&&Object.hasOwn(p,'fiscal')&&p.fiscal!==false)||!validId(p.activity_id)||!['route-options','route-create','route-add','route-view','proof-register','document-issue','order-documents','document-profile-read','document-profile-save','logistics-issue','logistics-sign','logistics-verify','logistics-paper-upload','logistics-paper-read','logistics-discrepancy-report'].includes(p.kind))return reject();
   if(p.kind==='document-profile-save'&&p.header)for(const field of ['logo_base64','stamp_base64']){
    if(!Object.hasOwn(p.header,field)||p.header[field]==='')continue;
    const encoded=p.header[field];
    if(typeof encoded!=='string'||encoded.length>16384||!(/^[A-Za-z0-9+/]+={0,2}$/).test(encoded))return reject();
    const bytes=Buffer.from(encoded,'base64');
    if(bytes.length<45||bytes.length>12288||bytes.toString('base64')!==encoded
      ||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.readUInt32BE(8)!==13
      ||bytes.toString('ascii',12,16)!=='IHDR'||bytes.readUInt32BE(16)<1||bytes.readUInt32BE(16)>384
      ||bytes.readUInt32BE(20)<1||bytes.readUInt32BE(20)>384
      ||bytes.subarray(-12).toString('hex')!=='0000000049454e44ae426082')return reject();
   }
   const result=(await first('select bootik.bk_b2b_delivery_document($1,$2,$3,$4,$5,$6::jsonb) as data',[...scope,p.activity_id,JSON.stringify(p)]))?.data;
   if(!result||typeof result!=='object'||Array.isArray(result))return reject(503);
   return {status:200,body:{app_id:'BOOTIK',organization_id:s.organization_id,member_id:s.user_id,site_id:site,action,state:'acknowledged',result}};
  }
  const permissionAction=['attendance-record','attendance-state'].includes(action)?'activities':['crm-profile-save','crm-profiles','crm-purchases','loyalty-state','loyalty-action','wheel-state','wheel-draft'].includes(action)?'partners':['support-state','support-message'].includes(action)?'support':action==='cash-receipts'?'cash-state':['business-overview','site-summary','stock-forecast','finance-state','finance-account-create','finance-post','objective-state','objective-create','charge-state','charge-action','credit-state','credit-action','return-state','return-action','staff-state','staff-action'].includes(action)?'dashboard':['followup-list','followup-action','network-links','network-invitation','network-trade'].includes(action)?'partners':action==='purchase-group-create'?'purchase-create':action==='purchase-group-list'?'purchases':action;
  const permission=await first('select bootik.bk_permits_operation($1,$2,$3,$4,$5::jsonb) as allowed',[s.organization_id,s.app_id,s.user_id,permissionAction,JSON.stringify(p)]);if(!permission?.allowed)return reject(403);
  const resource=await first('select bootik.bk_resource_gate($1,$2,$3,$4,$5,$6::jsonb) as allowed',[...scope,permissionAction,JSON.stringify(p)]);if(!resource?.allowed){if(['sync-sale','sync-item-sale','sync-stock'].includes(action)&&validId(p.idempotency_key))return {status:200,body:{app_id:'BOOTIK',organization_id:s.organization_id,member_id:s.user_id,site_id:site,action,event_id:p.idempotency_key,state:'rejected',result:{reason:'BOOTIK_SCOPE_DENIED'}}};return reject(403)}
  let result;
  if(action==='entitlement'&&allowed.has(p.universe))result=await first("select bootik.bk_has_entitlement($1,$2,$3) as active,bootik.bk_effective_plan($1,$2,$3) as plan,bootik.bk_has_capability($1,$2,$3,'consolidation') as consolidation,bootik.bk_has_capability($1,$2,$3,'automated_reorder') as automated_reorder,'BOOTIK-V1.1-20261126' as matrix_version,(select jsonb_object_agg(k,bootik.bk_has_capability($1,$2,$3,k)) from unnest(array['sales','stock','purchases','crm','finance','delivery','profile','exports','audit','security','ai_basic','consolidation','advanced_delegation','advanced_forecast','automated_reorder','advanced_analytics']) k) as capabilities",[s.organization_id,s.app_id,p.universe]);
  else if(action==='attendance-state'&&validId(p.activity_id)&&typeof p.team==='boolean'){
   result=(await first('select bootik.bk_attendance_state($1,$2,$3,$4,$5,$6) as data',[...scope,p.activity_id,p.team])).data;
  }
  else if(action==='attendance-record'&&validId(p.activity_id)&&validId(p.request_id)&&['clock_in','break_start','break_end','clock_out'].includes(p.kind)){
   if(['latitude','longitude','accuracy_m'].some(k=>p[k]!=null&&(typeof p[k]!=='number'||!Number.isFinite(p[k])))||(p.gps_at!=null&&(typeof p.gps_at!=='string'||p.gps_at.length>40)))return reject();
   const data={kind:p.kind,latitude:p.latitude??null,longitude:p.longitude??null,accuracy_m:p.accuracy_m??null,gps_at:p.gps_at??null};
   result=await first('select bootik.bk_attendance_record($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id',[...scope,p.activity_id,p.request_id,JSON.stringify(data)]);
  }
  else if(action==='staff-state'&&validId(p.activity_id)){
   result=(await first('select bootik.bk_staff_state($1,$2,$3,$4,$5) as data',[...scope,p.activity_id])).data;
  }
  else if(action==='staff-action'&&validId(p.activity_id)&&validId(p.request_id)&&validId(p.member_id)&&['shift','rule','commission','bonus','advance'].includes(p.kind)){
   const data={kind:p.kind,member_id:p.member_id,reason:clean(p.reason,500,true)};
   if(p.kind==='shift'){if(!/^\d{4}-\d{2}-\d{2}$/.test(p.day)||!/^\d{2}:\d{2}$/.test(p.start)||!/^\d{2}:\d{2}$/.test(p.end))return reject();Object.assign(data,{day:p.day,start:p.start,end:p.end});}
   if(p.kind==='rule'){if(typeof p.enabled!=='boolean'||!Number.isSafeInteger(p.rate_bps))return reject();Object.assign(data,{enabled:p.enabled,rate_bps:p.rate_bps});}
   if(p.kind==='commission'){if(!validId(p.checkout_id))return reject();data.checkout_id=p.checkout_id;}
   if(['bonus','advance'].includes(p.kind)){if(!Number.isSafeInteger(p.amount_fcfa))return reject();data.amount_fcfa=p.amount_fcfa;}
   result=await first('select bootik.bk_staff_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id',[...scope,p.activity_id,p.request_id,JSON.stringify(data)]);
  }
  else if(action==='loyalty-state'&&validId(p.activity_id)){
   result=(await first('select bootik.bk_loyalty_state($1,$2,$3,$4,$5) as data',[...scope,p.activity_id])).data;
  }
  else if(action==='loyalty-action'&&validId(p.activity_id)&&validId(p.request_id)&&['rule','enroll','award','redeem'].includes(p.kind)){
   let data;
   if(p.kind==='rule'){if(typeof p.enabled!=='boolean'||![p.threshold_fcfa,p.points_per_threshold,p.referral_points,p.expiry_days].every(Number.isSafeInteger))return reject();data={kind:p.kind,enabled:p.enabled,threshold_fcfa:p.threshold_fcfa,points_per_threshold:p.points_per_threshold,referral_points:p.referral_points,expiry_days:p.expiry_days,terms_version:clean(p.terms_version,80,true),terms_text:clean(p.terms_text,2000,true)};}
   if(p.kind==='enroll'){if(!validId(p.customer_id)||(p.referral_code&&!validId(p.referral_code)))return reject();data={kind:p.kind,customer_id:p.customer_id,referral_code:p.referral_code||'',consent_reference:clean(p.consent_reference,500,true),terms_version:clean(p.terms_version,80,true)};}
   if(p.kind==='award'){if(!validId(p.checkout_id)||!['purchase','referral'].includes(p.award_kind))return reject();data={kind:p.kind,checkout_id:p.checkout_id,award_kind:p.award_kind};}
   if(p.kind==='redeem'){if(!validId(p.award_id)||!Number.isSafeInteger(p.points)||p.points<=0)return reject();data={kind:p.kind,award_id:p.award_id,points:p.points,reference:clean(p.reference,500,true)};}
   result=await first('select bootik.bk_loyalty_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id',[...scope,p.activity_id,p.request_id,JSON.stringify(data)]);
  }
  else if(action==='crm-purchases'&&validId(p.activity_id)&&validId(p.customer_id)){
   await query("select bootik.bk_assert_business_scope($1,$2,$3,$4,$5,'partners')",[...scope,p.activity_id]);
   const customer=await first("select id,display_name from bootik.bk_customers where organization_id=$1 and app_id=$2 and activity_id=$3 and id=$4",[s.organization_id,s.app_id,p.activity_id,p.customer_id]);if(!customer)return reject(403);
   const data=await first("with sales as (select c.id,c.created_at,c.total_fcfa,c.cash_fcfa,c.noncash_fcfa,c.credit_fcfa,c.receipt_snapshot->>'number' as number from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id where r.organization_id=$1 and r.app_id=$2 and r.location_id=$3 and r.activity_id=$4 and c.customer_id=$5), recent as (select * from sales order by created_at desc,id limit 100) select count(*) as purchase_count,coalesce(sum(total_fcfa),0)::text as total_fcfa,coalesce(sum(cash_fcfa),0)::text as cash_fcfa,coalesce(sum(noncash_fcfa),0)::text as noncash_declared_fcfa,coalesce(sum(credit_fcfa),0)::text as original_credit_fcfa,case when count(*)>0 then round(sum(total_fcfa)::numeric/count(*))::text end as average_basket_fcfa,coalesce((select jsonb_agg(jsonb_build_object('id',id,'created_at',created_at,'number',number,'total_fcfa',total_fcfa::text,'cash_fcfa',cash_fcfa::text,'noncash_declared_fcfa',noncash_fcfa::text,'original_credit_fcfa',credit_fcfa::text) order by created_at desc,id) from recent),'[]'::jsonb) as items from sales",[s.organization_id,s.app_id,site,p.activity_id,p.customer_id]);
   result={customer,...data};
  }
  else if(action==='crm-profiles'&&validId(p.activity_id)){
   result=(await first('select bootik.bk_crm_profiles($1,$2,$3,$4,$5) as data',[...scope,p.activity_id])).data;
  }
  else if(action==='crm-profile-save'&&validId(p.activity_id)&&validId(p.request_id)&&validId(p.customer_id)&&['new','active','loyal','inactive','at_risk','professional'].includes(p.segment)&&['unknown','granted','withdrawn'].includes(p.consent)&&['none','whatsapp','phone','email'].includes(p.channel)){
   const data={customer_id:p.customer_id,segment:p.segment,consent:p.consent,channel:p.channel,note:clean(p.note,500,false),reason:clean(p.reason,500,true)};
   result=await first('select bootik.bk_crm_profile_save($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id',[...scope,p.activity_id,p.request_id,JSON.stringify(data)]);
  }
  else if(['objective-state','charge-state'].includes(action)&&validId(p.activity_id)){
   const statement=action==='objective-state'?'select bootik.bk_objective_state($1,$2,$3,$4,$5) as data':'select bootik.bk_charge_state($1,$2,$3,$4,$5) as data';
   result=(await first(statement,[...scope,p.activity_id])).data;
  }
  else if(['objective-create','charge-action'].includes(action)&&validId(p.activity_id)&&validId(p.request_id)){
   const statement=action==='objective-create'?'select bootik.bk_objective_create($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id':'select bootik.bk_charge_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id';
   const fields=action==='objective-create'?['period_type','period_start','target_fcfa','reason']:p.kind==='plan'?['kind','label','category','cadence','first_due','ends_on','expected_fcfa','cost_center']:p.kind==='occurrence'?['kind','plan_id','due_date','actual_fcfa','reference']:p.kind==='settle'?['kind','occurrence_id','entry_id']:[];
   if(!fields.length||fields.some(k=>typeof p[k]!=='string'||p[k].length>500))return reject();
   const data=Object.fromEntries(fields.map(k=>[k,p[k]]));
   result=await first(statement,[...scope,p.activity_id,p.request_id,JSON.stringify(data)]);
  }
  else if(action==='return-state'&&validId(p.activity_id)){
   result=(await first('select bootik.bk_return_state($1,$2,$3,$4,$5) as data',[...scope,p.activity_id])).data;
  }
  else if(action==='return-action'&&validId(p.activity_id)&&validId(p.request_id)&&['receive','refund'].includes(p.kind)){
   if(p.kind==='receive'&&(!validId(p.checkout_id)||!validId(p.sale_id)||typeof p.quantity!=='number'||!Number.isFinite(p.quantity)||p.quantity<=0||!['sellable','blocked'].includes(p.disposition)))return reject();
   if(p.kind==='refund'&&(!validId(p.return_id)||!validId(p.movement_id)))return reject();
   const data=p.kind==='receive'?{kind:p.kind,checkout_id:p.checkout_id,sale_id:p.sale_id,quantity:p.quantity,disposition:p.disposition,reason:clean(p.reason,500,true)}:{kind:p.kind,return_id:p.return_id,movement_id:p.movement_id};
   result=await first('select bootik.bk_return_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id',[...scope,p.activity_id,p.request_id,JSON.stringify(data)]);
  }
  else if(action==='credit-state'&&validId(p.activity_id)){
   result=(await first('select bootik.bk_credit_state($1,$2,$3,$4,$5) as data',[...scope,p.activity_id])).data;
  }
  else if(action==='credit-action'&&validId(p.activity_id)&&validId(p.request_id)&&['limit','settle'].includes(p.kind)){
   const data=p.kind==='limit'?{kind:p.kind,customer_id:p.customer_id,limit_fcfa:p.limit_fcfa,reason:clean(p.reason,500,true)}:{kind:p.kind,checkout_id:p.checkout_id,entry_id:p.entry_id};
   if(p.kind==='limit'&&(!validId(p.customer_id)||typeof p.limit_fcfa!=='string'||!/^\d{1,16}$/.test(p.limit_fcfa)))return reject();
   if(p.kind==='settle'&&(!validId(p.checkout_id)||!validId(p.entry_id)))return reject();
   result=await first('select bootik.bk_credit_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id',[...scope,p.activity_id,p.request_id,JSON.stringify(data)]);
  }
  else if(action==='finance-state'&&validId(p.activity_id)&&[30,90,365].includes(p.days)&&Array.isArray(p.sites)&&p.sites.length>=1&&p.sites.length<=50&&p.sites.every(validId)){
   result=(await first('select bootik.bk_finance_state($1,$2,$3,$4,$5,$6::uuid[],$7) as data',[...scope,p.activity_id,p.sites,p.days])).data;
  }
  else if(action==='finance-account-create'&&validId(p.activity_id)&&validId(p.request_id)&&typeof p.category==='string'){
   result=await first('select bootik.bk_finance_account_create($1,$2,$3,$4,$5,$6,$7,$8,$9) as account_id',[...scope,p.activity_id,p.request_id,clean(p.code,20,true),clean(p.label,120,true),p.category]);
  }
  else if(action==='finance-post'&&validId(p.activity_id)&&validId(p.request_id)&&Array.isArray(p.lines)&&p.lines.length>=2&&p.lines.length<=20&&p.lines.every(x=>x&&validId(x.account_id)&&typeof x.debit_fcfa==='string'&&typeof x.credit_fcfa==='string')){
   const data={journal:p.journal,label:clean(p.label,200,true),source_kind:p.source_kind,source_id:p.source_id??null,entry_date:p.entry_date??null,lines:p.lines.map(x=>({account_id:x.account_id,debit_fcfa:x.debit_fcfa,credit_fcfa:x.credit_fcfa}))};
   result=await first('select bootik.bk_finance_post($1,$2,$3,$4,$5,$6,$7::jsonb) as entry_id',[...scope,p.activity_id,p.request_id,JSON.stringify(data)]);
  }
  else if(action==='business-overview'&&validId(p.activity_id)&&[1,7,30].includes(p.days)){
   result=(await first('select bootik.bk_business_overview($1,$2,$3,$4,$5,$6) as data',[...scope,p.activity_id,p.days])).data;
  }
  else if(action==='site-summary'&&s.role==='promoteur'&&allowed.has(p.universe)&&[1,7,30].includes(p.days)){
   // Reuse full business-scope guards for each active activity. Do not count unentitled activities.
   const state=await first("select bootik.bk_has_capability($1,$2,$3,'finance') as enabled",[s.organization_id,s.app_id,p.universe]);if(state?.enabled!==true)return reject(403);
   result=await first("with eligible as (select a.id from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and al.location_id=$4 and a.universe_code=$5 and a.status='active' and bootik.bk_can_access_activity($1,$2,$3,$4,a.id) and bootik.bk_resource_activity_access($1,$2,$3,$4,a.id)), sold as (select count(*)::text as sales_lines,coalesce(sum(s.total_fcfa),0)::text as revenue_fcfa from bootik.bk_sales s join eligible e on e.id=s.activity_id where s.organization_id=$1 and s.app_id=$2 and s.location_id=$4 and s.created_at>=(((now() at time zone 'Africa/Douala')::date-($6::int-1))::timestamp at time zone 'Africa/Douala') and s.created_at<=now())  , flags as (select bootik.bk_has_capability($1,$2,$5,'consolidation') as premium,bootik.bk_has_capability($1,$2,$5,'stock') as stock_allowed), physical as (select count(distinct (b.activity_id,b.item_id)) filter(where b.quantity_on_hand>0)::text as stocked_references,count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)::text as unknown_cost_balances,case when count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)>0 then null else coalesce(sum(b.quantity_on_hand*b.unit_cost_fcfa),0)::text end as physical_value_fcfa from bootik.bk_inventory_balances b join eligible e on e.id=b.activity_id where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and (select premium and stock_allowed from flags)), transit as (select count(*)::text as outgoing_open_transfers,count(*) filter(where t.unit_cost_snapshot_fcfa is null)::text as unknown_cost_transfers,case when count(*) filter(where t.unit_cost_snapshot_fcfa is null)>0 then null else coalesce(sum((t.quantity-t.received)*t.unit_cost_snapshot_fcfa),0)::text end as transit_value_fcfa from bootik.bk_stock_transfers t join eligible e on e.id=t.activity_id join bootik.bk_inventory_balances b on (b.id,b.organization_id,b.app_id,b.activity_id,b.location_id)=(t.source_balance,t.organization_id,t.app_id,t.activity_id,t.source_site) where t.organization_id=$1 and t.app_id=$2 and t.source_site=$4 and t.quantity>t.received and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and (select premium and stock_allowed from flags)), posted_rows as (select f.id,f.activity_id,f.lines from bootik.bk_finance_entries f join eligible e on e.id=f.activity_id where f.organization_id=$1 and f.app_id=$2 and f.location_id=$4 and f.entry_date between (now() at time zone 'Africa/Douala')::date-($6::int-1) and (now() at time zone 'Africa/Douala')::date and (select premium from flags)), posted as (select count(*)::text as posted_entries from posted_rows), ledger as (select coalesce(sum((ln->>'debit_fcfa')::numeric),0)::text as debit_fcfa,coalesce(sum((ln->>'credit_fcfa')::numeric),0)::text as credit_fcfa,coalesce(sum(case when ac.category='revenue' then (ln->>'credit_fcfa')::numeric-(ln->>'debit_fcfa')::numeric else 0 end),0)::text as revenue_fcfa,coalesce(sum(case when ac.category='expense' then (ln->>'debit_fcfa')::numeric-(ln->>'credit_fcfa')::numeric else 0 end),0)::text as expense_fcfa,count(*) filter(where ac.id is null)::text as unmatched_lines from posted_rows f cross join lateral jsonb_array_elements(f.lines) ln left join bootik.bk_finance_accounts ac on ac.id=(ln->>'account_id')::uuid and ac.organization_id=$1 and ac.app_id=$2 and ac.activity_id=f.activity_id) select $5::text as universe,$6::int as days,now() as as_of,(select count(*)::int from eligible) as activity_count,sold.*,case when (select premium from flags) then jsonb_build_object('posted_entries',posted.posted_entries,'ledger',to_jsonb(ledger)||jsonb_build_object('start_date',((now() at time zone 'Africa/Douala')::date-($6::int-1))::text,'end_date',(now() at time zone 'Africa/Douala')::date::text),'inventory',case when (select stock_allowed from flags) then to_jsonb(physical)||to_jsonb(transit) else null end) else null end as consolidation from sold cross join physical cross join transit cross join posted cross join ledger",[...scope,p.universe,p.days]);
  }
  else if(action==='stock-forecast'&&validId(p.activity_id)&&[7,30].includes(p.days)&&Number.isInteger(p.lead_days)&&p.lead_days>=1&&p.lead_days<=90){
   await query("select bootik.bk_assert_business_scope($1,$2,$3,$4,$5,'dashboard')",[...scope,p.activity_id]);
   // Complete local calendar days only; zero or insufficient history is explicitly unknown.
   const rows=(await query("with period as (select ((now() at time zone 'Africa/Douala')::date::timestamp at time zone 'Africa/Douala') as until_at,(((now() at time zone 'Africa/Douala')::date-$6::int)::timestamp at time zone 'Africa/Douala') as since_at), sold as (select b.item_id,sum(s.quantity) filter(where s.created_at>=p.since_at and s.created_at<p.until_at) as sold,min(s.created_at) as first_sale from bootik.bk_sales s join bootik.bk_inventory_balances b on (b.id,b.organization_id,b.app_id,b.activity_id,b.location_id)=(s.balance_id,s.organization_id,s.app_id,s.activity_id,s.location_id) cross join period p where s.organization_id=$1 and s.app_id=$2 and s.location_id=$4 and s.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,$5) and s.created_at<p.until_at group by b.item_id), stock as (select c.id,c.display_name,c.base_unit_code,r.safety_quantity,r.target_quantity,coalesce(sum(case when b.id is null or (b.lot_id is not null and (l.quality_state is distinct from 'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end),0) as available from bootik.bk_catalog_items c join bootik.bk_reorder_policies r on (r.item_id,r.organization_id,r.app_id,r.activity_id)=(c.id,c.organization_id,c.app_id,c.activity_id) and r.location_id=$4 left join bootik.bk_inventory_balances b on (b.item_id,b.organization_id,b.app_id,b.activity_id)=(c.id,c.organization_id,c.app_id,c.activity_id) and b.location_id=$4 left join bootik.bk_product_lots l on (l.id,l.item_id,l.organization_id,l.app_id,l.activity_id)=(b.lot_id,b.item_id,b.organization_id,b.app_id,b.activity_id) where c.organization_id=$1 and c.app_id=$2 and c.activity_id=$5 and c.status='active' and not c.is_serialized group by c.id,c.display_name,c.base_unit_code,r.safety_quantity,r.target_quantity), incoming as (select b.item_id,sum(o.quantity-o.received_quantity) as outstanding from bootik.bk_purchase_orders o join bootik.bk_inventory_balances b on (b.id,b.organization_id,b.app_id,b.activity_id,b.location_id)=(o.balance_id,o.organization_id,o.app_id,o.activity_id,o.location_id) where o.organization_id=$1 and o.app_id=$2 and o.location_id=$4 and o.activity_id=$5 and o.received_quantity<o.quantity group by b.item_id), estimates as (select t.*,s.sold,coalesce(i.outstanding,0) as outstanding,case when s.first_sale<=p.since_at and s.sold>0 then s.sold/$6::numeric end as daily from stock t left join sold s on s.item_id=t.id left join incoming i on i.item_id=t.id cross join period p) select id as item_id,display_name,base_unit_code,available::text,outstanding::text as open_purchase_quantity,case when daily is null then 'insufficient_history' else 'estimate' end as status,round(daily,6)::text as daily_demand,round(available/nullif(daily,0),2)::text as days_to_stockout,case when daily is not null then available-daily*$7::int<=safety_quantity end as at_risk,case when daily is not null then round(greatest(0,target_quantity-available+daily*$7::int),6)::text end as suggested_before_inbound from estimates order by (daily is not null and available-daily*$7::int<=safety_quantity) desc nulls last,display_name,id limit 201",[...scope,p.activity_id,p.days,p.lead_days])).rows;
   result={activity_id:p.activity_id,history_days:p.days,lead_days:p.lead_days,as_of:new Date(now()).toISOString(),method:'recorded_sales_complete_days',inbound_included:false,open_purchase_timing:'unknown',requires_human_approval:true,truncated:rows.length>200,items:rows.slice(0,200)};
  }
  else if(action==='network-trade'&&validId(p.activity_id)&&s.role==='promoteur'&&['consign-list','consign-receipt','consign-request','consign-accept','consign-ship','consign-receive','consign-cancel'].includes(p.kind)){
   if(p.kind!=='consign-list'&&!validId(p.request_id))return reject();
   if(p.kind==='consign-request'&&(!validId(p.link_id)||!validId(p.balance_id)))return reject();
   if(!['consign-list','consign-receipt','consign-request'].includes(p.kind)&&!validId(p.return_id))return reject();
   if(p.kind==='consign-accept'&&!validId(p.balance_id))return reject();
   result=(await first('select bootik.bk_consignment_return($1,$2,$3,$4,$5,$6::jsonb) as data',[...scope,p.activity_id,JSON.stringify(p)])).data;
  }
  else if(action==='network-trade'&&validId(p.activity_id)&&s.role==='promoteur'&&['list','publish','hide','submit','approve','reject','ship','receive','counter','accept-counter','cancel','submit-batch','close-remainder','request-return','approve-return','reject-return','ship-return','receive-return','record-settlement'].includes(p.kind)){
   if(p.kind!=='list'&&!validId(p.request_id))return reject();
   result=(await first('select bootik.bk_network_trade($1,$2,$3,$4,$5,$6::jsonb) as data',[...scope,p.activity_id,JSON.stringify(p)])).data;
  }
  else if(action==='network-invitation'&&validId(p.activity_id)&&s.role==='promoteur'&&['list','issue','claim','approve','decline'].includes(p.kind)){
   if(p.kind==='issue'&&(!validId(p.request_id)||typeof p.family!=='string'||p.family.length>80)||p.kind==='claim'&&!validId(p.code)||['approve','decline'].includes(p.kind)&&!validId(p.invitation_id))return reject();
   result=(await first('select bootik.bk_network_invitation($1,$2,$3,$4,$5,$6::jsonb) as data',[...scope,p.activity_id,JSON.stringify(p)])).data;
  }
  else if(action==='network-links'&&validId(p.activity_id)){
   result=(await first('select bootik.bk_network_links($1,$2,$3,$4,$5) as data',[...scope,p.activity_id])).data;
  }
  else if(action==='followup-list'&&validId(p.activity_id)){
   result=(await first('select bootik.bk_followup_list($1,$2,$3,$4,$5) as data',[...scope,p.activity_id])).data;
  }
  else if(action==='followup-action'&&validId(p.activity_id)&&validId(p.request_id)&&['create','complete'].includes(p.kind)){
   const data={kind:p.kind,note:clean(p.note,500,true)};
   if(p.kind==='create'){if(!validId(p.partner_id)||!['customer','supplier'].includes(p.partner_kind)||typeof p.due_date!=='string')return reject();Object.assign(data,{partner_kind:p.partner_kind,partner_id:p.partner_id,due_date:p.due_date});}
   else{if(!validId(p.task_id))return reject();data.task_id=p.task_id;}
   result=await first('select bootik.bk_followup_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id',[...scope,p.activity_id,p.request_id,JSON.stringify(data)]);
  }
  else if(action==='security-state'){
   const sessions=(await query("select device_session_id,installation_id,platform,created_at,expires_at,refresh_expires_at,device_session_id=$4 as current from bootik.bk_sessions where organization_id=$1 and app_id=$2 and user_id=$3 and revoked_at is null and (expires_at>now() or refresh_expires_at>now()) order by created_at desc",[s.organization_id,s.app_id,s.user_id,s.device_session_id])).rows;
   const limit=await first('select coalesce((select max_member_sessions from bootik.bk_security_settings where organization_id=$1 and app_id=$2),2) as max_sessions,coalesce((select offline_minutes from bootik.bk_security_settings where organization_id=$1 and app_id=$2),15) as offline_minutes',[s.organization_id,s.app_id]);const siteLimit=await first('select coalesce((select max_devices from bootik.bk_site_device_policy where organization_id=$1 and app_id=$2 and location_id=$3),2) as max_site_devices',[s.organization_id,s.app_id,site]);
   const fullSite=await first('select not activity_restricted as allowed from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',scope);const siteDevices=s.role==='promoteur'&&fullSite?.allowed?(await query("select distinct on (ss.device_session_id) ss.device_session_id,ss.installation_id,ss.platform,ss.user_id,ss.created_at,ss.device_session_id=$4 as current from bootik.bk_device_site_bindings d join bootik.bk_sessions ss using(device_session_id) where d.organization_id=$1 and d.app_id=$2 and d.location_id=$3 and ss.revoked_at is null and (ss.expires_at>now() or ss.refresh_expires_at>now()) order by ss.device_session_id,ss.created_at desc",[s.organization_id,s.app_id,site,s.device_session_id])).rows:[];result={sessions,site_devices:siteDevices,...limit,...siteLimit};
  }
  else if(action==='notification-list'){
   const rows=(await query('select * from bootik.bk_notification_inbox($1,$2,$3,$4) limit 100',scope)).rows;
   const pref=await first('select coalesce((select approval_enabled from bootik.bk_notification_preferences where organization_id=$1 and app_id=$2 and user_id=$3),true) as approval_enabled',scope.slice(0,3));
   result={items:rows,approval_enabled:pref.approval_enabled};
  }
  else if(action==='notification-read'&&validId(p.event_id))result=await first('select bootik.bk_notification_read($1,$2,$3,$4,$5) as read',[...scope,p.event_id]);
  else if(action==='notification-preference'&&typeof p.approval_enabled==='boolean'){
   await query('insert into bootik.bk_notification_preferences(organization_id,app_id,user_id,approval_enabled) values($1,$2,$3,$4) on conflict(organization_id,app_id,user_id) do update set approval_enabled=excluded.approval_enabled',[...scope.slice(0,3),p.approval_enabled]);result={approval_enabled:p.approval_enabled};
  }
  else if(action==='approval-own-state'){
   result={requests:(await query("select q.id,q.activity_id,q.kind,q.amount_fcfa,q.payload,q.created_at,case when q.kind='purchase-pay' and exists(select 1 from bootik.bk_supplier_payments p where p.id=q.id and p.actor=q.actor) then 'executed' when q.kind in ('cash-movement','cash-close') and exists(select 1 from bootik.bk_cash_operation_receipts p where p.id=q.id and p.actor=q.actor and p.organization_id=q.organization_id and p.app_id=q.app_id) then 'executed' else q.state end as state from bootik.bk_approval_requests q where q.organization_id=$1 and q.app_id=$2 and q.actor=$3 and q.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,q.activity_id) order by q.created_at desc limit 100",scope)).rows};
  }
  else if(action==='approval-execute'&&validId(p.approval_id)){
   const q=await first("select id,activity_id,kind,amount_fcfa,payload,state from bootik.bk_approval_requests where organization_id=$1 and app_id=$2 and actor=$3 and location_id=$4 and id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,activity_id)",[...scope,p.approval_id]);if(!q||q.state!=='approved')return reject(403);
   const a=q.kind==='purchase-pay'?'purchase-pay':'cash-action';const data=q.kind==='purchase-pay'?{...q.payload,payment_id:q.id,amount_fcfa:Number(q.amount_fcfa)}:q.kind==='cash-close'?{kind:'close',activity_id:q.activity_id,request_id:q.id,session_id:q.payload.session_id,counted_close_fcfa:Number(q.payload.counted_close_fcfa),reason:q.payload.reason}:{...q.payload,kind:'movement',activity_id:q.activity_id,request_id:q.id,amount_fcfa:Number(q.amount_fcfa)};
   const out=await handle('operation',{app_id:'BOOTIK',site_id:site,action:a,payload:data},token,rateKey);
   if(out.status!==200||out.body?.result?.[q.kind==='purchase-pay'?'payment_id':q.kind==='cash-close'?'session_id':'movement_id']!==(q.kind==='cash-close'?q.payload.session_id:q.id))return reject(out.status===200?403:out.status);
   result={approval_id:q.id,state:'executed'};
  }
  else if(action==='approval-state'&&s.role==='promoteur'){
   if(!securityDb)return reject(503);const full=await first('select not activity_restricted as allowed from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',scope);if(!full?.allowed)return reject(403);
   result={policies:(await securityDb.query('select activity_id,kind,threshold_fcfa from bootik.bk_approval_policies where organization_id=$1 and app_id=$2 and location_id=$3 order by activity_id,kind',[s.organization_id,s.app_id,site])).rows,requests:(await securityDb.query("select id,activity_id,actor,kind,amount_fcfa,payload,state,created_at from bootik.bk_approval_requests where organization_id=$1 and app_id=$2 and location_id=$3 and state='pending' order by created_at limit 100",[s.organization_id,s.app_id,site])).rows};
  }
  else if(action==='approval-admin'&&s.role==='promoteur'&&validId(p.request_id)&&['policy','decide'].includes(p.kind)){
   if(!securityDb)return reject(503);const data={kind:p.kind,reason:clean(p.reason,500,true)};
   if(p.kind==='policy'){if(!validId(p.activity_id)||!['purchase-pay','cash-movement','cash-close'].includes(p.operation_kind)||!Number.isSafeInteger(p.threshold_fcfa)||p.threshold_fcfa<0)return reject();Object.assign(data,{activity_id:p.activity_id,operation_kind:p.operation_kind,threshold_fcfa:p.threshold_fcfa})}
   else{if(!validId(p.approval_id)||!['approved','refused'].includes(p.decision))return reject();Object.assign(data,{approval_id:p.approval_id,decision:p.decision})}
   result=(await securityDb.query('select bootik.bk_approval_admin($1,$2,$3,$4,$5,$6::jsonb) as result',[...scope,p.request_id,JSON.stringify(data)])).rows[0].result;
  }
  else if(action==='resource-state'&&s.role==='promoteur'){
   if(!securityDb)return reject(503);const unrestricted=await first('select not activity_restricted as allowed from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4',scope);if(!unrestricted?.allowed)return reject(403);const rows=(await securityDb.query("select id,activity_id,code,label,'workstation' as kind from bootik.bk_workstations where organization_id=$1 and app_id=$2 and location_id=$3 union all select id,activity_id,code,label,'territory' from bootik.bk_territories where organization_id=$1 and app_id=$2 and location_id=$3 union all select id,activity_id,code,name,'register' from bootik.bk_registers where organization_id=$1 and app_id=$2 and location_id=$3 union all select id,activity_id,location_code,label,'storage' from bootik.bk_storage_locations where organization_id=$1 and app_id=$2 and location_id=$3 order by kind,label",[s.organization_id,s.app_id,site])).rows;result={resources:rows};
  }
  else if(action==='resource-admin'&&s.role==='promoteur'&&validId(p.request_id)&&['workstation','territory','link-register','assign'].includes(p.kind)){
   if(!securityDb)return reject(503);const data={kind:p.kind,reason:clean(p.reason,500,true)};
   if(['workstation','territory'].includes(p.kind)){if(!validId(p.activity_id))return reject();Object.assign(data,{activity_id:p.activity_id,code:clean(p.code,20,true).toUpperCase(),label:clean(p.label,120,true)})}
   else if(p.kind==='link-register'){if(!validId(p.register_id)||!validId(p.workstation_id))return reject();Object.assign(data,{register_id:p.register_id,workstation_id:p.workstation_id})}
   else{if(!validId(p.member_id)||!['register','workstation','storage','territory'].includes(p.resource_kind)||!Array.isArray(p.resources)||p.resources.length>50||!p.resources.every(validId))return reject();Object.assign(data,{member_id:p.member_id,resource_kind:p.resource_kind,resources:[...new Set(p.resources)].sort()})}
   result=(await securityDb.query('select bootik.bk_resource_admin($1,$2,$3,$4,$5,$6::jsonb) as result',[...scope,p.request_id,JSON.stringify(data)])).rows[0].result;
  }
  else if(action==='member-requests'&&s.role==='promoteur'){
   if(!securityDb)return reject(503);
   result={requests:(await securityDb.query("select id,display_name,function_code,activities,state,created_at,completed_at,member_id from bootik.bk_member_requests where organization_id=$1 and app_id=$2 and location_id=$4 and requested_by=$3 order by created_at desc limit 100",scope)).rows};
  }
  else if(action==='member-request'&&s.role==='promoteur'&&validId(p.request_id)&&Array.isArray(p.activities)&&p.activities.length>0&&p.activities.length<=22&&p.activities.every(validId)){
   if(!securityDb)return reject(503);
   const data=[...scope,p.request_id,clean(p.name,160,true),clean(p.function_code,40,true),JSON.stringify([...new Set(p.activities)].sort()),clean(p.reason,500,true)];
   const v=(await securityDb.query('select bootik.bk_request_member($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9) as id',data)).rows[0];result={request_id:v.id,state:'pending'};
  }
  else if(action==='recovery-list'&&s.role==='promoteur'){
   if(!securityDb)return reject(503);result={requests:(await securityDb.query("select q.id,q.created_at,c.identifier,c.user_id from bootik.bk_recovery_requests q join bootik.bk_credentials c on c.identifier=q.identifier join bootik.bk_members m using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id<>$3 and m.active and m.role<>'promoteur' and q.processed_at is null and exists(select 1 from bootik.bk_member_sites ms where ms.organization_id=$1 and ms.app_id=$2 and ms.user_id=c.user_id and ms.location_id=$4) and not exists(select 1 from bootik.bk_member_sites ms where ms.organization_id=$1 and ms.app_id=$2 and ms.user_id=c.user_id and not exists(select 1 from bootik.bk_member_sites mine where mine.organization_id=$1 and mine.app_id=$2 and mine.user_id=$3 and mine.location_id=ms.location_id and not mine.activity_restricted)) order by q.created_at desc limit 100",scope)).rows};
  }
  else if(action==='recovery-complete'&&s.role==='promoteur'&&validId(p.recovery_id)&&['in_person','verified_internal'].includes(p.method)){
   if(!securityDb)return reject(503);const note=clean(p.note,500,true);if(note.length<10)return reject();
   if(p.identity_version!==undefined&&p.identity_version!==2)return reject();
   const versioned=p.identity_version===2;if(versioned&&!activationKeyValid(activationKey))return reject(503);
   const temporary=versioned?activationCode():randomBytes(18).toString('base64url'),salt=randomBytes(16).toString('hex');
   const statement=versioned?'select bootik.bk_complete_recovery_v2($1,$2,$3,$4,$5,$6,$7,$8,$9) as completed':'select bootik.bk_complete_recovery($1,$2,$3,$4,$5,$6,$7,$8,$9) as completed';
   const done=(await securityDb.query(statement,[...scope,p.recovery_id,p.method,note,salt,await verifier(versioned?activationInput(activationKey,salt,temporary):temporary,salt)])).rows[0].completed;
   result={completed:done,...(done?{temporary_password:temporary}:{})};
  }
  else if(action==='security-audit'&&s.role==='promoteur'){
   result={events:(await query("select id,action,target,actor,site_id,created_at from bootik.bk_security_audit where organization_id=$1 and app_id=$2 and (site_id=$4 or (site_id is null and actor=$3)) order by created_at desc limit 200",scope)).rows};
  }
  else if(action==='admin-action'&&validId(p.request_id)&&['session-revoke','member-scope','member-disable','session-limit','member-role','site-device-limit','offline-policy','member-period'].includes(p.kind)){
   const data={kind:p.kind,reason:clean(p.reason,500,true)};
   if(p.kind==='session-revoke'){if(!validId(p.device_session_id))return reject();data.device_session_id=p.device_session_id}
   else if(p.kind==='offline-policy'){if(!Number.isInteger(p.minutes)||p.minutes<1||p.minutes>15)return reject();data.minutes=p.minutes}
   else if(['session-limit','site-device-limit'].includes(p.kind)){if(!Number.isInteger(p.limit)||p.limit<1||p.limit>50)return reject();data.limit=p.limit}
   else{if(!validId(p.member_id))return reject();data.member_id=p.member_id;if(p.kind==='member-period'){for(const k of ['valid_from','valid_until']){const v=p[k];if(v===null){data[k]=null;continue}if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(v)||!Number.isFinite(Date.parse(v)))return reject();data[k]=new Date(v).toISOString()}if(data.valid_from&&data.valid_until&&data.valid_from>=data.valid_until)return reject()}if(p.kind==='member-role'){if(!['director','site_manager','stock_manager','buyer','cashier','accountant','auditor','delivery','territory_manager','sales','picker','collection','crm'].includes(p.function_code))return reject();data.function_code=p.function_code}if(p.kind==='member-scope'){if(!Array.isArray(p.activities)||p.activities.length>22||!p.activities.every(validId))return reject();data.activities=[...new Set(p.activities)].sort()}}
   if(!securityDb)return reject(503);result=(await securityDb.query('select bootik.bk_admin_action($1,$2,$3,$4,$5,$6::jsonb) as result',[...scope,p.request_id,JSON.stringify(data)])).rows[0].result;
  }
  else if(action==='trial'&&allowed.has(p.universe)&&plans.has(p.plan))result=await first('select bootik.bk_start_trial($1,$2,$3,$4,$5,$6) as expires_at',[...scope,p.universe,p.plan]);
  else if(action==='payment-intent'&&allowed.has(p.universe)&&plans.has(p.plan)&&[1,12].includes(p.months)&&['mtn_momo','orange_money'].includes(p.channel)&&validId(p.request_key)){
   const i=await first('select bootik.bk_prepare_subscription($1,$2,$3,$4,$5,$6,$7,$8,$9) as id',[...scope,p.universe,p.plan,p.months,p.channel,p.request_key]);
   result=await first('select id,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state from bootik.bk_payment_intents where id=$1',[i.id]);
  }
  else if(action==='payment-current'&&allowed.has(p.universe)){
   result={intent:await first("select id,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state,paid_period_id from bootik.bk_payment_intents where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4 and universe=$5 order by created_at desc limit 1",[...scope,p.universe])||null};
  }
  else if(action==='payment-status'&&validId(p.intent_id)){
   result=await first('select id,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state,paid_period_id from bootik.bk_payment_intents where id=$1 and organization_id=$2 and app_id=$3 and user_id=$4 and location_id=$5',[p.intent_id,...scope]);
   if(!result)return reject(403);
  }
  else if(action==='payment-debit'&&validId(p.intent_id)&&p.direction==='payer_debit'&&p.success===true&&typeof p.reference==='string'&&Number.isSafeInteger(p.amount_fcfa)&&typeof p.destination==='string'&&typeof p.provider_at==='string'&&typeof p.evidence_sha==='string'){
   result=await first('select bootik.bk_submit_debit($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as accepted',[...scope,p.intent_id,p.reference,p.amount_fcfa,p.destination,p.provider_at,p.evidence_sha]);
  }
  else if(action==='support'&&kinds.has(p.kind)&&typeof p.consent==='boolean')result=await first('select bootik.bk_request_support($1,$2,$3,$4,$5,$6) as request_id',[...scope,p.kind,p.consent]);
  else if(action==='support-state')result=(await first('select bootik.bk_support_state($1,$2,$3,$4) as data',scope)).data;
  else if(action==='support-message'&&validId(p.request_id)&&validId(p.ticket_id))result=await first('select bootik.bk_support_message($1,$2,$3,$4,$5,$6,$7) as event_id',[...scope,p.request_id,p.ticket_id,clean(p.message,2000,true)]);
  else if(action==='wheel-state'&&validId(p.activity_id))result=(await first('select bootik.bk_wheel_state($1,$2,$3,$4,$5) as data',[...scope,p.activity_id])).data;
  else if(action==='wheel-draft'&&validId(p.activity_id)&&validId(p.request_id)&&Array.isArray(p.prizes)&&p.prizes.length>=2&&p.prizes.length<=12){if(p.prizes.some(x=>!x||!Number.isSafeInteger(x.weight)))return reject();const data={name:clean(p.name,100,true),terms:clean(p.terms,2000,true),prizes:p.prizes.map(x=>({label:clean(x.label,100,true),weight:x.weight}))};result=await first('select bootik.bk_wheel_draft($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id',[...scope,p.activity_id,p.request_id,JSON.stringify(data)]);}
  else if(action==='support-cancel'&&validId(p.request_id))result=await first('select bootik.bk_cancel_support($1,$2,$3,$4,$5) as cancelled',[...scope,p.request_id]);
  else if(action==='sync-stock'&&validId(p.balance_id)&&validId(p.idempotency_key)&&['receipt','loss','count'].includes(p.stock_kind)&&typeof p.quantity==='number'&&Number.isFinite(p.quantity)&&p.quantity>=0&&typeof p.expected_version==='string'&&typeof p.reason==='string'){
   const receipt={app_id:'BOOTIK',organization_id:s.organization_id,member_id:s.user_id,site_id:site,action,event_id:p.idempotency_key};
   try{if(p.landed_cost_fcfa!=null&&(!Number.isSafeInteger(p.landed_cost_fcfa)||p.landed_cost_fcfa<0||p.stock_kind!=='receipt'))return reject();const v=await first('select bootik.bk_record_stock_event($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) as stock_event_id',[...scope,p.balance_id,p.idempotency_key,p.stock_kind,p.quantity,p.expected_version,p.reason,p.landed_cost_fcfa??null]);return {status:200,body:{...receipt,state:'acknowledged',result:v}}}
   catch(e){if(e?.code==='42501')return {status:200,body:{...receipt,state:'rejected',result:{reason:'BOOTIK_SCOPE_DENIED'}}};
    if(['BOOTIK_IDEMPOTENCY_CONFLICT','BOOTIK_STOCK_INSUFFICIENT','BOOTIK_STOCK_VERSION_CONFLICT','BOOTIK_LOT_UNAVAILABLE','BOOTIK_ENTITLEMENT_REQUIRED','BOOTIK_BALANCE_DENIED','BOOTIK_ACTIVITY_INACTIVE','BOOTIK_ITEM_UNAVAILABLE','BOOTIK_STOCK_EVENT_INVALID'].includes(e?.message))return {status:200,body:{...receipt,state:'conflict',result:{reason:e.message}}};throw e}
  }
  else if(action==='sync-item-sale'&&validId(p.item_id)&&validId(p.idempotency_key)&&typeof p.unit_code==='string'&&typeof p.quantity==='number'&&Number.isFinite(p.quantity)&&p.quantity>0&&Number.isSafeInteger(p.unit_price_fcfa)&&p.unit_price_fcfa>=0){
   const scopedReceipt={app_id:'BOOTIK',organization_id:s.organization_id,member_id:s.user_id,site_id:site,action,event_id:p.idempotency_key};
   try{const v=await first('select bootik.bk_sell_item($1,$2,$3,$4,$5,$6,$7,$8,$9) as sale_group_id',[...scope,p.item_id,p.idempotency_key,p.unit_code,p.quantity,p.unit_price_fcfa]);return {status:200,body:{...scopedReceipt,state:'acknowledged',result:v}}}
   catch(e){if(e?.code==='42501')return {status:200,body:{...scopedReceipt,state:'rejected',result:{reason:'BOOTIK_SCOPE_DENIED'}}};if(['BOOTIK_IDEMPOTENCY_CONFLICT','BOOTIK_STOCK_INSUFFICIENT','BOOTIK_PRICE_MISMATCH','BOOTIK_LOT_UNAVAILABLE','BOOTIK_ENTITLEMENT_REQUIRED','BOOTIK_ACTIVITY_INACTIVE','BOOTIK_ITEM_UNAVAILABLE','BOOTIK_FRACTIONAL_XAF','BOOTIK_INVALID_SALE','BOOTIK_INVALID_UNIT','BOOTIK_FEFO_REQUIRED'].includes(e?.message))return {status:200,body:{...scopedReceipt,state:'conflict',result:{reason:e.message}}};throw e}
  }
  else if(action==='stock-setup'&&validId(p.item_id)&&validId(p.request_id)&&['lot','unit'].includes(p.kind)){
   let data;
   if(p.kind==='lot'){data={lot_code:clean(p.lot_code,80,true),expiry:clean(p.expiry??'',10),origin:clean(p.origin??'',160)};if(data.expiry&&!/^\d{4}-\d{2}-\d{2}$/.test(data.expiry))return reject()}
   else{if(typeof p.factor!=='number'||!Number.isFinite(p.factor)||p.factor<=0)return reject();data={unit_code:clean(p.unit_code,40,true),factor:p.factor}}
   result=await first('select bootik.bk_setup_stock($1,$2,$3,$4,$5,$6,$7,$8::jsonb) as setup_id',[...scope,p.item_id,p.request_id,p.kind,JSON.stringify(data)]);
  }
  else if(action==='sync-sale'&&validId(p.balance_id)&&typeof p.quantity==='number'&&Number.isFinite(p.quantity)&&p.quantity>0&&Number.isSafeInteger(p.unit_price_fcfa)&&p.unit_price_fcfa>=0&&validId(p.idempotency_key)){
   const scopedReceipt={app_id:'BOOTIK',organization_id:s.organization_id,member_id:s.user_id,site_id:site,action,event_id:p.idempotency_key};
   try{const v=await first('select bootik.bk_record_sale($1,$2,$3,$4,$5,$6,$7,$8) as sale_id',[...scope,p.balance_id,p.quantity,p.unit_price_fcfa,p.idempotency_key]);return {status:200,body:{...scopedReceipt,state:'acknowledged',result:v}}}
   catch(e){if(e?.code==='42501')return {status:200,body:{...scopedReceipt,state:'rejected',result:{reason:'BOOTIK_SCOPE_DENIED'}}};const conflict=['BOOTIK_IDEMPOTENCY_CONFLICT','BOOTIK_STOCK_INSUFFICIENT','BOOTIK_PRICE_MISMATCH','BOOTIK_LOT_UNAVAILABLE','BOOTIK_ENTITLEMENT_REQUIRED','BOOTIK_BALANCE_DENIED','BOOTIK_ACTIVITY_INACTIVE','BOOTIK_ITEM_UNAVAILABLE','BOOTIK_FRACTIONAL_XAF','BOOTIK_INVALID_SALE','BOOTIK_FEFO_REQUIRED'];
    if(conflict.includes(e?.message))return {status:200,body:{...scopedReceipt,state:'conflict',result:{reason:e.message}}};throw e}
  }
  else if(action==='sale'&&validId(p.balance_id)&&typeof p.quantity==='number'&&Number.isFinite(p.quantity)&&p.quantity>0&&Number.isSafeInteger(p.unit_price_fcfa)&&p.unit_price_fcfa>=0&&validId(p.idempotency_key))result=await first('select bootik.bk_record_sale($1,$2,$3,$4,$5,$6,$7,$8) as sale_id',[...scope,p.balance_id,p.quantity,p.unit_price_fcfa,p.idempotency_key]);
  else if(action==='team'&&s.role!=='staff')result={members:(await query("select m.user_id,m.role,m.active,ms.activity_restricted,ms.valid_from,ms.valid_until,f.function_code,p.display_name from bootik.bk_members m join bootik.bk_member_sites ms using(organization_id,app_id,user_id) left join bootik.bk_member_functions f using(organization_id,app_id,user_id) left join bootik.bk_member_profiles p using(organization_id,app_id,user_id) where m.organization_id=$1 and m.app_id=$2 and ms.location_id=$3 order by m.role,m.user_id",[s.organization_id,s.app_id,site])).rows};
  else if(action==='activities')result={activities:(await query("select a.id,a.display_name,a.profile_code,a.universe_code from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and al.location_id=$4 and a.status='active' and bootik.bk_can_access_activity($1,$2,$3,$4,a.id) and bootik.bk_resource_activity_access($1,$2,$3,$4,a.id) order by a.display_name",scope)).rows};
  else if(action==='master-create'&&validId(p.activity_id)&&validId(p.request_id)&&['item','customer','supplier'].includes(p.kind)){
   const data=normalizeMaster(p.kind,p);
   result=await first('select bootik.bk_create_master($1,$2,$3,$4,$5,$6,$7,$8) as entity_id',[...scope,p.activity_id,p.request_id,p.kind,data]);
  }
  else if(action==='partners'&&s.role!=='staff'&&validId(p.activity_id)){
   const permitted=await first('select bootik.bk_can_access_activity($1,$2,$3,$4,$5) and exists(select 1 from bootik.bk_activity_locations where organization_id=$1 and app_id=$2 and location_id=$4 and activity_id=$5) as permitted',[...scope,p.activity_id]);if(!permitted?.permitted)return reject(403);
   result={customers:(await query('select id,display_name,phone,email from bootik.bk_customers where organization_id=$1 and app_id=$2 and activity_id=$3 and status=\'active\' order by display_name,id limit 500',[s.organization_id,s.app_id,p.activity_id])).rows,suppliers:(await query('select id,display_name,phone,whatsapp_phone,email,payment_terms from bootik.bk_suppliers where organization_id=$1 and app_id=$2 and activity_id=$3 and status=\'active\' order by display_name,id limit 500',[s.organization_id,s.app_id,p.activity_id])).rows};
  }
  else if(action==='dashboard'&&s.role!=='staff')result=await first("select count(*)::text as sales_count,coalesce(sum(total_fcfa),0)::text as revenue_fcfa from bootik.bk_sales where organization_id=$1 and app_id=$2 and location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,activity_id) and created_at>=date_trunc('day',now() at time zone 'Africa/Douala') at time zone 'Africa/Douala' and created_at<=now()",scope);
  else if(['stock-template','stock-import-preview','stock-import-apply'].includes(action)&&validId(p.activity_id)&&s.role!=='staff'){
   const activity=await first("select a.profile_code,a.universe_code from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and al.location_id=$4 and a.id=$5 and a.status='active' and bootik.bk_can_access_activity($1,$2,$3,$4,a.id)",[...scope,p.activity_id]);
   if(!activity)return reject(403);
   if(action==='stock-template')result={csv:template(activity.profile_code),profile:activity.profile_code};
   else {
    if(typeof p.csv!=='string'||p.csv.length>10000)return reject();
    const rows=previewCsv(activity.profile_code,p.csv,normalizeMaster);
    if(action==='stock-import-preview'){
     const valid=rows.filter(x=>x.status==='create'),existing=(await query("select sku,barcode from bootik.bk_catalog_items where organization_id=$1 and app_id=$2 and activity_id=$3 and (sku=any($4::text[]) or barcode=any($5::text[]))",[s.organization_id,s.app_id,p.activity_id,valid.map(x=>x.data.sku),valid.map(x=>x.data.barcode).filter(Boolean)])).rows;
     result={rows:rows.map(x=>x.status==='create'&&existing.some(v=>v.sku===x.data.sku||(x.data.barcode&&v.barcode===x.data.barcode))?{row:x.row,status:'reject',reason:'REFERENCE_EXISTANTE'}:x)};
    }else{
     if(!validId(p.batch_id)||rows.some(x=>x.status!=='create'))return reject();
     result=await first('select bootik.bk_apply_stock_import($1,$2,$3,$4,$5,$6,$7::jsonb) as report',[...scope,p.activity_id,p.batch_id,JSON.stringify(rows)]);
     result={...result,batch_id:p.batch_id};
    }
   }
  }
  else if(action==='count-batch'&&validId(p.batch_id)&&validId(p.activity_id)&&typeof p.reason==='string'&&Array.isArray(p.lines)&&p.lines.length>=1&&p.lines.length<=30&&p.lines.every(x=>x&&validId(x.balance_id)&&validId(x.event_id)&&typeof x.quantity==='number'&&Number.isFinite(x.quantity)&&x.quantity>=0&&typeof x.expected_version==='string')){
   result=await first('select bootik.bk_count_batch($1,$2,$3,$4,$5,$6,$7,$8::jsonb) as batch_id',[...scope,p.batch_id,p.activity_id,p.reason,JSON.stringify(p.lines.map(x=>({balance_id:x.balance_id,event_id:x.event_id,quantity:x.quantity,expected_version:x.expected_version})))]);
  }
  else if(action==='transfer-ship'&&validId(p.destination_site)&&validId(p.balance_id)&&validId(p.transfer_id)&&typeof p.quantity==='number'&&Number.isFinite(p.quantity)&&p.quantity>0&&typeof p.expected_version==='string'&&typeof p.reason==='string')result=await first('select bootik.bk_ship_transfer($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as transfer_id',[...scope,p.destination_site,p.balance_id,p.transfer_id,p.quantity,p.expected_version,p.reason]);
  else if(action==='transfer-receive'&&validId(p.transfer_id)&&validId(p.receipt_id)&&typeof p.quantity==='number'&&Number.isFinite(p.quantity)&&p.quantity>0&&typeof p.reason==='string')result=await first('select bootik.bk_receive_transfer($1,$2,$3,$4,$5,$6,$7,$8) as receipt_id',[...scope,p.transfer_id,p.receipt_id,p.quantity,p.reason]);
  else if(action==='transfers'&&s.role!=='staff')result={transfers:(await query("select t.id,t.source_site,t.destination_site,t.quantity,t.received,t.shipped_at,c.display_name,l1.display_name as source_name,l2.display_name as destination_name from bootik.bk_stock_transfers t join bootik.bk_catalog_items c on c.id=t.item_id join bootik.bk_locations l1 on l1.id=t.source_site join bootik.bk_locations l2 on l2.id=t.destination_site where t.organization_id=$1 and t.app_id=$2 and $4 in (t.source_site,t.destination_site) and bootik.bk_can_access_activity($1,$2,$3,$4,t.activity_id) order by t.shipped_at desc limit 200",scope)).rows};
  else if(action==='cash-receipts'&&validId(p.activity_id)&&[7,30,90].includes(p.days)){
   const access=await first("select exists(select 1 from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and a.id=$5 and a.status='active' and al.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,a.id) and bootik.bk_resource_activity_access($1,$2,$3,$4,a.id) and bootik.bk_has_capability($1,$2,a.universe_code,'sales')) as allowed",[...scope,p.activity_id]);if(!access?.allowed)return reject(403);
   const rows=(await query("select c.id,c.receipt_snapshot as receipt from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id where r.organization_id=$1 and r.app_id=$2 and r.location_id=$4 and r.activity_id=$5 and bootik.bk_resource_allowed($1,$2,$3,$4,'register',r.id) and (c.actor=$3 or $6::boolean) and c.created_at>=now()-($7::integer*interval '1 day') and c.receipt_snapshot ? 'number' order by c.created_at desc,c.id limit 101",[...scope,p.activity_id,s.role!=='staff',p.days])).rows;
   result={items:rows.slice(0,100),truncated:rows.length>100};
  }
  else if(action==='cash-state'&&validId(p.activity_id)){
   const allowed=await first('select bootik.bk_can_access_activity($1,$2,$3,$4,$5) and exists(select 1 from bootik.bk_activity_locations where organization_id=$1 and app_id=$2 and location_id=$4 and activity_id=$5) as allowed',[...scope,p.activity_id]);if(!allowed?.allowed)return reject(403);
   const registers=(await query("select r.id,r.code,r.name,exists(select 1 from bootik.bk_cash_sessions c where c.register_id=r.id and c.closed_at is null) as occupied from bootik.bk_registers r where r.organization_id=$1 and r.app_id=$2 and r.location_id=$4 and r.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_activity_access($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_allowed($1,$2,$3,$4,'register',r.id) order by r.code",[...scope,p.activity_id])).rows;
   const sessions=(await query("select c.id,c.register_id,r.name as register_name,c.opened_by=$3 as own,c.opening_float_fcfa,c.closed_at,c.expected_close_fcfa,c.counted_close_fcfa,(c.opening_float_fcfa+(select coalesce(sum(cash_fcfa),0) from bootik.bk_cash_checkouts where session_id=c.id)+(select coalesce(sum(case when kind='in' then amount_fcfa else -amount_fcfa end),0) from bootik.bk_cash_movements where session_id=c.id))::text as theoretical_fcfa from bootik.bk_cash_sessions c join bootik.bk_registers r on r.id=c.register_id where r.organization_id=$1 and r.app_id=$2 and r.location_id=$4 and r.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_activity_access($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_allowed($1,$2,$3,$4,'register',r.id) and (c.opened_by=$3 or $6::boolean) order by c.opened_at desc limit 200",[...scope,p.activity_id,s.role!=='staff'])).rows;
   const customers=registers.length?(await query("select id,display_name from bootik.bk_customers where organization_id=$1 and app_id=$2 and activity_id=$3 and status='active' order by display_name,id limit 500",[s.organization_id,s.app_id,p.activity_id])).rows:[];
   result={registers,sessions,customers};
  }
  else if(action==='cash-action'&&validId(p.activity_id)&&validId(p.request_id)&&['register','open','checkout','movement','close'].includes(p.kind)){
   if(p.kind==='checkout'&&(!Array.isArray(p.lines)||p.lines.length<1||p.lines.length>20||!validId(p.session_id)||!Number.isSafeInteger(p.tender_fcfa)||!p.lines.every(x=>x&&validId(x.item_id)&&typeof x.unit_code==='string'&&Number.isSafeInteger(x.unit_price_fcfa)&&x.unit_price_fcfa>=0&&typeof x.quantity==='number'&&Number.isFinite(x.quantity)&&x.quantity>0)))return reject();
   if(p.kind==='checkout'&&((p.customer_id!=null&&!validId(p.customer_id))||(p.payments!==undefined&&(!Array.isArray(p.payments)||p.payments.length<1||p.payments.length>6||!p.payments.every(x=>x&&['cash','orange_money','mtn_money','card','bank','credit'].includes(x.method)&&Number.isSafeInteger(x.amount_fcfa)&&x.amount_fcfa>0&&(x.reference==null||typeof x.reference==='string'&&x.reference.length<=80))))))return reject();
   if(p.kind==='checkout'&&p.payments?.some(x=>x.method==='credit')&&(!validId(p.customer_id)||typeof p.credit_due_date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.credit_due_date)))return reject();
   if(p.kind==='open'&&(!validId(p.register_id)||!Number.isSafeInteger(p.opening_float_fcfa)))return reject();
   if(p.kind==='movement'&&(!validId(p.session_id)||!Number.isSafeInteger(p.amount_fcfa)))return reject();
   if(p.kind==='close'&&(!validId(p.session_id)||!Number.isSafeInteger(p.counted_close_fcfa)))return reject();
   const approvalKind=p.kind==='close'?'cash-close':p.kind==='movement'&&['out','expense'].includes(p.movement_kind)?'cash-movement':null;
   const approval=approvalKind?(await first('select bootik.bk_approval_preflight($1,$2,$3,$4,$5,$6::jsonb) as state',[...scope,approvalKind,JSON.stringify(p)])).state:null;
   result=approval?{approval_id:p.request_id,approval_state:approval}:(await first('select bootik.bk_cash_action($1,$2,$3,$4,$5,$6::jsonb) as receipt',[...scope,p.kind,JSON.stringify(p)])).receipt;
  }
  else if(action==='purchase-group-create'&&validId(p.activity_id)&&validId(p.group_id)&&validId(p.supplier_id)&&typeof p.reference==='string'&&Array.isArray(p.lines)&&p.lines.length>=2&&p.lines.length<=20&&p.lines.every(x=>x&&validId(x.balance_id)&&typeof x.quantity==='number'&&Number.isFinite(x.quantity)&&x.quantity>0&&Number.isSafeInteger(x.unit_cost_fcfa)&&x.unit_cost_fcfa>=0)){
   result=await first('select bootik.bk_purchase_group_create($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) as group_id',[...scope,p.activity_id,p.group_id,p.supplier_id,clean(p.reference,60,true),JSON.stringify(p.lines.map(x=>({balance_id:x.balance_id,quantity:x.quantity,unit_cost_fcfa:x.unit_cost_fcfa})))]);
  }
  else if(action==='purchase-group-list'&&validId(p.activity_id)){
   result=(await first('select bootik.bk_purchase_group_list($1,$2,$3,$4,$5) as data',[...scope,p.activity_id])).data;
  }
  else if(action==='purchase-create'&&validId(p.order_id)&&validId(p.supplier_id)&&validId(p.balance_id)&&typeof p.reference==='string'&&typeof p.quantity==='number'&&Number.isFinite(p.quantity)&&Number.isSafeInteger(p.unit_cost_fcfa)){
   result=await first('select bootik.bk_purchase_create($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as order_id',[...scope,p.order_id,p.supplier_id,p.balance_id,p.reference,p.quantity,p.unit_cost_fcfa]);
  }
  else if(action==='purchase-receive'&&validId(p.order_id)&&validId(p.receipt_id)&&typeof p.quantity==='number'&&Number.isFinite(p.quantity)&&Number.isSafeInteger(p.freight_fcfa)){
   result=await first('select bootik.bk_purchase_receive($1,$2,$3,$4,$5,$6,$7,$8) as receipt_id',[...scope,p.order_id,p.receipt_id,p.quantity,p.freight_fcfa]);
  }
  else if(action==='purchase-pay'&&validId(p.order_id)&&validId(p.payment_id)&&Number.isSafeInteger(p.amount_fcfa)&&['cash','bank','mobile_money'].includes(p.method)&&typeof p.reference==='string'){
   const approval=(await first('select bootik.bk_approval_preflight($1,$2,$3,$4,$5,$6::jsonb) as state',[...scope,'purchase-pay',JSON.stringify(p)])).state;
   result=approval?{approval_id:p.payment_id,approval_state:approval}:await first('select bootik.bk_purchase_pay($1,$2,$3,$4,$5,$6,$7,$8,$9) as payment_id',[...scope,p.order_id,p.payment_id,p.amount_fcfa,p.method,p.reference]);
  }
  else if(action==='purchases'&&validId(p.activity_id)&&s.role!=='staff'){
   const allowed=await first('select bootik.bk_can_access_activity($1,$2,$3,$4,$5) and exists(select 1 from bootik.bk_activity_locations where organization_id=$1 and app_id=$2 and location_id=$4 and activity_id=$5) as allowed',[...scope,p.activity_id]);if(!allowed?.allowed)return reject(403);
   result={orders:(await query("select o.id,o.reference,o.quantity,o.received_quantity,o.unit_cost_fcfa,o.received_amount_fcfa,o.paid_amount_fcfa,(o.received_amount_fcfa-o.paid_amount_fcfa) as payable_fcfa,case when o.quantity=o.received_quantity then 'received' when o.received_quantity>0 then 'partial' else 'ordered' end as state,c.display_name as item_name,s.display_name as supplier_name from bootik.bk_purchase_orders o join bootik.bk_inventory_balances b on b.id=o.balance_id join bootik.bk_catalog_items c on c.id=b.item_id join bootik.bk_suppliers s on s.id=o.supplier_id where o.organization_id=$1 and o.app_id=$2 and o.location_id=$4 and o.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,o.activity_id) order by o.created_at desc limit 201",[...scope,p.activity_id])).rows};if(result.orders.length>200)return reject(413);
  }
  else if(action==='stock-health'&&s.role!=='staff'){
   const rows=(await query("select c.id as item_id,c.sku,c.display_name,a.id as activity_id,a.display_name as activity_name,coalesce(sum(b.quantity_on_hand),0)::text as quantity_on_hand,coalesce(sum(case when c.is_serialized or (b.lot_id is not null and (l.quality_state<>'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end),0)::text as available,r.minimum_quantity,r.target_quantity,count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)::int as uncosted_balances,case when count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)>0 then null else round(coalesce(sum(b.quantity_on_hand*b.unit_cost_fcfa),0))::text end as valuation_fcfa,count(*) filter(where b.quantity_on_hand>0 and l.expires_at between current_date and current_date+30 and l.quality_state='available')::int as expiring_balances,count(*) filter(where b.quantity_on_hand>0 and (l.expires_at<current_date or l.quality_state<>'available'))::int as blocked_balances from bootik.bk_inventory_balances b join bootik.bk_catalog_items c on c.id=b.item_id and c.organization_id=b.organization_id and c.app_id=b.app_id and c.activity_id=b.activity_id join bootik.bk_activities a on a.id=b.activity_id and a.organization_id=b.organization_id and a.app_id=b.app_id left join bootik.bk_product_lots l on l.id=b.lot_id left join bootik.bk_reorder_policies r on (r.organization_id,r.app_id,r.activity_id,r.location_id,r.item_id)=(b.organization_id,b.app_id,b.activity_id,b.location_id,b.item_id) where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,b.activity_id) and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and a.status='active' and c.status='active' group by c.id,c.sku,c.display_name,a.id,a.display_name,r.minimum_quantity,r.target_quantity order by c.display_name,c.id limit 10001",scope)).rows;
   if(rows.length>10000)return reject(413);
   result={as_of:new Date(now()).toISOString(),items:rows.map(x=>({...x,low_stock:x.minimum_quantity!=null&&Number(x.available)<=Number(x.minimum_quantity),suggested_quantity:x.target_quantity==null?null:Math.max(0,Number(x.target_quantity)-Number(x.available))}))};
  }
  else if(action==='catalog'){
   if(p.cursor!=null&&!validId(p.cursor))return reject();
   const rows=(await query("select b.id as balance_id,c.id as item_id,c.sku,c.barcode,c.display_name,c.base_unit_code,c.is_serialized,a.profile_code,a.id as activity_id,a.display_name as activity_name,l.lot_code,l.expires_at::text,l.quality_state,sl.label as storage_label,sl.location_code,b.quantity_on_hand,b.quantity_reserved,b.quantity_damaged,b.updated_at::text as stock_version,p.unit_price_fcfa,case when $6::boolean then b.unit_cost_fcfa else null end as unit_cost_fcfa,case when c.is_serialized or (b.lot_id is not null and (l.quality_state<>'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end as available,r.minimum_quantity,r.target_quantity,(select coalesce(jsonb_agg(jsonb_build_object('unit_code',iu.unit_code,'factor',iu.to_base_factor) order by iu.unit_role,iu.unit_code),'[]'::jsonb) from bootik.bk_item_units iu where iu.item_id=c.id and iu.organization_id=c.organization_id and iu.app_id=c.app_id and iu.activity_id=c.activity_id and iu.unit_role in ('base','sale')) as sale_units from bootik.bk_inventory_balances b join bootik.bk_catalog_items c on (c.id,c.organization_id,c.activity_id,c.app_id)=(b.item_id,b.organization_id,b.activity_id,b.app_id) join bootik.bk_sale_prices p on (p.item_id,p.organization_id,p.activity_id,p.app_id)=(b.item_id,b.organization_id,b.activity_id,b.app_id) join bootik.bk_activities a on (a.id,a.organization_id,a.app_id)=(b.activity_id,b.organization_id,b.app_id) left join bootik.bk_product_lots l on (l.id,l.item_id,l.activity_id,l.organization_id,l.app_id)=(b.lot_id,b.item_id,b.activity_id,b.organization_id,b.app_id) left join bootik.bk_storage_locations sl on (sl.id,sl.organization_id,sl.activity_id,sl.location_id,sl.app_id)=(b.storage_location_id,b.organization_id,b.activity_id,b.location_id,b.app_id) left join bootik.bk_reorder_policies r on (r.organization_id,r.app_id,r.activity_id,r.location_id,r.item_id)=(b.organization_id,b.app_id,b.activity_id,b.location_id,b.item_id) where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,b.activity_id) and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and a.status='active' and c.status='active' and ($5::uuid is null or b.id>$5::uuid) order by b.id limit 501",[...scope,p.cursor??null,s.role!=='staff'])).rows;
   result={items:rows.slice(0,500),next_cursor:rows.length>500?rows[499].balance_id:null};
  }
  else return reject();
  return {status:200,body:{app_id:'BOOTIK',organization_id:s.organization_id,member_id:s.user_id,site_id:site,action,state:'acknowledged',result}};
 }catch(e){return reject(e?.code==='42501'?403:400)}
 }
}
