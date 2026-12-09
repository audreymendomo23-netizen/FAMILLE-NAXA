// BOOTIK stable replay + GRILLAD encrypted journal pattern; treasury RPC only.
// Caller supplies verified scope, lease checker and nonextractable AES-GCM key.
// No credentials stored. A draft never changes the balance or becomes a verified payment.
import {treasuryCommand,validateTreasuryReceipt,treasuryOperation} from './treasury-contract.mjs';
const stamp=x=>typeof x==='string'&&/^[0-9a-f]{32}$/.test(x);
const scopeKey=s=>{treasuryCommand(s,{eventId:s.userId,kind:'open',network:null,amount:0,version:0});if(!stamp(s.scopeStamp))throw Error('INVALID_SCOPE_STAMP');return [s.orgId,s.appId,s.siteId,s.userId,s.scopeStamp].join(':')};
const enc=new TextEncoder(),dec=new TextDecoder();
const aad=(key,id)=>enc.encode('KIOSKO:treasury:v1:'+key+':'+id);
function validKey(k){if(k?.type!=='secret'||k.extractable!==false||k.algorithm?.name!=='AES-GCM'||k.algorithm.length!==256||!k.usages.includes('encrypt')||!k.usages.includes('decrypt'))throw Error('INVALID_LOCAL_KEY')}
export async function sealDraft(scope,command,key,cryptoApi=globalThis.crypto){
 validKey(key);const sk=scopeKey(scope),p=treasuryCommand(scope,command),id=p.p_event,iv=cryptoApi.getRandomValues(new Uint8Array(12));
 const cipher=await cryptoApi.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(sk,id)},key,enc.encode(JSON.stringify({eventId:p.p_event,kind:command.kind,network:command.network,amount:p.p_amount,version:p.p_version,...(p.p_reason?{varianceReason:p.p_reason}:{})})));
 return {key:sk+':'+id,scopeKey:sk,eventId:id,iv,cipher,createdAt:Date.now()};
}
export async function openDraft(scope,row,key,cryptoApi=globalThis.crypto){
 validKey(key);const sk=scopeKey(scope);if(row?.scopeKey!==sk||row.key!==sk+':'+row.eventId)throw Error('SCOPE_MISMATCH');
 const bytes=await cryptoApi.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:aad(sk,row.eventId)},key,row.cipher);
 const c=JSON.parse(dec.decode(bytes));if(treasuryCommand(scope,c).p_event!==row.eventId)throw Error('DRAFT_MISMATCH');return c;
}
function openDb(){return new Promise((ok,no)=>{const r=indexedDB.open('kiosko-treasury-v1',1);r.onupgradeneeded=()=>{const s=r.result.createObjectStore('pending',{keyPath:'key'});s.createIndex('scope','scopeKey')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('OUTBOX_BLOCKED'))})}
export function indexedTreasuryStore(){
 return {
 async add(row){const db=await openDb();try{await new Promise((ok,no)=>{const t=db.transaction('pending','readwrite');t.objectStore('pending').add(row);t.oncomplete=()=>ok();t.onabort=()=>no(t.error||Error('OUTBOX_CONFLICT'));t.onerror=()=>no(t.error)})}finally{db.close()}},
 async list(sk){const db=await openDb();try{return await new Promise((ok,no)=>{const t=db.transaction('pending','readonly'),r=t.objectStore('pending').index('scope').getAll(sk);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}finally{db.close()}},
 async remove(row){const db=await openDb();try{await new Promise((ok,no)=>{const t=db.transaction('pending','readwrite');t.objectStore('pending').delete(row.key);t.oncomplete=()=>ok();t.onabort=()=>no(t.error);t.onerror=()=>no(t.error)})}finally{db.close()}}
 }
}
export async function queueTreasury(scope,command,key,store,lease,cryptoApi){
 if(typeof lease!=='function'||!await lease(scope,'offline'))throw Error('LEASE_DENIED');
 const row=await sealDraft(scope,command,key,cryptoApi);await store.add(row);return {eventId:row.eventId,status:'queued_unverified'};
}
export async function replayTreasury(scope,key,store,lease,invoke,cryptoApi){
 if(typeof lease!=='function'||!await lease(scope,'online'))throw Error('LEASE_DENIED');
 const rows=await store.list(scopeKey(scope));const pending=[];for(const row of rows)pending.push({row,command:await openDraft(scope,row,key,cryptoApi)});
 pending.sort((a,b)=>a.command.version-b.command.version||a.row.eventId.localeCompare(b.row.eventId));
 const receipts=[];
 for(const {row,command} of pending){if(!await lease(scope,'online'))throw Error('LEASE_DENIED');const p=treasuryCommand(scope,command),r=validateTreasuryReceipt(scope,p,await invoke(treasuryOperation(p),p));await store.remove(row);receipts.push(r)}
 return receipts;
}
