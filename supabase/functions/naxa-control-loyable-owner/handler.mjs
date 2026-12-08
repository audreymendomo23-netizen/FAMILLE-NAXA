// Dedicated LOYABLE owner endpoint. No generic product proxy, no native support impersonation.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const login=/^LY-[A-Z0-9]{12}$/;
const valid=(x,min,max)=>typeof x==='string'&&x.trim().length>=min&&x.trim().length<=max;
function claims(t){const b=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(b.padEnd(Math.ceil(b.length/4)*4,'=')))}
export function createLoyableOwnerHandler({url,anon,service,fetcher=fetch,activationV2=null,origins=['https://naxa-control.pages.dev','https://control.naxa.cm']}){
 if(!url||!anon||!service||anon===service)throw Error('CONFIG');
 async function request(path,body,token,key=anon,method='POST'){
  const r=await fetcher(url+path,{method,headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('DENIED');return r.json();
 }
 const rpc=(n,b,t,k)=>request('/rest/v1/rpc/naxa_control_'+n,b,t,k);
 return async req=>{
  const origin=req.headers.get('origin'),headers={'content-type':'application/json','cache-control':'no-store','vary':'Origin',...(origins.includes(origin)?{'access-control-allow-origin':origin,'access-control-allow-headers':'authorization, apikey, content-type','access-control-allow-methods':'POST, OPTIONS'}:{})};
  const reply=(status,data)=>new Response(status===204?null:JSON.stringify(data),{status,headers});
  if(origin&&!origins.includes(origin))return reply(403,{ok:false});if(req.method==='OPTIONS')return reply(204,null);if(req.method!=='POST')return reply(405,{ok:false});
  try{
   const token=(req.headers.get('authorization')??'').replace(/^Bearer /,'');if(!token||token.length>12000)throw Error('DENIED');
   const u=await request('/auth/v1/user',undefined,token,anon,'GET'),c=claims(token);
   if(!uuid.test(u.id??'')||u.id!==c.sub||!uuid.test(c.session_id??'')||!['aal1','aal2'].includes(c.aal)||u.app_metadata?.app_code!=='naxa-control')throw Error('DENIED');
   if(c.aal==='aal1'){if(await rpc('loyable_password_allowed',{},token)!==true)throw Error('DENIED');}else if((await rpc('dashboard',{p_app:null},token))?.role!=='administrator')throw Error('DENIED');
   const raw=await req.text();if(raw.length>10000)throw Error('INPUT');const b=JSON.parse(raw);
   if(b.app!=='loyable'||b.kind!=='owner'||!uuid.test(b.request_id??'')||!valid(b.name,1,120)||!valid(b.organization,1,160)||!valid(b.identity_note,15,500)||b.identity_verified!==true||b.customer_consent!==true)throw Error('INPUT');
   const v2=b.identity_version===2;
   if((v2&&(!activationV2||typeof activationV2.issue!=='function'||!valid(b.family_name,2,120)))||(!v2&&b.identity_version!==undefined))throw Error('INPUT');
   if(v2){const family=b.family_name.trim().normalize('NFKD').replace(/\p{M}/gu,'').toUpperCase();const normalized=family.replace(/[^A-Z]+/g,'-').replace(/-$/,'');if(!/^[A-Z][A-Z '\u2019-]*$/.test(family)||normalized.length<2||normalized.length>40)throw Error('INPUT');}
   const reservation=await rpc('loyable_owner_reserve',{p_id:b.request_id,p_name:b.name,p_org:b.organization,p_note:b.identity_note},token);
   const expectedAlias='ly-'+b.request_id.toLowerCase()+'@example.invalid',expectedLogin='LY-'+b.request_id.replaceAll('-','').slice(0,12).toUpperCase();
   if(reservation?.auth_alias!==expectedAlias||reservation?.login_id!==expectedLogin||!login.test(expectedLogin))throw Error('RESERVATION');
   // Native alias, random initial credential. Never persisted or logged by My NAXA.
   const temporaryPassword='Ly7!'+crypto.randomUUID()+crypto.randomUUID().slice(0,8);
   const created=await request('/auth/v1/admin/users',{email:expectedAlias,email_confirm:true,password:temporaryPassword,app_metadata:{control_loyable_request:b.request_id.toLowerCase()}},service,service);
   if(!uuid.test(created?.id??''))throw Error('REVIEW');
   const data=await rpc('loyable_owner_finish',{p_id:b.request_id,p_actor:u.id,p_session:c.session_id,p_user:created.id},service,service);
   if(data?.status!=='onboarding_required'||data.login_id!==expectedLogin||data.account_id!==b.request_id.toLowerCase()||!uuid.test(data.organization_id??''))throw Error('REVIEW');
   if(v2){
    const issued=await activationV2.issue({id:u.id,session:c.session_id},{id:b.request_id.toLowerCase(),familyName:b.family_name.trim()});
    if(issued?.ok!==true||!/^LY-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(issued.identifier??'')||!/^\d{6}$/.test(issued.code??'')||issued.expiresIn!==600)throw Error('REVIEW');
    return reply(200,{ok:true,identity_version:2,login_id:issued.identifier,activation_code:issued.code,expires_in:issued.expiresIn,require_password_change:true,request_id:b.request_id});
   }
   return reply(200,{ok:true,login_id:data.login_id,temporary_password:temporaryPassword,require_password_change:true,request_id:b.request_id});
  }catch{return reply(403,{ok:false,message:'Création non confirmée. Ne pas réessayer avant rapprochement administrateur.'})}
 };
}
