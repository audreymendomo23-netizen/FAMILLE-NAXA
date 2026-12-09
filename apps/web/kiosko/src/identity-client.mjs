// Browser transport. Password, code and setup ticket live in memory only.
import {activationFields,setupFields,canonicalKioskoV2Identifier,validKioskoV2Password} from './recovered/identity-v2.mjs';
export function createIdentityClient({endpoint,sessionPath,origin,fetcher=fetch}){
 const u=new URL(endpoint,origin),s=new URL(sessionPath,origin);
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||s.origin!==origin||s.pathname!=='/api/session'||s.search||s.hash)throw Error('IDENTITY_CONFIG');
 async function send(body){const r=await fetcher(u.href,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok||data?.ok!==true)throw Error(['IDENTIFIER_UNAVAILABLE','PASSWORD_REJECTED','ACTIVATION_REVIEW_REQUIRED'].includes(data?.error)?data.error:'REQUEST_DENIED');return data}
 return Object.freeze({
 async begin(identifier,code){const f=activationFields(identifier,code);if(!f)throw Error('INVALID_FIELDS');const r=await send({action:'begin',...f});if(r.identifier!==f.identifier||!/^[a-f0-9]{64}$/.test(r.ticket??'')||r.expiresIn!==300)throw Error('INVALID_RECEIPT');return r.ticket},
 async complete(ticket,fields){const f=setupFields(fields);if(!f.ok||!/^[a-f0-9]{64}$/.test(ticket??''))throw Error('INVALID_FIELDS');const r=await send({action:'complete',ticket,fields:f.fields});if(r.identifier!==f.fields.identifier)throw Error('INVALID_RECEIPT');return r.identifier},
 async login(identifier,password){const id=canonicalKioskoV2Identifier(identifier);if(!id||!validKioskoV2Password(password))throw Error('INVALID_FIELDS');const r=await send({action:'login',identifier:id,password});if(typeof r.access_token!=='string'||!r.access_token||typeof r.actor!=='string')throw Error('INVALID_RECEIPT');const result=await fetcher(s.href,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({access_token:r.access_token})});const receipt=await result.json();if(!result.ok||receipt?.ok!==true||receipt.actor!==r.actor)throw Error('SESSION_DENIED');return true},
 async hasSession(){try{const r=await fetcher(s.href,{credentials:'same-origin',cache:'no-store',redirect:'error'});const j=await r.json();return r.ok&&j?.app_code==='kiosko'&&typeof j.access_token==='string'}catch{return false}}
 });
}
