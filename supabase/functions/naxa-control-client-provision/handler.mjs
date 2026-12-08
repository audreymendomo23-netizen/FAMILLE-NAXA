import {createBootikOrganizationProvisioner} from './bootik-transport.mjs';
// Server-only. Product adapters are explicitly mapped and disabled until configured.
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const phone=/^\+[1-9]\d{7,14}$/;
const plans=new Set(['grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year']);
const valid=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max;
const bootikProfiles=new Map([
 ['retailer',new Set(['boutique','superette','poissonnerie','boulangerie','shopping','alimentation','cave','quincaillerie',
    'parfumerie','boucherie','ferme','depot_gaz','supermarche','brocante'])],
 ['distributor',new Set(['boissons_brasseries','gaz_energie','alimentaire_fmcg','frais_surgeles',
    'hygiene_entretien','beaute_soins','importateur_marques','agro_intrants'])],
]);
const appName=(v)=>['grillad','naxa-services','bootik','zipple'].includes(v);
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const sha=async value=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
const targetId=async(event,kind)=>{
 const h=await sha('control:bootik:'+event+':'+kind);
 return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32);
};
const temporaryPassword=()=>hex(crypto.getRandomValues(new Uint8Array(24)))+'Aa9!';
function claims(t){const b=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(b.padEnd(Math.ceil(b.length/4)*4,'=')))}
export function createClientProvisionHandler({url,anon,service,fetcher=fetch,enabledApps=['grillad'],grilladAlias=false,bootikConfig,identityV2Adapters={},origins=['https://naxa-control.pages.dev','https://control.naxa.cm']}){
 if(!url||!anon||!service||anon===service)throw Error('CONFIG');
 const active=new Set(enabledApps.filter(appName));
 let bootik;
 if(active.has('bootik')){
  try{bootik=createBootikOrganizationProvisioner({...bootikConfig,fetcher});}
  catch{active.delete('bootik');}
 }
 async function request(path,body,token,key=anon,method='POST'){
  const r=await fetcher(url+path,{method,headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('DENIED');return r.json();
 }
 const rpc=(name,body,token,key)=>request('/rest/v1/rpc/naxa_control_'+name,body,token,key);
 return async req=>{
  const origin=req.headers.get('origin');
  const headers={'content-type':'application/json','cache-control':'no-store','vary':'Origin',...(origins.includes(origin)?{'access-control-allow-origin':origin,'access-control-allow-headers':'authorization, apikey, content-type','access-control-allow-methods':'POST, OPTIONS'}:{})};
  const reply=(status,data)=>new Response(status===204?null:JSON.stringify(data),{status,headers});
  if(origin&&!origins.includes(origin))return reply(403,{ok:false});
  if(req.method==='OPTIONS')return reply(204,null);
  if(req.method!=='POST')return reply(405,{ok:false});
  try{
   const token=(req.headers.get('authorization')??'').replace(/^Bearer /,'');
   const u=await request('/auth/v1/user',undefined,token,anon,'GET'),c=claims(token);
   if(!uuid.test(u.id??'')||u.id!==c.sub||!uuid.test(c.session_id??'')||!['aal1','aal2'].includes(c.aal)||u.app_metadata?.app_code!=='naxa-control')throw Error('DENIED');
   if(c.aal==='aal1'){const policy=await rpc('password_status',{},token);if(!['legacy','ready'].includes(policy?.state)||policy?.mfa_required!==false)throw Error('DENIED');}
   if((await rpc('dashboard',{p_app:null},token))?.role!=='administrator')throw Error('DENIED');
   const raw=await req.text();if(raw.length>10000)throw Error('INPUT');const b=JSON.parse(raw);
   if(b.action==='capabilities')return reply(200,{ok:true,applications:[...active].map(code=>({code,...(code==='grillad'?{identity:grilladAlias?'alias':'phone'}:{})}))});
   if(!active.has(b.app)||!uuid.test(b.request_id??''))throw Error('INPUT');
   const v2=b.identity_version===2;
   const adapter=Object.hasOwn(identityV2Adapters,b.app)?identityV2Adapters[b.app]:null;
   if(v2&&((b.action??'create')!=='create'||typeof adapter?.issue!=='function'||!valid(b.family_name,2,120)||b.app==='grillad'&&!grilladAlias))throw Error('INPUT');
   if(b.identity_version!==undefined&&!v2)throw Error('INPUT');
   if(v2){const family=b.family_name.trim().normalize('NFKD').replace(/\p{M}/gu,'').toUpperCase();const n=family.replace(/[^A-Z]+/g,'-').replace(/-$/,'');if(!/^[A-Z][A-Z '\u2019-]*$/.test(family)||n.length<2||n.length>40)throw Error('INPUT');}
   async function deliver(native,credential){
    if(!v2)return reply(200,native);
    const issued=await adapter.issue({id:u.id,session:c.session_id},{requestId:b.request_id.toLowerCase(),familyName:b.family_name.trim(),native:credential});
    const prefix={grillad:'GR',bootik:'BK',zipple:'ZP','naxa-services':'NS'}[b.app];
    if(issued?.ok!==true||typeof issued.identifier!=='string'||!new RegExp('^'+prefix+'-[A-Z0-9]+(?:-[A-Z0-9]+)*
   if(b.app==='bootik'||b.app==='zipple'){
    const event=b.request_id.toLowerCase();
    const scope={p_id:event,p_app:b.app,p_actor:u.id,p_session:c.session_id};
    const central=(action,args)=>rpc('native_client_'+action,args,service,service);
    if(b.action==='status'){
     const status=await central('status',scope);
     if(!['not_found','reserved','complete'].includes(status))throw Error('REVIEW');
     return reply(200,{ok:true,status});
    }
    if(b.action!=='create'||b.identity_verified!==true||b.customer_consent!==true||
       !valid(b.organization,2,160)||!valid(b.site,2,160))throw Error('INPUT');
    if(b.app==='bootik'&&(!valid(b.owner,2,160)||!valid(b.activity,2,160)||
       !bootikProfiles.get(b.universe)?.has(b.profile)))throw Error('INPUT');
    if(await central('reserve',scope)!==true)throw Error('REVIEW');
    const login=(b.app==='bootik'?'bk-':'zp-')+event.replaceAll('-','');
    const password=temporaryPassword();
    const marker=b.app==='bootik'?'bootik_provision_request':'zipple_provision_request';
    const createdUser=await request('/auth/v1/admin/users',{email:login+'@example.invalid',
      email_confirm:true,password,app_metadata:{app_code:b.app,[marker]:event}},service,service);
    if(!uuid.test(createdUser?.id??'')||await central('status',scope)!=='reserved')throw Error('REVIEW');
    if(b.app==='bootik'){
     const [organization_id,site_id,activity_id]=await Promise.all(
       ['organization','site','activity'].map(kind=>targetId(event,kind)));
     const native=await bootik({event_id:event,central_actor_id:u.id,central_user_id:createdUser.id,
       organization_id,site_id,activity_id,universe:b.universe,profile:b.profile,
       organization_name:b.organization,site_name:b.site,activity_name:b.activity,display_name:b.owner,identifier:login});
     if(!native.fresh||await central('finish',{...scope,p_user:createdUser.id,p_org:organization_id})!==true)throw Error('REVIEW');
     return await deliver({ok:true,status:'onboarding_required',login_id:login,temporary_password:native.temporary_password,
       require_password_change:true,request_id:event},{userId:createdUser.id,organizationId:organization_id,nativeLogin:login});
    }
    const native=await request('/rest/v1/rpc/zp_stage_owner',{p_request_id:event,p_operator_id:u.id,
      p_auth_user_id:createdUser.id,p_organization_name:b.organization.trim(),p_site_name:b.site.trim()},service,service);
    if(native?.state!=='staged'||native.request_id!==event||native.login_id!==login||
       !uuid.test(native.organization_id??'')||!uuid.test(native.member_id??'')||!uuid.test(native.site_id??'')||
       await central('finish',{...scope,p_user:createdUser.id,p_org:native.organization_id})!==true)throw Error('REVIEW');
    return await deliver({ok:true,status:'staged',login_id:login,temporary_password:password,require_password_change:true,request_id:event},{userId:createdUser.id,organizationId:native.organization_id,nativeLogin:login});
   }
   if(b.app==='naxa-services'){
    const scope={p_request:b.request_id.toLowerCase(),p_actor:u.id,p_session:c.session_id};
    const native=(action,args)=>request('/rest/v1/rpc/ns_control_promoter_'+action,args,service,service);
    if(b.action==='status'){
     const status=await native('status',scope);
     if(!['not_found','reserved','reconciliation_required','onboarding_required'].includes(status?.status))throw Error('REVIEW');
     if(status.status==='onboarding_required'&&!/^NS-[0-9A-F]{12}$/.test(status.login_id??''))throw Error('REVIEW');
     return reply(200,{ok:true,status:status.status,...(status.status==='onboarding_required'?{login_id:status.login_id}:{})});
    }
    if(b.action!=='create'||b.identity_verified!==true||b.customer_consent!==true||
       !valid(b.owner,2,120)||!valid(b.organization,2,160))throw Error('INPUT');
    const reserved=await native('reserve',{...scope,p_owner_name:b.owner.trim(),p_org_name:b.organization.trim()});
    const alias='ns-'+scope.p_request+'@example.invalid';
    if(reserved?.status!=='reserved'||reserved.created!==true||reserved.auth_alias!==alias)throw Error('REVIEW');
    const password=temporaryPassword();
    const user=await request('/auth/v1/admin/users',{email:alias,email_confirm:true,password,
      app_metadata:{app_code:'naxa-services',control_naxa_services_request:scope.p_request}},service,service);
    if(!uuid.test(user?.id??''))throw Error('REVIEW');
    const created=await native('finish',{...scope,p_user:user.id});
    if(created?.status!=='onboarding_required'||created.created!==true||!/^NS-[0-9A-F]{12}$/.test(created.login_id??'')||
       !uuid.test(created.organization_id??''))throw Error('REVIEW');
    return await deliver({ok:true,status:created.status,login_id:created.login_id,temporary_password:password,
      require_password_change:true,request_id:scope.p_request},{userId:user.id,organizationId:created.organization_id,nativeLogin:created.login_id});
   }
   if(b.action==='status'){
    const status=await rpc('client_grillad_status',{p_id:b.request_id},token);
    if(!['not_found','reserved','complete','review'].includes(status))throw Error('REVIEW');
    return reply(200,{ok:true,status});
   }
   if((b.action!==undefined&&b.action!=='create')||!phone.test(b.phone??'')||!plans.has(b.plan)||!valid(b.organization,2,160)||!valid(b.site,2,160)||!valid(b.identity_note,15,500)||b.identity_verified!==true||b.customer_consent!==true||(grilladAlias?b.password!==undefined:
      typeof b.password!=='string'||b.password.length<12||new TextEncoder().encode(b.password).length>72))throw Error('INPUT');
   const event=b.request_id.toLowerCase();
   if(await rpc('client_grillad_reserve',{p_id:event,p_phone:b.phone,p_org:b.organization,p_site:b.site,p_plan:b.plan,p_note:b.identity_note},token)!==true)throw Error('DENIED');
   // Only a new identity; never reset or adopt an existing user's credential.
   const username=grilladAlias?'gr-'+event.replaceAll('-','').slice(0,20):null;
   const identity=username?{
    email:'grillad-'+(await sha('grillad:internal:'+username)).slice(0,48)+'@accounts.grillad.invalid',
    email_confirm:true,app_metadata:{grillad_internal:true,grillad_username:username,control_client_request:event,must_change_password:true,
      grillad_central_phone_hash:await sha('grillad:central:'+event+':'+b.phone)}
   }:{phone:b.phone,phone_confirm:true,app_metadata:{control_client_request:event}};
   const password=grilladAlias?temporaryPassword():b.password;
   const created=await request('/auth/v1/admin/users',{...identity,password},service,service);
   if(!uuid.test(created?.id??''))throw Error('REVIEW');
   const data=await rpc('client_grillad_finish',{p_id:event,p_actor:u.id,p_session:c.session_id,p_user:created.id},service,service);
   if(data?.status!=='billing_only'||!uuid.test(data.org??''))throw Error('REVIEW');
   return await deliver({ok:true,status:'billing_only',organization_id:data.org,request_id:event,...(username?{login_id:username,temporary_password:password,require_password_change:true}:{})},{userId:created.id,organizationId:data.org,nativeLogin:username});
  }catch{return reply(403,{ok:false,message:'Création refusée ou non confirmée. Ne pas réessayer sans rapprochement administrateur.'})}
 };
}
).test(issued.identifier)||issued.identifier.length>49||!/^\d{6}$/.test(issued.code??'')||issued.expiresIn!==600)throw Error('REVIEW');
    const {temporary_password,login_id,...safe}=native;
    return reply(200,{...safe,identity_version:2,login_id:issued.identifier,activation_code:issued.code,expires_in:600,require_password_change:true});
   }
   if(b.app==='bootik'||b.app==='zipple'){
    const event=b.request_id.toLowerCase();
    const scope={p_id:event,p_app:b.app,p_actor:u.id,p_session:c.session_id};
    const central=(action,args)=>rpc('native_client_'+action,args,service,service);
    if(b.action==='status'){
     const status=await central('status',scope);
     if(!['not_found','reserved','complete'].includes(status))throw Error('REVIEW');
     return reply(200,{ok:true,status});
    }
    if(b.action!=='create'||b.identity_verified!==true||b.customer_consent!==true||
       !valid(b.organization,2,160)||!valid(b.site,2,160))throw Error('INPUT');
    if(b.app==='bootik'&&(!valid(b.owner,2,160)||!valid(b.activity,2,160)||
       !bootikProfiles.get(b.universe)?.has(b.profile)))throw Error('INPUT');
    if(await central('reserve',scope)!==true)throw Error('REVIEW');
    const login=(b.app==='bootik'?'bk-':'zp-')+event.replaceAll('-','');
    const password=temporaryPassword();
    const marker=b.app==='bootik'?'bootik_provision_request':'zipple_provision_request';
    const createdUser=await request('/auth/v1/admin/users',{email:login+'@example.invalid',
      email_confirm:true,password,app_metadata:{app_code:b.app,[marker]:event}},service,service);
    if(!uuid.test(createdUser?.id??'')||await central('status',scope)!=='reserved')throw Error('REVIEW');
    if(b.app==='bootik'){
     const [organization_id,site_id,activity_id]=await Promise.all(
       ['organization','site','activity'].map(kind=>targetId(event,kind)));
     const native=await bootik({event_id:event,central_actor_id:u.id,central_user_id:createdUser.id,
       organization_id,site_id,activity_id,universe:b.universe,profile:b.profile,
       organization_name:b.organization,site_name:b.site,activity_name:b.activity,display_name:b.owner,identifier:login});
     if(!native.fresh||await central('finish',{...scope,p_user:createdUser.id,p_org:organization_id})!==true)throw Error('REVIEW');
     return reply(200,{ok:true,status:'onboarding_required',login_id:login,temporary_password:native.temporary_password,
       require_password_change:true,request_id:event});
    }
    const native=await request('/rest/v1/rpc/zp_stage_owner',{p_request_id:event,p_operator_id:u.id,
      p_auth_user_id:createdUser.id,p_organization_name:b.organization.trim(),p_site_name:b.site.trim()},service,service);
    if(native?.state!=='staged'||native.request_id!==event||native.login_id!==login||
       !uuid.test(native.organization_id??'')||!uuid.test(native.member_id??'')||!uuid.test(native.site_id??'')||
       await central('finish',{...scope,p_user:createdUser.id,p_org:native.organization_id})!==true)throw Error('REVIEW');
    return reply(200,{ok:true,status:'staged',login_id:login,temporary_password:password,require_password_change:true,request_id:event});
   }
   if(b.app==='naxa-services'){
    const scope={p_request:b.request_id.toLowerCase(),p_actor:u.id,p_session:c.session_id};
    const native=(action,args)=>request('/rest/v1/rpc/ns_control_promoter_'+action,args,service,service);
    if(b.action==='status'){
     const status=await native('status',scope);
     if(!['not_found','reserved','reconciliation_required','onboarding_required'].includes(status?.status))throw Error('REVIEW');
     if(status.status==='onboarding_required'&&!/^NS-[0-9A-F]{12}$/.test(status.login_id??''))throw Error('REVIEW');
     return reply(200,{ok:true,status:status.status,...(status.status==='onboarding_required'?{login_id:status.login_id}:{})});
    }
    if(b.action!=='create'||b.identity_verified!==true||b.customer_consent!==true||
       !valid(b.owner,2,120)||!valid(b.organization,2,160))throw Error('INPUT');
    const reserved=await native('reserve',{...scope,p_owner_name:b.owner.trim(),p_org_name:b.organization.trim()});
    const alias='ns-'+scope.p_request+'@example.invalid';
    if(reserved?.status!=='reserved'||reserved.created!==true||reserved.auth_alias!==alias)throw Error('REVIEW');
    const password=temporaryPassword();
    const user=await request('/auth/v1/admin/users',{email:alias,email_confirm:true,password,
      app_metadata:{app_code:'naxa-services',control_naxa_services_request:scope.p_request}},service,service);
    if(!uuid.test(user?.id??''))throw Error('REVIEW');
    const created=await native('finish',{...scope,p_user:user.id});
    if(created?.status!=='onboarding_required'||created.created!==true||!/^NS-[0-9A-F]{12}$/.test(created.login_id??'')||
       !uuid.test(created.organization_id??''))throw Error('REVIEW');
    return reply(200,{ok:true,status:created.status,login_id:created.login_id,temporary_password:password,
      require_password_change:true,request_id:scope.p_request});
   }
   if(b.action==='status'){
    const status=await rpc('client_grillad_status',{p_id:b.request_id},token);
    if(!['not_found','reserved','complete','review'].includes(status))throw Error('REVIEW');
    return reply(200,{ok:true,status});
   }
   if((b.action!==undefined&&b.action!=='create')||!phone.test(b.phone??'')||!plans.has(b.plan)||!valid(b.organization,2,160)||!valid(b.site,2,160)||!valid(b.identity_note,15,500)||b.identity_verified!==true||b.customer_consent!==true||(grilladAlias?b.password!==undefined:
      typeof b.password!=='string'||b.password.length<12||new TextEncoder().encode(b.password).length>72))throw Error('INPUT');
   const event=b.request_id.toLowerCase();
   if(await rpc('client_grillad_reserve',{p_id:event,p_phone:b.phone,p_org:b.organization,p_site:b.site,p_plan:b.plan,p_note:b.identity_note},token)!==true)throw Error('DENIED');
   // Only a new identity; never reset or adopt an existing user's credential.
   const username=grilladAlias?'gr-'+event.replaceAll('-','').slice(0,20):null;
   const identity=username?{
    email:'grillad-'+(await sha('grillad:internal:'+username)).slice(0,48)+'@accounts.grillad.invalid',
    email_confirm:true,app_metadata:{grillad_internal:true,grillad_username:username,control_client_request:event,must_change_password:true,
      grillad_central_phone_hash:await sha('grillad:central:'+event+':'+b.phone)}
   }:{phone:b.phone,phone_confirm:true,app_metadata:{control_client_request:event}};
   const password=grilladAlias?temporaryPassword():b.password;
   const created=await request('/auth/v1/admin/users',{...identity,password},service,service);
   if(!uuid.test(created?.id??''))throw Error('REVIEW');
   const data=await rpc('client_grillad_finish',{p_id:event,p_actor:u.id,p_session:c.session_id,p_user:created.id},service,service);
   if(data?.status!=='billing_only'||!uuid.test(data.org??''))throw Error('REVIEW');
   return reply(200,{ok:true,status:'billing_only',organization_id:data.org,request_id:event,...(username?{login_id:username,temporary_password:password,require_password_change:true}:{})});
  }catch{return reply(403,{ok:false,message:'Création refusée ou non confirmée. Ne pas réessayer sans rapprochement administrateur.'})}
 };
}
