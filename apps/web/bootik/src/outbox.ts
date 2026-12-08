import {parseBusinessDraft} from './offline-business.mjs';
// BOOTIK-specific persistent outbox. Never store credentials, never acknowledge without receipt.
const DB="bootik-outbox-v1",STORE="events",CATALOG="catalogs";
function open(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(DB,2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:"eventId"});if(!r.result.objectStoreNames.contains(CATALOG))r.result.createObjectStore(CATALOG,{keyPath:"scope"})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export type Event={eventId:string,orgId:string,siteId:string,memberId:string,sequence:number,aggregateType:string,payload:string,state:"queued"|"acknowledged"|"conflict"|"rejected"|"discarded"};
export async function enqueue(e:Event){if(!e.aggregateType||!e.eventId||!e.orgId||!e.siteId||!e.memberId||e.state!=="queued"||!Number.isSafeInteger(e.sequence)||e.sequence<0)throw Error("INVALID_EVENT");const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),q=store.get(e.eventId);q.onsuccess=()=>{if(q.result){if(JSON.stringify({...q.result,state:"queued"})!==JSON.stringify(e)){tx.abort()}}else store.add(e)};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(Error("EVENT_CONFLICT"))})}finally{db.close()}}
export async function scoped(orgId:string,memberId:string,siteId:string){const db=await open();try{return await new Promise<Event[]>((resolve,reject)=>{const q=db.transaction(STORE).objectStore(STORE).getAll();q.onsuccess=()=>resolve((q.result as Event[]).filter(e=>e.orgId===orgId&&e.memberId===memberId&&e.siteId===siteId ).sort((a,b)=>a.sequence-b.sequence||a.eventId.localeCompare(b.eventId)));q.onerror=()=>reject(q.error)})}finally{db.close()}}

export async function pending(orgId:string,memberId:string,siteId:string){return (await scoped(orgId,memberId,siteId)).filter(e=>e.state==="queued")}
export function verifyReceipt(e:Event,r:any):Event["state"]{const action=e.aggregateType==="business"?"sync-business":e.aggregateType==="sale"?"sync-sale":e.aggregateType==="stock"?"sync-stock":e.aggregateType==="item-sale"?"sync-item-sale":null;const key=e.aggregateType==="business"?"business_id":e.aggregateType==="sale"?"sale_id":e.aggregateType==="stock"?"stock_event_id":"sale_group_id";if(!action||!r||r.app_id!=="BOOTIK"||r.event_id!==e.eventId||r.organization_id!==e.orgId||r.member_id!==e.memberId||r.site_id!==e.siteId||r.action!==action||!["acknowledged","conflict","rejected"].includes(r.state)||(r.state==="acknowledged"&&(typeof r.result?.[key]!=="string"||!r.result[key]||(e.aggregateType==="business"&&r.result[key]!==e.eventId))))throw Error("INVALID_RECEIPT");return r.state}
export async function applyReceipt(e:Event,r:any){const state=verifyReceipt(e,r),db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),q=store.get(e.eventId);q.onsuccess=()=>{const old=q.result as Event|undefined;if(!old||old.orgId!==e.orgId||old.memberId!==e.memberId||old.siteId!==e.siteId||old.state!=="queued"){tx.abort();return}store.put({...old,state})};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(Error("QUEUE_SCOPE_MISMATCH"))})}finally{db.close()}}

