// My NAXA only. All Auth Admin credentials stay in the server runtime.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validPassword=p=>typeof p==='string'&&p.length>=12&&new TextEncoder().encode(p).length<=72&&/\S/.test(p);
const fail=()=>{throw Error('CONTROL_PASSWORD_DENIED')};
function claims(token){try{const part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(part.padEnd(Math.ceil(part.length/4)*4,'=')))}catch{return null}}
export function createPasswordHandler({url,anon,service,fetcher=fetch,scopedStaffCandidate=false,origins=['https://naxa-control.pages.dev','https://control.naxa.cm']}){
 if(!url||!anon||!service||anon===service)throw Error('CONTROL_CONFIGURATION');
 async function request(path,body,{token,key=anon,method='POST'}={}){
  const r=await fetcher(url+path,{method,headers:{apikey:key,authorization:'Bearer '+(token??key),'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!r.ok)fail();
  if(r.status===204)return null;
  const text=await r.text();return text?JSON.parse(text):null;
 }
 const rpc=(name,body,token,key=anon)=>request('/rest/v1/rpc/naxa_control_'+name,body,{token,key});
 const auth=(path,body,options)=>request('/auth/v1/'+path,body,options);
 async function identity(token){
  const user=await auth('user',undefined,{token,method:'GET'}),c=claims(token);
  if(!uuid.test(user?.id??'')||c?.sub!==user.id||!uuid.test(c?.session_id??'')||user?.app_metadata?.app_code!=='naxa-control')fail();
  return {user,session:c.session_id,token,aal:c.aal};
 }
 const transition=(actor,target,action,generation)=>rpc('password_transition',{p_actor:actor.user.id,p_session:actor.session,p_target:target,p_action:action,p_generation:generation??null},service,service);
 async function signIn(email,password,id){
  const s=await auth('token?grant_type=password',{email,password});
  if(s?.user?.id!==id||typeof s?.access_token!=='string')fail();
  return s.access_token;
 }
 const logout=(token,scope='global')=>auth('logout?scope='+scope,undefined,{token});
 async function requireAdmin(actor){
  if(!['aal1','aal2'].includes(actor.aal))fail();
  if(actor.aal==='aal1'){const policy=await rpc('password_status',{},actor.token);if(!['legacy','ready'].includes(policy?.state)||policy?.mfa_required!==false)fail();}
  if((await rpc('dashboard',{p_app:null},actor.token))?.role!=='administrator')fail();
 }
 async function issue(actor,target,generation,password,recover=false){
  const g=await transition(actor,target,recover?'begin_recover':'begin_issue',generation);
  if(!uuid.test(g??''))fail();
  const u=await auth('admin/users/'+target,undefined,{key:service,method:'GET'});
  if(u?.id!==target||u?.app_metadata?.app_code!=='naxa-control'||u?.app_metadata?.control_password_managed!==true||typeof u.email!=='string')fail();
  await auth('admin/users/'+target,{password},{key:service,method:'PUT'});
  const session=await signIn(u.email,password,target);await logout(session);
  await transition(actor,target,'finish_issue',g);
 }
 return async req=>{
  const origin=req.headers.get('origin');
  const headers={'content-type':'application/json','cache-control':'no-store','vary':'Origin',...(origin&&origins.includes(origin)?{'access-control-allow-origin':origin,'access-control-allow-headers':'authorization, apikey, content-type','access-control-allow-methods':'POST, OPTIONS'}:{})};
  const respond=(status,data)=>new Response(status===204?null:JSON.stringify(data),{status,headers});
  if(origin&&!origins.includes(origin))return respond(403,{ok:false});
  if(req.method==='OPTIONS')return respond(204,null);
  if(req.method!=='POST')return respond(405,{ok:false});
  try{
   const bearer=req.headers.get('authorization')??'';
   if(!bearer.startsWith('Bearer ')||bearer.length>12000)fail();
   const actor=await identity(bearer.slice(7));
   const raw=await req.text();if(raw.length>10000)fail();
   const b=JSON.parse(raw);
   if(!b||typeof b!=='object'||Array.isArray(b))fail();
   if(b.action==='create'){
    await requireAdmin(actor);
    if(!uuid.test(b.request_id??'')||!validPassword(b.password))fail();
    const rows=await rpc('staff_list',{},actor.token);
    const r=Array.isArray(rows)?rows.find(x=>x.id===b.request_id&&x.status==='pending_identity'):null;
    if(!r||typeof r.email!=='string')fail();
    if(!['commercial','technical','brand_ambassador'].includes(r.role_code)){
     if(scopedStaffCandidate!==true||!['finance','support'].includes(r.role_code)||r.region_code!=='ALL'||r.territory!==null||await rpc('staff_scoped_provisionable',{p_request:r.id},actor.token)!==true)fail();
    }
    // No known credential until identity binding succeeds. An orphan is not an operator.
    const random=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('')+'Aa1!';
    let id=await rpc('password_pending_identity',{p_request:r.id},actor.token);
    if(id===null){const created=await auth('admin/users',{email:r.email,password:random,email_confirm:true,app_metadata:{app_code:'naxa-control',control_password_managed:true,control_request_id:r.id}},{key:service});id=created?.id;}
    if(!uuid.test(id??''))fail();
    if(await rpc('staff_bind',{p_request:r.id,p_user:id,p_reason:'Managed internal account provisioning'},actor.token)!==true)fail();
    await issue(actor,id,null,b.password);
   }else if(b.action==='reset'||b.action==='recover'){
    await requireAdmin(actor);
    if(!uuid.test(b.target??'')||(b.generation!==null&&!uuid.test(b.generation??''))||!validPassword(b.password))fail();
    if(b.action==='recover'&&b.generation===null)fail();
    await issue(actor,b.target,b.generation,b.password,b.action==='recover');
   }else if(b.action==='rotate'){
    if(!uuid.test(b.generation??'')||!validPassword(b.password)||!validPassword(b.temporary)||b.password===b.temporary||typeof actor.user.email!=='string')fail();
    const state=await rpc('password_status',{},actor.token);
    if(state?.state!=='temporary'||state.generation!==b.generation)fail();
    const proof=await signIn(actor.user.email,b.temporary,actor.user.id);
    await logout(proof,'local');
    const g=await transition(actor,actor.user.id,'begin_rotate',b.generation);
    if(!uuid.test(g??''))fail();
    await auth('admin/users/'+actor.user.id,{password:b.password},{key:service,method:'PUT'});
    const fresh=await signIn(actor.user.email,b.password,actor.user.id);
    await logout(fresh);
    const finalToken=await signIn(actor.user.email,b.password,actor.user.id);
    const finalActor=await identity(finalToken);
    await transition(finalActor,actor.user.id,'finish_rotate',g);
    await logout(finalToken,'local');
   }else fail();
   return respond(200,{ok:true,relogin:b.action==='rotate'});
  }catch{return respond(403,{ok:false,message:'Opération refusée ou incomplète. Contactez votre administrateur.'})}
 };
}

 // Route a single immutable preview origin without changing the stable handler.
 // Origin is not identity; both handlers enforce the server-side authorization checks.
 export function createPasswordPreviewRouter(config,{enabled=false,origin=''}={}){
  const stable=createPasswordHandler({...config,scopedStaffCandidate:false});
  const preview=enabled===true&&/^https:\/\/[a-f0-9]{6,64}\.naxa-control\.pages\.dev$/.test(origin)?createPasswordHandler({...config,scopedStaffCandidate:true,origins:[origin]}):null;
  return req=>preview&&req.headers.get('origin')===origin?preview(req):stable(req);
 }
