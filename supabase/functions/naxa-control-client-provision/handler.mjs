// Server-only. Only GrillaD is mapped; no generic service-role proxy.
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const phone=/^\+[1-9]\d{7,14}$/;
const plans=new Set(['grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year']);
const valid=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max;
function claims(t){const b=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(b.padEnd(Math.ceil(b.length/4)*4,'=')))}
export function createClientProvisionHandler({url,anon,service,fetcher=fetch,origins=['https://naxa-control.pages.dev','https://control.naxa.cm']}){
 if(!url||!anon||!service||anon===service)throw Error('CONFIG');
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
   if(!uuid.test(u.id??'')||u.id!==c.sub||!uuid.test(c.session_id??'')||c.aal!=='aal2'||u.app_metadata?.app_code!=='naxa-control')throw Error('DENIED');
   if((await rpc('dashboard',{p_app:null},token))?.role!=='administrator')throw Error('DENIED');
   const raw=await req.text();if(raw.length>10000)throw Error('INPUT');const b=JSON.parse(raw);
   if(b.app!=='grillad'||!uuid.test(b.request_id??'')||!phone.test(b.phone??'')||!plans.has(b.plan)||!valid(b.organization,2,160)||!valid(b.site,2,160)||!valid(b.identity_note,15,500)||b.identity_verified!==true||b.customer_consent!==true||typeof b.password!=='string'||b.password.length<12||new TextEncoder().encode(b.password).length>72)throw Error('INPUT');
   if(await rpc('client_grillad_reserve',{p_id:b.request_id,p_phone:b.phone,p_org:b.organization,p_site:b.site,p_plan:b.plan,p_note:b.identity_note},token)!==true)throw Error('DENIED');
   // Only a new identity; never reset or adopt an existing user's credential.
   const created=await request('/auth/v1/admin/users',{phone:b.phone,phone_confirm:true,password:b.password,app_metadata:{control_client_request:b.request_id}},service,service);
   if(!uuid.test(created?.id??''))throw Error('REVIEW');
   const data=await rpc('client_grillad_finish',{p_id:b.request_id,p_actor:u.id,p_session:c.session_id,p_user:created.id},service,service);
   if(data?.status!=='billing_only'||!uuid.test(data.org??''))throw Error('REVIEW');
   return reply(200,{ok:true,status:'billing_only',organization_id:data.org,request_id:b.request_id});
  }catch{return reply(403,{ok:false,message:'Création refusée ou non confirmée. Ne pas réessayer sans rapprochement administrateur.'})}
 };
}
