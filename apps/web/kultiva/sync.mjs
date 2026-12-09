// Adapted from ZIPPLE scoped outbox and DUO receipt policy.
// This port is deliberately not wired to a server; the UI can never acknowledge a local-only event.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const same=(a,b)=>['appId','organizationId','memberId','siteId','deviceId'].every(k=>a?.[k]===b?.[k]);
const valid=s=>s?.appId==='kultiva'&&['organizationId','memberId','siteId','deviceId'].every(k=>uuid(s[k]));
const terminal=new Set(['acknowledged','conflict','rejected']);
export function buildEnvelope(scope,eventId,sequence,command){
 if(!valid(scope)||!uuid(eventId)||!Number.isSafeInteger(sequence)||sequence<1||!command||command.id!==eventId||!uuid(command.farmId)||!uuid(command.entityId)||!Number.isSafeInteger(command.expectedVersion)||command.expectedVersion<0)throw Error('INVALID_ENVELOPE');
 return {schemaVersion:1,...scope,eventId,sequence,aggregateId:command.entityId,farmId:command.farmId,expectedVersion:command.expectedVersion,command:JSON.parse(JSON.stringify(command)),state:'queued'};
}
export function acceptReceipt(entry,receipt,session,transportVerified){
 // transportVerified must be provided only by an authenticated adapter, never by UI.
 if(transportVerified!==true||!valid(session)||!same(entry,session)||entry.state!=='queued'||!same(entry,receipt)||receipt.eventId!==entry.eventId||receipt.aggregateId!==entry.aggregateId||receipt.farmId!==entry.farmId||!terminal.has(receipt.state))throw Error('INVALID_RECEIPT');
 return {...entry,state:receipt.state};
}
export function pendingForScope(entries,scope){
 if(!valid(scope))throw Error('INVALID_SCOPE');
 const scoped=entries.filter(x=>same(x,scope)).sort((a,b)=>a.sequence-b.sequence);
 return scoped.some(x=>x.state==='conflict'||x.state==='rejected')?[]:scoped.filter(x=>x.state==='queued');
}
