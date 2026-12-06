// Short-lived, tab-local session continuity. Never persist passwords, refresh
// tokens, provisional sessions, MFA enrollment or dashboard/client data.
const KEY='naxa-control.verified-session.v1';
export const SESSION_MS=9*60*1000;
const kinds=new Set(['workspace','loyable-provision']);
export function tokenExpiry(token){
 try{
  if(typeof token!=='string'||token.length>16384||!/^[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+$/.test(token))return 0;
  const p=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
  const c=JSON.parse(atob(p.padEnd(Math.ceil(p.length/4)*4,'=')));
  return Number.isSafeInteger(c.exp)&&c.exp>0&&Number.isSafeInteger(c.exp*1000)?c.exp*1000:0;
 }catch{return 0}
}
export function clearVerifiedSession(storage){try{storage?.removeItem(KEY)}catch{}}
export function saveVerifiedSession(storage,{token,mode,kind,scope,deadline},now=Date.now()){
 const expiresAt=Math.min(deadline,tokenExpiry(token));
 if(typeof mode!=='string'||!mode||!kinds.has(kind)||typeof scope!=='string'||!scope||!Number.isSafeInteger(expiresAt)||expiresAt<=now||expiresAt-now>SESSION_MS){clearVerifiedSession(storage);return false}
 try{storage?.setItem(KEY,JSON.stringify({token,mode,kind,scope,expiresAt}));return !!storage}catch{return false}
}
export function readVerifiedSession(storage,mode,now=Date.now()){
 try{
  const raw=storage?.getItem(KEY);if(!raw)return null;
  const r=JSON.parse(raw);
  if(!r||r.mode!==mode||!kinds.has(r.kind)||typeof r.scope!=='string'||!r.scope||!Number.isSafeInteger(r.expiresAt)||r.expiresAt<=now||r.expiresAt-now>SESSION_MS||tokenExpiry(r.token)<r.expiresAt){clearVerifiedSession(storage);return null}
  return {token:r.token,mode:r.mode,kind:r.kind,scope:r.scope,expiresAt:r.expiresAt};
 }catch{clearVerifiedSession(storage);return null}
}
// Stored data is not authority. Validate the exact previously granted scope
// with the server on every reload before revealing authenticated content.
export async function validateVerifiedSession(record,{api,loyableOnly,scopeOf,now=Date.now}){
 if(!record||record.expiresAt<=now())throw Error('SESSION_EXPIRED');
 if(record.kind==='loyable-provision'){
  if(!loyableOnly||record.scope!=='loyable-only'||await api.loyablePasswordAllowed(record.token)!==true)throw Error('ACCESS_DENIED');
  if(record.expiresAt<=now())throw Error('SESSION_EXPIRED');
  return null;
 }
 if(loyableOnly||await api.sessionAllowed(record.token)!==true)throw Error('ACCESS_DENIED');
 const d=await api.dashboard(record.token,null);
 if(scopeOf(d)!==record.scope||record.expiresAt<=now())throw Error('ACCESS_DENIED');
 return d;
}
