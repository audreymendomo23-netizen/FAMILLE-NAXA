import {splitStockCsv} from '../../../server/bootik/stock-import.mjs';
// A stable batch identity binds every segment to the exact file and authenticated scope.
// Never store raw CSV, customer data or credentials in the resume journal.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
const batch=h=>h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32);
export async function prepareStockSegments(csv,scope){
 if(![scope.organization_id,scope.member_id,scope.site_id,scope.activity_id].every(v=>uuid.test(v??''))||typeof scope.scope_stamp!=='string'||!scope.scope_stamp)throw Error('INVALID_IMPORT_SCOPE');
 const plan=splitStockCsv(csv,scope);
 const fingerprint=await hash(JSON.stringify(['BOOTIK-stock-v1',scope.organization_id,scope.member_id,scope.site_id,scope.activity_id,csv]));
 const segments=await Promise.all(plan.segments.map(async s=>({...s,batch_id:batch(await hash(JSON.stringify([fingerprint,s.first_record,s.last_record,s.csv])))})));
 return {...plan,fingerprint,lock_key:'bootik-import-lock-v1:'+fingerprint,journal_key:'bootik-import-v1:'+await hash(JSON.stringify([fingerprint,scope.scope_stamp])),segments};
}
export async function previewStockSegments(plan,call){
 const rows=[],sku=new Set(),barcode=new Set();
 for(const s of plan.segments){
  const r=await call('stock-import-preview',{csv:s.csv});
  if(!Array.isArray(r?.rows)||r.rows.length!==s.last_record-s.first_record+1)throw Error('INVALID_PREVIEW');
  for(const [i,x] of r.rows.entries()){
   if(x?.row!==i+2||!['create','reject'].includes(x.status))throw Error('INVALID_PREVIEW');
   const row=s.first_record+i+1;
   if(x.status==='create'){
    if(typeof x.data?.sku!=='string'||!x.data.sku)throw Error('INVALID_PREVIEW');
    const k=x.data.sku,b=x.data.barcode;
    if(sku.has(k)||(b&&barcode.has(b)))rows.push({row,status:'reject',reason:'DOUBLON_FICHIER'});
    else rows.push({...x,row});
    sku.add(k);if(b)barcode.add(b);
   }else rows.push({...x,row});
  }
 }
 return rows;
}
export async function applyStockSegments(plan,call,onProgress=()=>{}){
 let count=0;const ids=new Set(),balances=new Set();
 for(const s of plan.segments){
  const r=await call('stock-import-apply',{csv:s.csv,batch_id:s.batch_id});
  if(r?.batch_id!==s.batch_id||!Array.isArray(r.report)||r.report.length!==s.last_record-s.first_record+1)throw Error('INVALID_RECEIPT');
  for(const [i,x] of r.report.entries()){
   if(x?.row!==i+2||!uuid.test(x.item_id??'')||!uuid.test(x.balance_id??'')||ids.has(x.item_id)||balances.has(x.balance_id))throw Error('INVALID_RECEIPT');
   ids.add(x.item_id);balances.add(x.balance_id);
  }
  count+=r.report.length;onProgress(count);
 }
 return count;
}

/** Never start an import if the durable resume marker cannot be read or written.
 * The lock is file + actor/site/activity scoped, independent of session renewal.
 * Server idempotency remains the authority across devices.
 */
export function readStockImportJournal(plan,storage=globalThis.localStorage){
 if(!storage||typeof storage.getItem!=='function')throw Error('IMPORT_JOURNAL_UNAVAILABLE');
 const value=storage.getItem(plan.journal_key);
 if(value!==null&&value!=='started')throw Error('INVALID_IMPORT_JOURNAL');
 return value==='started';
}
export async function withStockImportLock(plan,task,locks=globalThis.navigator?.locks){
 if(!locks||typeof locks.request!=='function')throw Error('IMPORT_LOCK_UNAVAILABLE');
 return locks.request(plan.lock_key,{mode:'exclusive',ifAvailable:true},async lock=>{
  if(!lock)throw Error('IMPORT_IN_PROGRESS');
  return task();
 });
}
export async function commitStockImport(plan,call,onProgress=()=>{},storage=globalThis.localStorage,locks=globalThis.navigator?.locks){
 return withStockImportLock(plan,async()=>{
  readStockImportJournal(plan,storage);
  storage.setItem(plan.journal_key,'started');
  if(!readStockImportJournal(plan,storage))throw Error('IMPORT_JOURNAL_UNAVAILABLE');
  return applyStockSegments(plan,call,onProgress);
 },locks);
}
