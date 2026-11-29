// Adapted from ZIPPLE session.mjs. No token in persistent browser storage.
export function parseSession(j,now=Date.now()){
 if(!j||j.app_id!=="LOYABLE"||typeof j.member_id!=="string"||!j.member_id.trim()||typeof j.organization_id!=="string"||!j.organization_id.trim()||!["owner","manager","concierge","tenant","publisher","support"].includes(j.role)||!Number.isSafeInteger(j.expires_at)||j.expires_at<=now||!Array.isArray(j.sites)||j.sites.some(s=>!s||typeof s.id!=="string"||!s.id.trim()||typeof s.name!=="string")||new Set(j.sites.map(s=>s.id)).size!==j.sites.length||"refresh_token" in j||"access_token" in j)throw Error("invalid_session");
 return Object.freeze({app_id:j.app_id,member_id:j.member_id,organization_id:j.organization_id,role:j.role,expires_at:j.expires_at,sites:Object.freeze(j.sites.map(s=>Object.freeze({id:s.id,name:s.name})))});
}
export async function request(action,body={},fetcher=fetch){
 if(!["login","refresh","logout","recovery"].includes(action))throw Error("invalid_action");
 const r=await fetcher("/session/"+action,{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,app_id:"LOYABLE"})});
 if(!r.ok)throw Error("request_failed");
 return r.status===204?null:r.json();
}
export async function login(identifier,password,remember,fetcher=fetch){
 if(!identifier.trim()||!password)throw Error("invalid_credentials");
 return parseSession(await request("login",{identifier:identifier.trim(),password,remember_device:remember===true},fetcher));
}
export async function restore(fetcher=fetch){return parseSession(await request("refresh",{},fetcher))}
