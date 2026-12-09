// Candidate administrator reconciliation. Never overwrites the local business journal.
import {canonicalApply} from './canonical-core.mjs';
import {verifyCanonicalSnapshot,readCanonical,pushCanonical,recoverCanonicalReceipt} from './canonical-transport.mjs';
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const eq=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const validScope=s=>uuid(s?.siteId)&&uuid(s?.organizationId);
const revision=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000;
export function planCanonicalReconciliation(remote,scope,preflight){
 if(!validScope(scope)||!verifyCanonicalSnapshot(remote,scope)||preflight?.ready!==true||!Array.isArray(preflight.commands)||!Array.isArray(preflight.unsupported)||preflight.unsupported.length||preflight.commands.length>1000)return null;
 let projected=remote.snapshot;const pending=[],observed=[],seen=new Set();
 for(const c of preflight.commands){
  if(!c||!uuid(c.id)||seen.has(c.id)||c.farmId!==scope.siteId)return null;seen.add(c.id);
  const pos=remote.snapshot.outbox.findIndex(x=>x.id===c.id);
  if(pos>=0){if(!eq(remote.snapshot.outbox[pos].command,c))return {ready:false,conflict:{eventId:c.id,reason:'EVENT_ID_COLLISION'},pending:[],observed:[]};observed.push({command:c,revision:pos+1});continue}
  const r=canonicalApply(projected,scope.siteId,c);
  if(!r.ok||r.duplicate)return {ready:false,conflict:{eventId:c.id,reason:r.reason??'INVALID_REPLAY'},pending:[],observed:[]};
  projected=r.state;pending.push(c);
 }
 return {ready:true,baseRevision:remote.revision,pending,observed,localMerge:false};
}
export function emptyCheckpoint(scope,actorId){
 if(!validScope(scope)||!uuid(actorId))throw Error('INVALID_SCOPE');
 return {schema:1,siteId:scope.siteId,organizationId:scope.organizationId,actorId,generation:0,receipts:[]};
}
export function appendCanonicalReceipt(checkpoint,command,r){
 if(!validScope(checkpoint)||checkpoint.schema!==1||!uuid(checkpoint.actorId)||!Number.isSafeInteger(checkpoint.generation)||checkpoint.generation<0||!Array.isArray(checkpoint.receipts)||checkpoint.receipts.length>1000||!uuid(command?.id)||command.farmId!==checkpoint.siteId||r?.eventId!==command.id||r.siteId!==checkpoint.siteId||r.organizationId!==checkpoint.organizationId||!revision(r.revision)||r.revision===0||r.state!=='acknowledged'||r.paymentVerified!==false||r.externalDeliveryVerified!==false)return null;
 const old=checkpoint.receipts.find(x=>x.receipt.eventId===r.eventId);
 if(old)return eq(old,{command,receipt:r})?checkpoint:null;
 if(checkpoint.receipts.length===1000||checkpoint.receipts.some(x=>x.receipt.revision===r.revision))return null;
 return {...checkpoint,generation:checkpoint.generation+1,receipts:[...checkpoint.receipts,{command:JSON.parse(JSON.stringify(command)),receipt:{...r}}]};
}
// Explicit confirmation. If revision changed, caller must review and authorize rebase separately.
// Persist each own receipt with CAS before sending the next command. No retry on conflict.
export async function executeCanonicalSync({base,token,scope,actorId,preflight,knownRevision,confirm=false,allowRebase=false,store,fetcher=globalThis.fetch}){
 if(confirm!==true||!revision(knownRevision)||!uuid(actorId)||!store)throw Error('CONFIRMATION_REQUIRED');
 const remote=await readCanonical(base,token,scope,fetcher);
 const plan=planCanonicalReconciliation(remote,scope,preflight);
 if(!plan?.ready)return {state:'blocked',conflict:plan?.conflict??null,localMerge:false};
 if(remote.revision!==knownRevision&&!allowRebase)return {state:'review_required',revision:remote.revision,localMerge:false};
 let checkpoint=await store.load()??emptyCheckpoint(scope,actorId);
 if(checkpoint.siteId!==scope.siteId||checkpoint.organizationId!==scope.organizationId||checkpoint.actorId!==actorId)throw Error('CHECKPOINT_SCOPE');
 const save=async(command,r)=>{
  const next=appendCanonicalReceipt(checkpoint,command,r);if(!next)throw Error('RECEIPT_COLLISION');
  if(next!==checkpoint){if(!await store.save(checkpoint.generation,next))throw Error('CHECKPOINT_CONFLICT');checkpoint=next;}
 };
 for(const x of plan.observed){const r=await recoverCanonicalReceipt(base,token,scope,x.command.id,fetcher);if(r.revision!==x.revision)throw Error('RECEIPT_REVISION');await save(x.command,r);}
 let current=remote.revision;
 for(const command of plan.pending){
  const r=await pushCanonical(base,token,scope,current,command,fetcher);
  if(r.revision!==current+1)throw Error('RECEIPT_REVISION');await save(command,r);current=r.revision;
 }
 return {state:'confirmed',revision:current,confirmed:plan.observed.length+plan.pending.length,checkpoint,localMerge:false};
}
// Dedicated IndexedDB, scoped by site, organization and local session actor label.
// Cached confirmations are historical, not current access rights. No credentials stored.
export function openCanonicalCheckpointStore(scope,actorId){
 const seed=emptyCheckpoint(scope,actorId),key=[seed.organizationId,seed.siteId,actorId].join(':');
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('agricolte-canonical-confirmations-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('receipts');
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result;
   resolve({
    load:()=>new Promise((ok,fail)=>{const r=db.transaction('receipts').objectStore('receipts').get(key);r.onsuccess=()=>ok(r.result??null);r.onerror=()=>fail(r.error)}),
    save:(expected,next)=>new Promise((ok,fail)=>{
     if(!Number.isSafeInteger(expected)||next?.generation!==expected+1||next.siteId!==seed.siteId||next.organizationId!==seed.organizationId||next.actorId!==actorId){ok(false);return}
     const tx=db.transaction('receipts','readwrite'),os=tx.objectStore('receipts');let conflict=false;
     const r=os.get(key);r.onsuccess=()=>{if((r.result?.generation??0)!==expected){conflict=true;tx.abort();return}os.put(next,key)};
     tx.oncomplete=()=>ok(true);tx.onabort=()=>conflict?ok(false):fail(tx.error);tx.onerror=()=>fail(tx.error);
    }),
    close:()=>db.close()
   });
  };
 });
}
