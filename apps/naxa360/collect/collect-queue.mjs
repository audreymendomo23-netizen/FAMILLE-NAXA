// Smart Collect local queue; adapted from offline-web queue states, isolated by session.
// WebCrypto key is supplied by the trusted session unlock flow, never persisted here.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const canonical=v=>JSON.stringify(v,(_,x)=>obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const states=['queued','sending','acknowledged','conflict','rejected'];
const same=(a,b)=>canonical(a)===canonical(b);
export async function createSessionKey(crypto=globalThis.crypto){return crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
export function createCollectQueue({store,scope,key,crypto=globalThis.crypto,clock=()=>Date.now(),leaseMs,retryMs}){
 if(!obj(scope)||Object.keys(scope).length!==4||!['tenantId','actorId','deviceId','sessionId'].every(k=>id(scope[k]))||!key||key.extractable!==false||key.algorithm?.name!=='AES-GCM'||key.algorithm.length!==256||!key.usages.includes('encrypt')||!key.usages.includes('decrypt')||!Number.isSafeInteger(leaseMs)||leaseMs<=0||!Number.isSafeInteger(retryMs)||retryMs<=0)throw Error('INVALID_QUEUE_CONTEXT');
 const identity=Object.freeze({...scope}),prefix=JSON.stringify(['naxa360',identity.tenantId,identity.actorId,identity.deviceId,identity.sessionId]),pk=eventId=>prefix+':'+eventId;
 let locked=false;
 const live=()=>{if(locked)throw Error('QUEUE_LOCKED');};
 const now=()=>{const v=clock();if(!Number.isSafeInteger(v)||v<0)throw Error('INVALID_CLOCK');return v;};
 const aad=(k,rev)=>enc.encode(JSON.stringify([k,rev]));
 async function seal(k,rev,value){
  live();const iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(k,rev)},key,enc.encode(canonical(value)));
  live();return {key:k,rev,iv,ciphertext};
 }
 async function open(row){
  live();if(!row||typeof row.key!=='string'||!row.key.startsWith(prefix+':')||!Number.isSafeInteger(row.rev)||row.rev<1)throw Error('QUEUE_SCOPE_MISMATCH');
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:aad(row.key,row.rev)},key,row.ciphertext);
  live();const value=JSON.parse(dec.decode(bytes));
  if(!states.includes(value.state)||row.key!==pk(value.event?.eventId)||!['tenantId','actorId','deviceId'].every(k=>value.event[k]===identity[k]))throw Error('QUEUE_SCOPE_MISMATCH');
  return value;
 }
 async function write(row,value){const next=await seal(row.key,row.rev+1,value);live();return store.cas(row.key,row.rev,next);}
 async function enqueue(event){
  live();if(!obj(event)||event.appId!=='naxa360'||event.schemaVersion!==1||!id(event.eventId)||!['tenantId','actorId','deviceId'].every(k=>event[k]===identity[k])||!Number.isSafeInteger(event.deviceSequence)||event.deviceSequence<1||enc.encode(canonical(event)).byteLength>65536)throw Error('INVALID_QUEUE_EVENT');
  const k=pk(event.eventId), value={event:JSON.parse(canonical(event)),state:'queued',attempts:0,nextAt:now(),leaseUntil:null,reason:null};
  const row=await seal(k,1,value);
  live();if(await store.cas(k,null,row))return {status:'QUEUED'};
  const existing=await open(await store.get(k));
  if(!same(existing.event,event))return {status:'CONFLICT',reason:'EVENT_ID_REUSED'};
  return {status:'EXISTS',state:existing.state};
 }
 async function list(){
  live();const rows=await store.list(prefix+':');const values=[];
  for(const row of rows)values.push(await open(row));live();return values.sort((a,b)=>a.event.deviceSequence-b.event.deviceSequence||a.event.eventId.localeCompare(b.event.eventId));
 }
 async function syncOne(send){
  live();if(typeof send!=='function')throw Error('INVALID_TRANSPORT');
  const at=now(),rows=await store.list(prefix+':');
  const candidates=[];
  for(const row of rows){const v=await open(row);if((v.state==='queued'&&v.nextAt<=at)||(v.state==='sending'&&v.leaseUntil<=at))candidates.push({row,v});}
  candidates.sort((a,b)=>a.v.event.deviceSequence-b.v.event.deviceSequence);
  for(const {row,v} of candidates){
   const claimed={...v,state:'sending',attempts:v.attempts+1,leaseUntil:at+leaseMs,reason:null};
   if(!await write(row,claimed))continue;
   live();let reply;
   try{reply=await send(structuredClone(v.event));}catch{reply=null;}
   live();const current=await store.get(row.key);
   if(!current||current.rev!==row.rev+1)return {status:'SUPERSEDED'};
   // Only the exact event acknowledgement can close a local occurrence.
   const matched=reply?.status==='ACKNOWLEDGED'&&reply.eventId===v.event.eventId;
   const terminal=reply?.eventId===v.event.eventId&&(reply.status==='CONFLICT'||reply.status==='REJECTED');
   const final={...claimed,state:matched?'acknowledged':terminal?reply.status.toLowerCase():'queued',leaseUntil:null,nextAt:now()+retryMs,reason:matched?null:terminal?String(reply.reason??reply.status).slice(0,128):'TRANSPORT_UNCONFIRMED'};
   if(!await write(current,final))return {status:'SUPERSEDED'};
   return {status:final.state,eventId:v.event.eventId};
  }
  return {status:'IDLE'};
 }
 return Object.freeze({enqueue,list,syncOne,lock(){locked=true;}});
}
// IndexedDB CAS is atomic across tabs; ciphertext only. No legacy shared database migration.
export async function openCollectStore(indexedDB=globalThis.indexedDB){
 if(!indexedDB)throw Error('INDEXEDDB_UNAVAILABLE');
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('naxa360-collect-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('encrypted',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('INDEXEDDB_BLOCKED'));});
 db.onversionchange=()=>db.close();
 const read=(method,arg)=>new Promise((resolve,reject)=>{const tx=db.transaction('encrypted','readonly'),r=tx.objectStore('encrypted')[method](arg);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);tx.onabort=()=>reject(tx.error??Error('IDB_ABORT'));});
 return {get:k=>read('get',k),async list(prefix){const rows=await read('getAll',IDBKeyRange.bound(prefix,prefix+'\uffff'));return rows;},
 cas(k,expected,next){return new Promise((resolve,reject)=>{const tx=db.transaction('encrypted','readwrite'),s=tx.objectStore('encrypted'),r=s.get(k);let applied=false;r.onsuccess=()=>{if((r.result?.rev??null)===expected){s.put(next);applied=true;}};tx.oncomplete=()=>resolve(applied);tx.onabort=()=>reject(tx.error??Error('IDB_ABORT'));tx.onerror=()=>reject(tx.error);});},close(){db.close();}};
}
