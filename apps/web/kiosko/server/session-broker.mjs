// Same-origin session broker. Auth verifies bearer; SQL verifies application and live session.
const cookieName='__Host-kiosko-access';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const jwt=v=>typeof v==='string'&&v.length<=8192&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v);
const secureOrigin=v=>{const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('CONFIG');return u.origin};
function cookie(req){const rows=(req.headers.get('Cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(cookieName+'='));return rows.length===1?rows[0].slice(cookieName.length+1):null}
function response(body,status=200,setCookie){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store, private','Pragma':'no-cache','X-Content-Type-Options':'nosniff','Vary':'Cookie',...(setCookie?{'Set-Cookie':setCookie}:{})}})}
const expire=cookieName+'=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0';
export function createSessionBroker({authOrigin,publishableKey,appOrigin,fetcher=fetch,now=()=>Date.now()}){
 const auth=secureOrigin(authOrigin),origin=secureOrigin(appOrigin);
 if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey??''))throw Error('PUBLIC_KEY_REQUIRED');
 async function verify(token){
  if(!jwt(token))throw Error('AUTH_REQUIRED');
  const headers={apikey:publishableKey,Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const user=await fetcher(auth+'/auth/v1/user',{headers,redirect:'error',cache:'no-store'});
  if(!user.ok)throw Error('AUTH_REQUIRED');const u=await user.json();
  if(!uuid(u.id)||u.app_metadata?.must_change_password===true)throw Error('AUTH_REQUIRED');
  const result=await fetcher(auth+'/rest/v1/rpc/kiosko_gateway',{method:'POST',headers,redirect:'error',cache:'no-store',body:JSON.stringify({p_operation:'workspace_context',p_args:{},p_actor:null})});
  if(!result.ok)throw Error('AUTH_REQUIRED');const c=await result.json();
  if(c?.app_code!=='kiosko'||c.actor!==u.id||!uuid(c.app_id)||!Array.isArray(c.sites)||!Array.isArray(c.billing_orgs))throw Error('AUTH_REQUIRED');
  // Expiration is read only after the token has been verified by Auth and SQL.
  const claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
  if(claims.sub!==u.id||!uuid(claims.session_id)||!Number.isSafeInteger(claims.exp))throw Error('AUTH_REQUIRED');
  const ttl=Math.min(300,claims.exp-Math.floor(now()/1000));if(ttl<=0)throw Error('AUTH_REQUIRED');
  return {actor:u.id,ttl};
 }
 return async req=>{
  if(new URL(req.url).origin!==origin)return response({error:'ORIGIN_DENIED'},403);
  const site=req.headers.get('Sec-Fetch-Site'),requestOrigin=req.headers.get('Origin');
  if(site&&site!=='same-origin'||requestOrigin&&requestOrigin!==origin)return response({error:'ORIGIN_DENIED'},403);
  if(req.method==='DELETE'){if(requestOrigin!==origin)return response({error:'ORIGIN_DENIED'},403);return response({ok:true},200,expire)}
  if(!['GET','POST'].includes(req.method))return response({error:'METHOD_DENIED'},405);
  try{
   let token=cookie(req);
   if(req.method==='POST'){
    if(requestOrigin!==origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return response({error:'ORIGIN_DENIED'},403);
    const raw=await req.text();if(raw.length>10000)throw Error('AUTH_REQUIRED');
    const body=JSON.parse(raw);if(Object.keys(body).join(',')!=='access_token')throw Error('AUTH_REQUIRED');
    token=body.access_token;
   }
   const v=await verify(token);
   if(req.method==='POST')return response({ok:true,actor:v.actor},200,cookieName+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+v.ttl);
   return response({app_code:'kiosko',access_token:token,actor:v.actor});
  }catch{return response({error:'SESSION_UNAVAILABLE'},401,expire)}
 };
}
