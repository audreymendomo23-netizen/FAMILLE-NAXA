// Candidate Edge gateway. Do not publish before legal, auth, session and storage gates.
const base=Deno.env.get('SUPABASE_URL')||'';
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
const origins=(Deno.env.get('COTIZ_ALLOWED_ORIGINS')||'').split(',').map(x=>x.trim()).filter(Boolean);
const consent=Deno.env.get('COTIZ_TERMS_VERSION')||'';
const request=async(path:string,method:string,body:unknown,key:string,token=key)=>{
 const r=await fetch(base+path,{method,headers:{apikey:key,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const text=await r.text(); if(!r.ok){let failure:any;try{failure=JSON.parse(text)}catch{};const allowed=['conflict','capacity exceeded','invalid capacity'];if(path.startsWith('/rest/v1/rpc/cz_b1_')&&failure?.code==='P0001'&&allowed.includes(failure.message))throw new Error(failure.message);throw Object.assign(Error('upstream'),{upstreamStatus:r.status});}return text?JSON.parse(text):null;
};
// Expected GoTrue credential refusals are not application failures; no upstream details exposed.
const authToken=async(grant:'password'|'refresh_token',body:unknown)=>{
 try{return await request('/auth/v1/token?grant_type='+grant,'POST',body,anon)}
 catch(e){const status=(e as {upstreamStatus?:number})?.upstreamStatus;if(status===400||status===401||status===403)return null;throw e}
};
const admin=(path:string,method:string,body?:unknown)=>request(path,method,body,secret);
const rpc=(name:string,body:unknown)=>admin('/rest/v1/rpc/'+name,'POST',body);
const claimsOf=(token:string)=>{const part=token.split('.')[1];return JSON.parse(atob(part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length/4)*4,'=')))};
const hash=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const extended=new Set(['devices','device_revoke','shares','share_create','share_revoke','share_resolve','partners','partner_create','affiliate','organizer_queue','organizer_submit','organizer_review','join_list','join_apply','join_review','join_accept','join_withdraw','support_thread','support_inbox','support_claim','support_send','support_close','kyc_detail','kyc_edit','kyc_submit','kyc_review','kyc_appeal']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
Deno.serve(async req=>{
 const origin=req.headers.get('origin'); const headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
 if(origin&&origins.includes(origin)){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Headers']='authorization, content-type';headers['Access-Control-Allow-Methods']='POST, OPTIONS';}
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(origin&&!origins.includes(origin))return reply({error:'forbidden'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'method'},405);
 if(!base||!secret||!anon||!consent)return reply({error:'not_configured'},503);
 try{
 const raw=await req.text();if(raw.length>7500000)return reply({error:'too_large'},413);
 const {action,payload={},request_id}=JSON.parse(raw);if(typeof action!=='string'||!payload||typeof payload!=='object'||Array.isArray(payload)||!uuid.test(request_id||''))return reply({error:'invalid_request'},400);if(action!=='kyc_upload'&&raw.length>32768)return reply({error:'too_large'},413);
 if(action==='recover_request'){
 const phone=String(payload.phone||'').replace(/\s/g,''); if(!/^\+237[0-9]{9}$/.test(phone))return reply({state:'received'});
 if(await rpc('cz_b1_rate_limit',{p_bucket:'recover:'+await hash(phone)})){
 const rows=await admin('/rest/v1/cz_b1_profiles?select=id&phone=eq.'+encodeURIComponent(phone),'GET');
 if(rows?.[0]?.id)await admin('/rest/v1/cz_b1_recovery','POST',{member_id:rows[0].id});}
 return reply({state:'received'});
 }
 if(action==='refresh'){
 if(typeof payload.refresh_token!=='string'||!payload.refresh_token.trim()||payload.refresh_token.length>4096)return reply({error:'unauthorized'},401);
 const session=await authToken('refresh_token',{refresh_token:payload.refresh_token});if(!session)return reply({error:'unauthorized'},401);
 const c=claimsOf(session.access_token); if(session.user?.app_metadata?.application!=='cotiz'||!uuid.test(session.user?.id||'')||c.sub!==session.user.id||!uuid.test(c.session_id||'')||!await rpc('cz_b1_session_valid',{p_actor:session.user.id,p_session:c.session_id}))return reply({error:'unauthorized'},401);
 return reply({access_token:session.access_token,refresh_token:session.refresh_token,expires_in:session.expires_in});
 }
 if(action==='register'||action==='login'){
 const phone=String(payload.phone||'').replace(/\s/g,'');const password=String(payload.password||'');
 if(!/^\+237[0-9]{9}$/.test(phone)||password.length<12||password.length>72)return reply({error:'invalid_credentials'},400);
 if(!uuid.test(payload.device_id||''))return reply({error:'device_required'},400);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(phone)))).map(x=>x.toString(16).padStart(2,'0')).join('');
 if(!await rpc('cz_b1_rate_limit',{p_bucket:action+':'+digest}))return reply({error:'rate_limited'},429);
 const email=`${digest}@cotiz.invalid`;
 if(action==='register'){
 if(payload.accept_terms!==true||payload.terms_version!==consent||!String(payload.name||'').trim()||String(payload.name).length>150)return reply({error:'invalid_registration'},400);
 const user=await admin('/auth/v1/admin/users','POST',{email,password,email_confirm:true,app_metadata:{application:'cotiz'}});
 try{await admin('/rest/v1/cz_b1_profiles','POST',{id:user.id,phone,name:String(payload.name).trim(),consent_version:consent});}
 catch(e){await admin('/auth/v1/admin/users/'+user.id,'DELETE').catch(()=>{});throw e;}
 }
 const session=await authToken('password',{email,password});if(!session)return reply({error:'invalid_credentials'},401);
 if(session.user?.app_metadata?.application!=='cotiz')return reply({error:'invalid_credentials'},401);
 const claims=claimsOf(session.access_token);if(claims.sub!==session.user.id||!uuid.test(session.user.id||'')||!uuid.test(claims.session_id)||!uuid.test(payload.device_id||''))return reply({error:'device_required'},400);
 await admin('/rest/v1/cz_b1_devices','POST',{session_id:claims.session_id,member_id:session.user.id,device_id:payload.device_id,label:String(payload.device_label||'COTIZ').slice(0,100)});
 return reply({access_token:session.access_token,refresh_token:session.refresh_token,expires_in:session.expires_in});
 }
 const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];if(!token)return reply({error:'unauthorized'},401);
 const user=await request('/auth/v1/user','GET',undefined,anon,token);
 if(user.app_metadata?.application!=='cotiz' || !uuid.test(user.id))return reply({error:'forbidden'},403);
 const encoded=token.split('.')[1];const claims=JSON.parse(atob(encoded.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(encoded.length/4)*4,'=')));
 if(claims.sub!==user.id||!uuid.test(claims.session_id||''))return reply({error:'unauthorized'},401);
 if(!await rpc('cz_b1_session_valid',{p_actor:user.id,p_session:claims.session_id}))return reply({error:'unauthorized'},401);
 if(action==='logout'){await rpc('cz_b1_extended',{p_actor:user.id,p_aal:claims.aal||'aal1',p_session:claims.session_id,p_action:'device_revoke',p_payload:{id:claims.session_id},p_request:request_id});await request('/auth/v1/logout?scope=local','POST',{},anon,token);return reply({state:'signed_out'});}
 if(action.startsWith('kyc_')&&action!=='kyc_draft'&&Deno.env.get('COTIZ_KYC_APPROVED')!=='true')return reply({error:'kyc_not_enabled'},403);
 if(action==='kyc_document_read'){
 if(Deno.env.get('COTIZ_KYC_UPLOAD_APPROVED')!=='true')return reply({error:'upload_not_enabled'},403);
 const id=String(payload.id||''),reason=String(payload.reason||'');if(!uuid.test(id)||reason.length>250)return reply({error:'invalid_request'},400);
 const d=await rpc('cz_b1_document_read',{p_actor:user.id,p_session:claims.session_id,p_aal:claims.aal||'aal1',p_document:id,p_reason:reason,p_request:request_id});
 const r=await fetch(base+'/storage/v1/object/authenticated/cotiz-kyc-private/'+d.key,{headers:{apikey:secret,Authorization:'Bearer '+secret}});if(!r.ok)return reply({error:'document_unavailable'},404);
 const data=new Uint8Array(await r.arrayBuffer());const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(x=>x.toString(16).padStart(2,'0')).join('');
 if(data.length!==d.bytes||sha!==d.sha256)return reply({error:'integrity_failure'},409);
 let binary='';for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384));return reply({id,mime:d.mime,data:btoa(binary),bytes:d.bytes});
 }
 if(action==='kyc_upload'){
 const id=String(payload.id||''),kind=String(payload.kind||''),mime=String(payload.mime||''),replaces=payload.replaces_id==null?null:String(payload.replaces_id);if(replaces!==null&&!uuid.test(replaces))return reply({error:'invalid_document'},400);
 if(!uuid.test(id)||!['front','back','portrait','location_plan'].includes(kind)||!['image/jpeg','image/png','application/pdf'].includes(mime))return reply({error:'invalid_document'},400);
 const dossier=(await admin('/rest/v1/cz_b1_kyc?select=id,member_id,state&id=eq.'+id,'GET'))?.[0];
 if(!dossier||dossier.member_id!==user.id||!['draft','complement'].includes(dossier.state))return reply({error:'forbidden'},403);
 // External malware scanning must be approved and wired before this candidate is activated.
 if(Deno.env.get('COTIZ_KYC_UPLOAD_APPROVED')!=='true')return reply({error:'upload_not_enabled'},403);
 const data=Uint8Array.from(atob(String(payload.data||'')),c=>c.charCodeAt(0));
 const magic=mime==='image/jpeg'?data[0]===255&&data[1]===216&&data[2]===255:mime==='image/png'?data.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':new TextDecoder().decode(data.slice(0,5))==='%PDF-';
 if(!magic||data.length>5242880)return reply({error:'invalid_document'},400);
 // Fail closed unless a configured private scanner returns an explicit clean verdict.
 const scanUrl=Deno.env.get('COTIZ_PRIVATE_SCANNER_URL')||'',scanToken=Deno.env.get('COTIZ_PRIVATE_SCANNER_TOKEN')||'';
 if(!scanUrl.startsWith('https://')||!scanToken)return reply({error:'scanner_unavailable'},503);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(x=>x.toString(16).padStart(2,'0')).join('');
 let verdict:any;try{const scan=await fetch(scanUrl,{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+scanToken,'Content-Type':mime},body:data});if(!scan.ok)return reply({error:scan.status===422?'document_refused':'scanner_unavailable'},scan.status===422?400:503);verdict=await scan.json()}catch{return reply({error:'scanner_unavailable'},503)}
 if(verdict?.clean!==true||verdict?.engine!=='clamav'||verdict?.sha256!==digest||verdict?.bytes!==data.length)return reply({error:'document_refused'},400);
 const objectKey=`${user.id}/${id}/${crypto.randomUUID()}`;
 const uploaded=await fetch(base+'/storage/v1/object/cotiz-kyc-private/'+objectKey,{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':mime},body:data});if(!uploaded.ok)throw Error('storage');
 try{await rpc('cz_b1_document_attach',{p_actor:user.id,p_session:claims.session_id,p_dossier:id,p_kind:kind,p_key:objectKey,p_request:request_id,p_mime:mime,p_bytes:data.length,p_sha:digest,p_replaces:replaces});}catch(e){await fetch(base+'/storage/v1/object/cotiz-kyc-private',{method:'DELETE',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[objectKey]})}).catch(()=>{});throw e;}
 return reply({state:'acknowledged'});
 }
 if(action.startsWith('invite_link_')){
 const permitted=['invite_link_create','invite_link_list','invite_link_resolve','invite_link_accept','invite_link_revoke'];if(!permitted.includes(action))return reply({error:'invalid_request'},400);
 let p:Record<string,unknown>={};
 if(action==='invite_link_create'||action==='invite_link_resolve'||action==='invite_link_accept'){const raw=payload.token;if(typeof raw!=='string'||!(/^[0-9a-f]{64}$/).test(raw))return reply({error:'invalid_request'},400);p.hash=await hash(raw);}
 if(action==='invite_link_create'){p.group_id=payload.group_id;p.expires_at=payload.expires_at;}
 if(action==='invite_link_list')p.group_id=payload.group_id;
 if(action==='invite_link_accept'){p.version=payload.version;p.accept_rules=payload.accept_rules===true;}
 if(action==='invite_link_revoke')p.id=payload.id;
 return reply(await rpc('cz_b1_invitation_link',{p_actor:user.id,p_session:claims.session_id,p_action:action,p_payload:p,p_request:request_id}));
 }
 if(action==='share_resolve')payload.hash=await hash(String(payload.token||''));
 if(extended.has(action)){const result=await rpc('cz_b1_extended',{p_actor:user.id,p_aal:claims.aal||'aal1',p_session:claims.session_id,p_action:action,p_payload:payload,p_request:request_id});return reply(result);}
 const result=await rpc('cz_b1_action' ,{p_actor:user.id,p_aal:claims.aal||'aal1',p_action:action,p_payload:payload,p_request:request_id});return reply(result);
 }catch(e){const message=e instanceof Error?e.message:'';if(message==='conflict')return reply({error:'conflict'},409);if(message==='capacity exceeded')return reply({error:'capacity_exceeded'},409);if(message==='invalid capacity')return reply({error:'invalid_capacity'},409);return reply({error:'request_refused'},400);}
});