type FlushScope={orgId:string,memberId:string,siteId:string};
const activeFlushes=new Map<string,Promise<number>>();
export async function flush(scope:FlushScope,send:(e:Event)=>Promise<any>,stillAuthorized:()=>boolean){
 const k=JSON.stringify([scope.orgId,scope.memberId,scope.siteId]);
 if(!stillAuthorized())return 0;
 const previous=activeFlushes.get(k);
 const run=()=>flushScoped(scope,send,stillAuthorized);
 const locks=typeof navigator!=="undefined"?navigator.locks:undefined;
 // A new trigger must read the queue again after the preceding flush, even if
 // that flush failed or captured a snapshot before the new event was enqueued.
 // Each caller still rechecks its own authorization after waiting.
 const task=(previous?previous.catch(()=>0):Promise.resolve(0)).then(()=>stillAuthorized()?(locks?locks.request("bootik-outbox:"+k,run):run()):0);
 activeFlushes.set(k,task);
 try{return await task}finally{if(activeFlushes.get(k)===task)activeFlushes.delete(k)}
}
async function flushScoped(scope:FlushScope,send:(e:Event)=>Promise<any>,stillAuthorized:()=>boolean){if(!stillAuthorized())return 0;let count=0;const all=await scoped(scope.orgId,scope.memberId,scope.siteId);if(all.some(e=>e.state==="conflict"||e.state==="rejected"))return 0;for(const e of all.filter(e=>e.state==="queued")){if(!stillAuthorized())break;if(!e.aggregateType)throw Error("UNSCOPED_LEGACY_EVENT");const receipt=await send(e);if(!stillAuthorized())break;await applyReceipt(e,receipt);count++;if(receipt.state!=="acknowledged")break}return count}

export async function discardConflict(e:Event){const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),q=store.get(e.eventId);q.onsuccess=()=>{const old=q.result as Event|undefined;if(!old||old.orgId!==e.orgId||old.memberId!==e.memberId||old.siteId!==e.siteId||!["conflict","rejected"].includes(old.state)){tx.abort();return}store.put({...old,state:"discarded"})};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(Error("DISCARD_DENIED"))})}finally{db.close()}}
function key(org:string,member:string,site:string){if(!org||!member||!site)throw Error("INVALID_SCOPE");return JSON.stringify([org,member,site])}
export async function saveCatalog(org:string,member:string,site:string,items:any[]){const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(CATALOG,"readwrite");tx.objectStore(CATALOG).put({scope:key(org,member,site),items,updatedAt:Date.now()});tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(Error("CACHE_ABORTED"))})}finally{db.close()}}
export async function loadCatalog(org:string,member:string,site:string){const db=await open();try{return await new Promise<any>((resolve,reject)=>{const q=db.transaction(CATALOG).objectStore(CATALOG).get(key(org,member,site));q.onsuccess=()=>resolve(q.result||{items:[],updatedAt:0});q.onerror=()=>reject(q.error)})}finally{db.close()}}

export async function purgeCatalogVersions(org:string,member:string,keep:string){const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(CATALOG,"readwrite"),q=tx.objectStore(CATALOG).openCursor();q.onsuccess=()=>{const cur=q.result;if(!cur)return;try{const [o,m]=JSON.parse(String(cur.key));if(o===org&&m!==keep&&(m===member||String(m).startsWith(member+'@')))cur.delete()}catch{}cur.continue()};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(Error('CACHE_PURGE_ABORTED'))})}finally{db.close()}}

// Deduplicate a repeated offline submission with the same scope, action and payload, even if the form regenerated its request ID.
export async function enqueueBusiness(e:Event){
 if(e.aggregateType!=="business"||e.state!=="queued")throw Error("INVALID_BUSINESS_DRAFT");
 const normalize=businessFingerprint;
 const fp=normalize(e),db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),q=store.getAll();q.onsuccess=()=>{const duplicate=(q.result as Event[]).some(x=>x.aggregateType==="business"&&x.orgId===e.orgId&&x.memberId===e.memberId&&x.siteId===e.siteId&&x.state==="queued"&&normalize(x)===fp);if(!duplicate)store.add(e)};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(Error("BUSINESS_QUEUE_CONFLICT"))})}finally{db.close()}
}

function businessFingerprint(e:Event){const d=parseBusinessDraft(e);const p={...d.payload};delete p[d.idKey];return JSON.stringify([d.action,d.scopeStamp,p]);}
export async function pendingBusiness(e:Event){const fp=businessFingerprint(e);return (await scoped(e.orgId,e.memberId,e.siteId)).some(x=>x.aggregateType==="business"&&x.state==="queued"&&businessFingerprint(x)===fp)}
