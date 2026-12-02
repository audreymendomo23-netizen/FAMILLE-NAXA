// Dedicated hosted acceptance gateway. No signup, recovery, payment, mutation or provisioning.
import {handle} from '../grillad/handler.mjs';
const project='https://idupfjbkwjcavyisxteo.supabase.co';
const browserOrigin='http://127.0.0.1:4181';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const phonePattern=/^\+[1-9][0-9]{7,14}$/;
const readActions=new Set(['snapshot','attendance_status','notice_feed','daily_list','connect_list','pilotage_status','security_list','prediction']);
Deno.serve(async(req)=>{
 const origin=req.headers.get('origin');
 const headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type'};
 if(origin===browserOrigin)headers['Access-Control-Allow-Origin']=browserOrigin;
 const reply=(status:number,error:string)=>new Response(JSON.stringify({error}),{status,headers});
 if(origin&&origin!==browserOrigin)return reply(403,'ORIGIN_DENIED');
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply(405,'METHOD');
 const val=(name:string)=>Deno.env.get(name)??'';
 const url=val('SUPABASE_URL').replace(/\/$/,'');
 const key=val('SUPABASE_ANON_KEY'),service=val('SUPABASE_SERVICE_ROLE_KEY');
 const org=val('GRILLAD_REPLAY_ORG_ID'),siteA=val('GRILLAD_REPLAY_SITE_A_ID'),siteB=val('GRILLAD_REPLAY_SITE_B_ID');
 const owner={id:val('GRILLAD_REPLAY_OWNER_ID'),phone:val('GRILLAD_REPLAY_OWNER_PHONE'),role:'owner'};
 const seller={id:val('GRILLAD_REPLAY_SELLER_ID'),phone:val('GRILLAD_REPLAY_SELLER_PHONE'),role:'seller'};
 if(url!==project||!key||!service||![org,siteA,siteB,owner.id,seller.id].every(x=>uuid.test(x))||siteA===siteB||owner.id===seller.id||owner.phone===seller.phone||![owner.phone,seller.phone].every(x=>phonePattern.test(x)))return reply(503,'REPLAY_FIXTURES_NOT_CONFIGURED');
 let body:Record<string,unknown>;
 try{const raw=await req.clone().text();if(raw.length>20000)return reply(413,'TOO_LARGE');body=JSON.parse(raw);if(!body||typeof body!=='object'||Array.isArray(body))throw Error();}catch{return reply(400,'INVALID_BODY')}
 const action=String(body.action??'');
 const env={url,key,service,origins:[browserOrigin]};
 const fetchJson=async(path:string,token:string,apiKey:string)=>{const r=await fetch(project+path,{headers:{apikey:apiKey,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(10000)});return r.ok?await r.json():null;};
 const marked=(u:any,id:string,phone:string)=>u?.id===id&&u?.app_metadata?.grillad_replay===true&&String(u?.phone??'').replace(/^\+/,'')===phone.slice(1);
 try{
  if(action==='login'){
   if(body.request!=null||body.invite!=null||body.platform!=='web')return reply(403,'REPLAY_SCOPE');
   const expected=[owner,seller].find(x=>x.phone===body.phone);
   if(!expected)return reply(403,'REPLAY_SCOPE');
   const u=await fetchJson('/auth/v1/admin/users/'+expected.id,service,service);
   if(!marked(u,expected.id,expected.phone))return reply(403,'REPLAY_SCOPE');
   const result=await handle(req,env);
   if(!result.ok)return result;
   const s=(await result.clone().json()).result;
   const expectedSites=expected.role==='owner'?[siteA,siteB]:[siteA];
   const valid=s?.user_id===expected.id&&!s?.renewal_only&&Array.isArray(s?.sites)&&s.sites.length===expectedSites.length&&expectedSites.every(site=>s.sites.some((x:any)=>x.org===org&&x.site===site&&x.role===expected.role));
   if(!valid){
    if(typeof s?.access==='string')await handle(new Request(req.url,{method:'POST',headers:{authorization:'Bearer '+s.access,'content-type':'application/json'},body:JSON.stringify({action:'logout'})}),env).catch(()=>{});
    return reply(403,'REPLAY_SCOPE');
   }
   return result;
  }
  if(action!=='logout'&&!readActions.has(action))return reply(403,'REPLAY_ACTION_DENIED');
  const bearer=req.headers.get('authorization')??'';
  if(!/^Bearer \S+$/.test(bearer))return reply(401,'SESSION');
  const u=await fetchJson('/auth/v1/user',bearer.slice(7),key);
  if(![owner,seller].some(x=>marked(u,x.id,x.phone)))return reply(403,'REPLAY_SCOPE');
  if(action!=='logout'&&(body.org!==org||![siteA,siteB].includes(String(body.site??''))))return reply(403,'REPLAY_SCOPE');
  // Business RPC still independently enforces seller cross-site denial.
  return await handle(req,env);
 }catch{return reply(503,'REPLAY_UNAVAILABLE');}
});
