// Adapted from NAXA SERVICES Auth API and ZIPPLE server-only adapter. No donor tables accessed.
const enc=encodeURIComponent, deny=()=>{throw Error("DENIED")};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validRefresh=x=>typeof x==="string"&&x.length>0&&x.length<=3000&&!/\s/.test(x);
const idFormat=/^LY-[A-Z0-9]{4,12}$/;
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(x)))).map(b=>b.toString(16).padStart(2,"0")).join("");
const reply=(status,body)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
function claim(token,key){try{const p=token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");return JSON.parse(atob(p.padEnd(Math.ceil(p.length/4)*4,"=")))[key]}catch{return null}}
export function createLoyableAuth({url,anonKey,serviceKey,fetcher=fetch,diagnostic=()=>{}}){
 if(!url||!anonKey||!serviceKey)throw Error("CONFIG");
 const base=url.replace(/\/$/,"");
 async function call(path,{key=serviceKey,bearer=key,method="GET",body,headers={}}={}){
  const r=await fetcher(base+path,{method,headers:{apikey:key,Authorization:"Bearer "+bearer,"Content-Type":"application/json",...headers},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",cache:"no-store"});
  if(!r.ok)deny();const t=await r.text();return t?JSON.parse(t):null;
 }
 const rest=(path,opts)=>call("/rest/v1/"+path,opts),auth=(path,body,bearer,method="POST")=>call("/auth/v1/"+path,{key:anonKey,bearer:bearer??anonKey,method,body});
 const rpc=(name,body)=>rest("rpc/"+name,{method:"POST",body});
 const one=async path=>{const rows=await rest(path);if(!Array.isArray(rows)||rows.length!==1)deny();return rows[0]};
 async function account(id){const a=await one("ly_auth_accounts?active=eq.true&id=eq."+enc(id));await one("ly_auth_orgs?active=eq.true&id=eq."+enc(a.org_id));return a}
 async function payload(a,d,g){
  if(!a.active||!g?.access_token||!validRefresh(g?.refresh_token)||!g?.user?.id||g.user.id!==a.auth_user_id||!uuid.test(d.session_id)||claim(g.access_token,"session_id")!==d.session_id)deny();
  const scopes=await rest("ly_auth_scopes?select=site_id&account_id=eq."+enc(a.id)+"&org_id=eq."+enc(a.org_id));
  const sites=await rest("ly_auth_sites?select=id,name&active=eq.true&org_id=eq."+enc(a.org_id));
  const allowed=sites.filter(s=>a.role_code==="owner"||scopes.some(x=>x.site_id===s.id));
  return {app_code:"loyable",device_id:d.id,access_token:g.access_token,refresh_token:g.refresh_token,expires_in:g.expires_in,require_password_change:a.password_change_required===true,account:{member_id:a.id,organization_id:a.org_id,display_name:a.display_name,role_code:a.role_code,default_locale:a.locale,active_site_ids:allowed.map(x=>x.id),active_sites:allowed,accepted_legal_documents:a.accepted_legal_documents}};
 }
 async function verified(bearer,installation){
  if(!bearer)deny();const u=await auth("user",undefined,bearer,"GET");
  const a=await one("ly_auth_accounts?active=eq.true&auth_user_id=eq."+enc(u.id));await account(a.id);
  const sid=claim(bearer,"session_id");if(!uuid.test(sid)||claim(bearer,"sub")!==u.id)deny();
  const d=await one("ly_auth_devices?revoked=eq.false&account_id=eq."+enc(a.id)+"&installation_id=eq."+enc(installation)+"&session_id=eq."+enc(sid));
  return {a,d};
 }
 return async req=>{
  if(req.method!=="POST")return reply(405,{message:"Requête refusée."});
  let body;try{const raw=await req.text();if(raw.length>8192)deny();body=JSON.parse(raw);if(body.app_code!=="loyable"||!uuid.test(body.device?.installation_id??""))deny()}catch{return reply(403,{message:"Requête refusée."})}
  const installation=body.device.installation_id,action=body.action,id=String(body.identifier??"").trim().toUpperCase(),bearer=(req.headers.get("authorization")??"").replace(/^Bearer /i,"");
  let stage="dispatch";
  try{
   if(action==="login"||action==="request_recovery"){
    if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:installation:"+action+":"+installation)})||!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:"+action+":"+id.slice(0,80))}))return reply(429,{message:"Réessayez plus tard."});
    if(action==="request_recovery"){
     if(idFormat.test(id)){const rows=await rest("ly_auth_accounts?select=id&active=eq.true&login_id=eq."+enc(id));if(rows.length===1)await rest("ly_auth_recovery",{method:"POST",body:{account_id:rows[0].id,note:String(body.request_note??"").slice(0,500)}})}
     return reply(200,{accepted:true,message:"Demande reçue."});
    }
    if(!idFormat.test(id)||typeof body.password!=="string"||!body.password||body.password.length>256)deny();
    const a=await one("ly_auth_accounts?active=eq.true&login_id=eq."+enc(id));await account(a.id);
    const g=await auth("token?grant_type=password",{email:a.auth_alias,password:body.password});
    if(g.user?.id!==a.auth_user_id)deny();const sid=claim(g.access_token,"session_id");if(!uuid.test(sid))deny();
    const rows=await rest("ly_auth_devices?on_conflict=account_id,installation_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=representation"},body:{account_id:a.id,installation_id:installation,session_id:sid,refresh_hash:await hash(g.refresh_token),remember_device:body.remember_device===true,revoked:false}});
    if(rows?.length!==1)deny();return reply(200,await payload(a,rows[0],g));
   }
   if(action==="refresh"){
    if(!validRefresh(body.refresh_token))deny();
    stage="refresh_claim";const reservation=await hash(crypto.randomUUID());const did=await rpc("ly_auth_claim_refresh",{p_hash:await hash(body.refresh_token),p_installation:installation,p_claim:reservation});if(!uuid.test(did))deny();
    const d=await one("ly_auth_devices?id=eq."+enc(did)+"&revoked=eq.false&refresh_hash=eq."+enc(reservation));const a=await account(d.account_id);
    stage="refresh_gotrue";const g=await auth("token?grant_type=refresh_token",{refresh_token:body.refresh_token});if(g.user?.id!==a.auth_user_id||claim(g.access_token,"session_id")!==d.session_id)deny();
    stage="refresh_commit";const rows=await rest("ly_auth_devices?id=eq."+enc(did)+"&revoked=eq.false&refresh_hash=eq."+enc(reservation),{method:"PATCH",headers:{Prefer:"return=representation"},body:{refresh_hash:await hash(g.refresh_token)}});
    if(rows?.length!==1)deny();return reply(200,await payload(a,rows[0],g));
   }
   if(action==="logout"){
    const {d}=await verified(bearer,installation);
    await rest("ly_auth_devices?id=eq."+enc(d.id),{method:"PATCH",body:{revoked:true,remember_device:false}});
    await auth("logout?scope=local",undefined,bearer);return reply(200,{signed_out:true});
   }
   if(action==="change_password"){
    const {a,d}=await verified(bearer,installation);
    if(typeof body.new_password!=="string"||body.new_password.length<10||body.new_password.length>256||typeof body.current_password!=="string"||!body.current_password||body.current_password.length>256||typeof body.refresh_token!=="string"||await hash(body.refresh_token)!==d.refresh_hash)deny();
    if(!await rpc("ly_auth_rate_limit",{p_bucket:await hash("loyable:change:"+a.id)}))return reply(429,{message:"Réessayez plus tard."});
    const proof=await auth("token?grant_type=password",{email:a.auth_alias,password:body.current_password});if(proof.user?.id!==a.auth_user_id)deny();
    await auth("logout?scope=local",undefined,proof.access_token);
    await auth("user",{password:body.new_password},bearer,"PUT");
    await rest("ly_auth_accounts?id=eq."+enc(a.id),{method:"PATCH",body:{password_change_required:false}});
    // Re-authenticate and issue a new session after password change, never reuse the pre-change token.
    const g=await auth("token?grant_type=password",{email:a.auth_alias,password:body.new_password});if(g.user?.id!==a.auth_user_id)deny();
    const sid=claim(g.access_token,"session_id");if(!uuid.test(sid))deny();
    const rows=await rest("ly_auth_devices?id=eq."+enc(d.id)+"&revoked=eq.false&session_id=eq."+enc(d.session_id),{method:"PATCH",headers:{Prefer:"return=representation"},body:{session_id:sid,refresh_hash:await hash(g.refresh_token)}});
    if(rows?.length!==1)deny();return reply(200,await payload({...a,password_change_required:false},rows[0],g));
   }
   return reply(400,{message:"Requête refusée."});
  }catch{diagnostic(stage);return reply(401,{message:"Identifiant ou mot de passe incorrect, ou session expirée."})}
 };
}
