// Classify only the approved GrillaD namespace; historical IDs and phone logins remain unchanged.
export function readableLogin(value){
 if(typeof value!=='string')return null;
 const lower=value.trim().toLowerCase();
 if(/^gr-[0-9a-f]{20}$/.test(lower))return null;
 const canonical=value.trim().toUpperCase();
 // V2 aliases may end in an attached numeric sequence, and may be personalized.
 // Preserve the legacy namespace and internal UUID-derived aliases.
 if(/^GR-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(canonical)&&canonical.slice(3).length>=2&&canonical.slice(3).length<=46&&/[0-9]/.test(canonical.slice(3)))return canonical;
 const m=/^GR-([A-Z]+(?:-[A-Z]+)*)(?:-([2-9]|[1-9][0-9]{1,5}))?$/.exec(canonical);
 return m&&m[1].length>=2&&m[1].length<=40?canonical:null;
}
export async function resolveReadableLogin(value,enabled,lookup){
 if(enabled!==true)return {kind:'legacy'};
 const canonical=readableLogin(value);
 if(!canonical)return {kind:'legacy'};
 const native=await lookup('grillad',canonical);
 if(native===null)return {kind:'unknown',canonical};
 if(typeof native!=='string'||!/^gr-[0-9a-f]{20}$/.test(native))throw Error('ALIAS_RESOLUTION_INVALID');
 return {kind:'resolved',native};
}
export function validReadableRequest(body){
 if(body.action==='recovery')return true;
 if(body.action==='login')return typeof body.password==='string'&&body.password.length>=1&&body.password.length<=256&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.installation)&&['web','android'].includes(body.platform)&&body.request==null&&body.invite==null;
 if(body.action==='first_use'){
  const old=body.password,next=body.new_password;
  return typeof old==='string'&&old.length>=12&&new TextEncoder().encode(old).length<=72&&typeof next==='string'&&Array.from(next).length>=8&&Array.from(next).length<=64&&new TextEncoder().encode(next).length<=72&&/[a-z]/.test(next)&&/[A-Z]/.test(next)&&/[0-9]/.test(next)&&old!==next;
 }
 return false;
}
