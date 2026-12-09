import {createKioskoIdentityRuntime} from './runtime.mjs';
import {createKioskoIdentitySqlAdapters} from './sql-store.mjs';
import {createKioskoAuthProvider} from './auth-provider.mjs';
import {initialLogin,canonicalPersonalLogin} from './identity-v2.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
// Host supplies distinct least-privilege SQL connections, trusted network source and password checker.
export function createKioskoIdentityIntegration({issuerQuery,activatorQuery,auth,resolveTrustedSource,passwordAllowed,key,crypto=globalThis.crypto}){
 if(typeof resolveTrustedSource!=='function'||typeof passwordAllowed!=='function'||!(key instanceof Uint8Array)||key.length<32)throw Error('IDENTITY_CONFIG');
 const one=async(q,statement,args)=>{const rows=await q(statement,args);return rows.length===1?rows[0].value:null};
 const adapters=createKioskoIdentitySqlAdapters({issuerQuery,activatorQuery});
 const provider=createKioskoAuthProvider({...auth,rotationContext:r=>one(activatorQuery,'select kiosko_private.identity_rotation_context($1::uuid,$2::uuid,$3::uuid) as value',[r.operation,r.userId,r.organizationId]),loginContext:id=>one(activatorQuery,'select kiosko_private.identity_login_context($1::text) as value',[id])});
 const mac=crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 async function allowAttempt(context){try{const source=await resolveTrustedSource(context);if(typeof source!=='string'||!source||source.length>256)return false;const digest=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',await mac,new TextEncoder().encode(JSON.stringify(['kiosko-source-v2',source])))),v=>v.toString(16).padStart(2,'0')).join('');return await one(activatorQuery,'select kiosko_private.identity_take_source($1::text) as value',[digest])===true}catch{return false}}
 const runtime=createKioskoIdentityRuntime({...adapters,provider,passwordAllowed,allowAttempt,key,crypto});
 return Object.freeze({
 // Trusted My NAXA server handoff; NOT an anonymous HTTP operation.
 async provision(actor,p){if(![actor?.id,actor?.session,p?.requestId,p?.userId,p?.organizationId].every(uuid)||typeof p.familyName!=='string')return {ok:false,error:'PROVISION_DENIED'};let stem;try{stem=initialLogin('kiosko',p.familyName).slice(3)}catch{return {ok:false,error:'PROVISION_DENIED'}}
  if(await one(issuerQuery,'select kiosko_private.identity_register($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::text) as value',[actor.id,actor.session,p.requestId,p.userId,p.organizationId,stem])!==true)return {ok:false,error:'PROVISION_DENIED'};
  return runtime.issue(actor,{requestId:p.requestId,familyName:p.familyName})
 },
 begin:(identifier,code,context)=>runtime.begin(identifier,code,context),
 async complete(ticket,fields,context){if(!await allowAttempt(context))return {ok:false,error:'ACTIVATION_DENIED'};return runtime.complete(ticket,fields)},
 async login(identifier,password,context){if(!await allowAttempt(context))throw Error('AUTH_DENIED');const canonical=canonicalPersonalLogin('kiosko',identifier);if(!canonical)throw Error('AUTH_DENIED');return provider.login(canonical,password)}
 });
}
