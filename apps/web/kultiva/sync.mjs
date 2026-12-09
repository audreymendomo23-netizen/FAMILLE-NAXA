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

// Candidate preflight: preserve local journal order; refuse cross-scope and duplicate sequences.
// No transport, no authentication, no acknowledgement or conversion of local_only state.
export function validateQueue(entries,scope){
 if(!valid(scope)||!Array.isArray(entries))return {ok:false,reason:'INVALID_SCOPE'};
 const ids=new Set(),seqs=new Set();
 for(const e of entries){if(!same(e,scope)||!uuid(e.eventId)||!Number.isSafeInteger(e.sequence)||e.sequence<1||ids.has(e.eventId)||seqs.has(e.sequence)||!['queued','acknowledged','conflict','rejected'].includes(e.state))return {ok:false,reason:'INVALID_QUEUE'};ids.add(e.eventId);seqs.add(e.sequence)}
 return {ok:true,pending:pendingForScope(entries,scope).map(x=>x.eventId),transportConnected:false};
}

// Validate the local journal without converting it into authenticated server events.
export function localJournalAudit(entries){
 if(!Array.isArray(entries))return {ok:false,reason:'INVALID_JOURNAL'};
 const seen=new Set();for(const e of entries){if(!e||typeof e.id!=='string'||!e.id||seen.has(e.id)||e.command?.id!==e.id||e.state!=='local_only')return {ok:false,reason:'INVALID_JOURNAL'};seen.add(e.id)}
 return {ok:true,pendingLocal:entries.length,transportConnected:false,acknowledged:0};
}

export function prepareScopedBatch(entries,scope,max=50){
 if(!Number.isSafeInteger(max)||max<1||max>100)return {ok:false,reason:'INVALID_LIMIT'};
 const q=validateQueue(entries,scope);if(!q.ok)return q;
 const selected=new Set(q.pending.slice(0,max)),events=entries.filter(e=>selected.has(e.eventId)).sort((a,b)=>a.sequence-b.sequence);
 if(events.some(e=>e.schemaVersion!==1||!uuid(e.farmId)||!uuid(e.aggregateId)||!Number.isSafeInteger(e.expectedVersion)||e.expectedVersion<0||e.command?.id!==e.eventId||e.command.farmId!==e.farmId||e.command.entityId!==e.aggregateId||e.command.expectedVersion!==e.expectedVersion))return {ok:false,reason:'INVALID_ENVELOPE'};
 return {ok:true,events:JSON.parse(JSON.stringify(events)),transportConnected:false,acknowledged:0};
}

// Candidate atomic application of a complete verified receipt batch, never on local_only entries.
export function applyReceiptBatch(entries,receipts,session,transportVerified){
 const q=validateQueue(entries,session);if(!q.ok||transportVerified!==true||!Array.isArray(receipts)||receipts.length<1||receipts.length>100)return {ok:false,reason:'INVALID_BATCH'};
 const pending=q.pending.slice(0,receipts.length);if(pending.length!==receipts.length||receipts.some((r,i)=>r?.eventId!==pending[i]||(r.state!=='acknowledged'&&i!==receipts.length-1)))return {ok:false,reason:'INVALID_ORDER'};
 const next=new Map();try{for(const r of receipts){const e=entries.find(e=>e.eventId===r.eventId);next.set(e.eventId,acceptReceipt(e,r,session,true));}}catch{return {ok:false,reason:'INVALID_RECEIPT'}}
 return {ok:true,entries:entries.map(e=>next.get(e.eventId)??e),transportConnected:false};
}
