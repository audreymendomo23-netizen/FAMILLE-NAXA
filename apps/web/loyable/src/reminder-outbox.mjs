// Scoped adaptation of ZIPPLE outbox; no token, SMS, dossier or financial confirmation stored.
const DB="loyable-reminder-outbox-v1",STORE="events";
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:"key"});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function same(a,b){return a.organization_id===b.organization_id&&a.member_id===b.member_id&&a.device_id===b.device_id}
function valid(s){return ["organization_id","member_id","device_id"].every(k=>typeof s[k]==="string"&&s[k].length>0)}
async function tx(mode,fn){const db=await open();try{return await new Promise((resolve,reject)=>{const t=db.transaction(STORE,mode);let value;fn(t.objectStore(STORE),v=>value=v);t.oncomplete=()=>resolve(value);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error??Error("outbox_abort"))})}finally{db.close()}}
export async function queueRead(scope,deadline){
 if(!valid(scope)||!Number.isFinite(Date.parse(deadline)))throw Error("invalid_scope");
 const canonical=new Date(deadline).toISOString(),key=JSON.stringify([scope.organization_id,scope.member_id,scope.device_id,canonical]);
 await tx("readwrite",(store)=>{const q=store.get(key);q.onsuccess=()=>{if(!q.result)store.add({...scope,key,event_id:crypto.randomUUID(),deadline:canonical,created_at:Date.now()})}})
}
export async function pendingReads(scope){if(!valid(scope))return [];return await tx("readonly",(store,done)=>{const q=store.getAll();q.onsuccess=()=>done(q.result.filter(e=>same(e,scope)).sort((a,b)=>a.created_at-b.created_at||a.event_id.localeCompare(b.event_id)))})}
export function verifyReceipt(e,r){if(!r||r.app_id!=="LOYABLE"||r.event_id!==e.event_id||!same(e,r)||!["acknowledged","rejected","conflict"].includes(r.state))throw Error("invalid_receipt");return r.state}
export async function flushReads(scope,authorized,send){
 let acknowledged=0,rejected=0;
 for(const e of await pendingReads(scope)){
  if(!authorized())break;
  let r;try{r=await send("sync_reminder_read",{event_id:e.event_id,deadline:e.deadline})}catch{break}
  if(!authorized())break;
  const state=verifyReceipt(e,r);if(state==="conflict")throw Error("receipt_conflict");
  await tx("readwrite",store=>{const q=store.get(e.key);q.onsuccess=()=>{if(q.result?.event_id===e.event_id&&same(q.result,scope))store.delete(e.key)}});
  if(state==="acknowledged")acknowledged++;else rejected++;
 }
 return {acknowledged,rejected};
}
