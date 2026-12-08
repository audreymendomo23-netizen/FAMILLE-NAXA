// ZIPPLE-specific persistent outbox. Never store credentials, never acknowledge without receipt.
const DB="zipple-outbox-v1",STORE="events";
function open(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:"eventId"});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export type Event={eventId:string,orgId:string,siteId:string,memberId:string,sequence:number,aggregateType:string,payload:string,state:"queued"|"acknowledged"|"conflict"|"rejected"|"reviewed"};
export async function enqueue(e:Event,authorized:()=>boolean=()=>true){if(!e.aggregateType||!e.eventId||!e.orgId||!e.siteId||!e.memberId||e.state!=="queued"||!Number.isSafeInteger(e.sequence)||e.sequence<0)throw Error("INVALID_EVENT");const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE);let reason="EVENT_CONFLICT";const q=store.getAll();q.onsuccess=()=>{if(!authorized()){reason="DENIED";tx.abort();return}const rows=q.result as Event[];const existing=rows.find(x=>x.eventId===e.eventId);if(existing){if(JSON.stringify({...existing,state:"queued"})!==JSON.stringify(e))tx.abort();return}if(rows.some(x=>x.orgId===e.orgId&&x.memberId===e.memberId&&x.siteId===e.siteId&&(x.state==="conflict"||x.state==="rejected"))){reason="REVIEW_REQUIRED";tx.abort();return}store.add(e)};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(Error(reason))})}finally{db.close()}}
async function scoped(orgId:string,memberId:string,siteId:string){const db=await open();try{return await new Promise<Event[]>((resolve,reject)=>{const q=db.transaction(STORE).objectStore(STORE).getAll();q.onsuccess=()=>resolve((q.result as Event[]).filter(e=>e.orgId===orgId&&e.memberId===memberId&&e.siteId===siteId ).sort((a,b)=>a.sequence-b.sequence||a.eventId.localeCompare(b.eventId)));q.onerror=()=>reject(q.error)})}finally{db.close()}}

export async function pending(orgId:string,memberId:string,siteId:string){return (await scoped(orgId,memberId,siteId)).filter(e=>e.state==="queued")}
export function verifyReceipt(e:Event,r:any):Event["state"]{if(!r||r.app_id!=="ZIPPLE"||r.event_id!==e.eventId||r.organization_id!==e.orgId||r.site_id!==e.siteId||(r.member_id!==undefined&&r.member_id!==e.memberId)||!["acknowledged","conflict","rejected"].includes(r.state))throw Error("INVALID_RECEIPT");return r.state}
export async function applyReceipt(e:Event,r:any,authorized:()=>boolean=()=>true){const state=verifyReceipt(e,r),db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),q=store.get(e.eventId);q.onsuccess=()=>{const old=q.result as Event|undefined;if(!authorized()||!old||old.orgId!==e.orgId||old.memberId!==e.memberId||old.siteId!==e.siteId||old.state!=="queued"||old.aggregateType!==e.aggregateType||old.payload!==e.payload||old.sequence!==e.sequence){tx.abort();return}store.put({...old,state})};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(Error("QUEUE_SCOPE_MISMATCH"))})}finally{db.close()}}

export async function flush(scope:{orgId:string,memberId:string,siteId:string},send:(e:Event)=>Promise<any>,stillAuthorized:()=>boolean){
 if(!stillAuthorized())return 0;
 // A browser-wide lock prevents overlapping sends of the same scope in multiple tabs.
 // The server still owns idempotence: a lost response keeps the original event ID.
 if(typeof navigator==="undefined"||!navigator.locks)throw Error("SAFE_SYNC_LOCK_UNAVAILABLE");
 const key="zipple-outbox:"+JSON.stringify([scope.orgId,scope.memberId,scope.siteId]);
 return navigator.locks.request(key,{ifAvailable:true},async lock=>{
  if(!lock||!stillAuthorized())return 0;
  let count=0;const all=await scoped(scope.orgId,scope.memberId,scope.siteId);
  if(all.some(e=>e.state==="conflict"||e.state==="rejected"))return 0;
  for(const e of all.filter(e=>e.state==="queued")){
   if(!stillAuthorized())break;
   if((await blockedEvents(scope.orgId,scope.memberId,scope.siteId)).length)break;
   if(!stillAuthorized())break;
   if(!e.aggregateType)throw Error("UNSCOPED_LEGACY_EVENT");
   const receipt=await send(e);if(!stillAuthorized())break;
   await applyReceipt(e,receipt,stillAuthorized);count++;if(receipt.state!=="acknowledged")break;
  }
  return count;
 })
}

export async function blockedEvents(orgId:string,memberId:string,siteId:string){return (await scoped(orgId,memberId,siteId)).filter(e=>e.state==="conflict"||e.state==="rejected")}
export async function applyReview(e:Event,r:any){if(!r||r.app_id!=="ZIPPLE"||r.event_id!==e.eventId||r.organization_id!==e.orgId||r.site_id!==e.siteId||r.member_id!==e.memberId||r.state!=="reviewed"||r.original_state!==e.state)throw Error("INVALID_REVIEW_RECEIPT");const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),q=store.get(e.eventId);q.onsuccess=()=>{const old=q.result as Event|undefined;if(!old||old.orgId!==e.orgId||old.memberId!==e.memberId||old.siteId!==e.siteId||old.state!==e.state){tx.abort();return}store.put({...old,state:"reviewed"})};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(Error("QUEUE_SCOPE_MISMATCH"))})}finally{db.close()}}
