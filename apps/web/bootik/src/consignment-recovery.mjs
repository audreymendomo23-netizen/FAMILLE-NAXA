// Store only an opaque request UUID and the digest of the action, never its payload or credentials.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
export async function consignmentJournal(session,site,activity,storage=localStorage){
 if(![session.organization_id,session.member_id,site,activity].every(v=>uuid.test(v??''))||typeof session.scope_stamp!=='string'||!session.scope_stamp)throw Error('INVALID_SCOPE');
 const key='bootik-consign-v1:'+await digest(JSON.stringify([session.organization_id,session.member_id,session.scope_stamp,site,activity]));
 const read=()=>{const raw=storage.getItem(key);if(raw===null)return null;const v=JSON.parse(raw);if(!uuid.test(v?.id??'')||!/^[0-9a-f]{64}$/.test(v?.digest??''))throw Error('INVALID_JOURNAL');return v};
 return {key,read,async reserve(payload){
  const fingerprint=await digest(JSON.stringify(payload));const prior=read();
  if(prior){if(prior.digest!==fingerprint)throw Error('RETRY_PREVIOUS_FIRST');return prior.id}
  const v={id:crypto.randomUUID(),digest:fingerprint};storage.setItem(key,JSON.stringify(v));
  if(read()?.id!==v.id)throw Error('JOURNAL_UNAVAILABLE');return v.id;
 },clear(id){if(read()?.id!==id)throw Error('JOURNAL_CHANGED');storage.removeItem(key)}};
}
export function validConsignmentReceipt(r){
 return !!r&&uuid.test(r.id??'')&&['requested','accepted','in_transit','received','cancelled'].includes(r.state)&&r.financial_effect===false&&['quantity','shipped','received','damaged','in_transit'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.quantity>0&&r.shipped<=r.quantity&&r.received<=r.shipped&&r.damaged<=r.received&&r.in_transit===r.shipped-r.received;
}
export function recoveredConsignmentReceipt(response,id){
 if(response?.request_id!==id||typeof response.confirmed!=='boolean')throw Error('INVALID_RECEIPT');
 if(!response.confirmed){if(response.receipt!==undefined)throw Error('INVALID_RECEIPT');return null}
 if(!validConsignmentReceipt(response.receipt))throw Error('INVALID_RECEIPT');return response.receipt;
}

/** Hold the same exclusive browser lock for reservation, request and receipt cleanup.
 * No queued action: a second simultaneous click must not execute after the first.
 * Fail closed when the browser cannot provide an origin-wide Web Lock.
 */
export async function withConsignmentLock(journal,task,locks=globalThis.navigator?.locks){
 if(!locks||typeof locks.request!=='function')throw Error('CONSIGNMENT_LOCK_UNAVAILABLE');
 return locks.request(journal.key,{mode:'exclusive',ifAvailable:true},async lock=>{
  if(!lock)throw Error('CONSIGNMENT_OPERATION_IN_PROGRESS');
  return task();
 });
}
