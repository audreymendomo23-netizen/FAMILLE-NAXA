// Browser draft storage: only offer references, conditions and terms, never session credentials,
// photos, conversations, payment evidence, or authoritative transaction state.
const binding=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const ref=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const modes=['barter','compensation','sale','donation'],conditions=['new','very_good','good','acceptable','damaged'];
export function normalizeDraft(d){
 if(!d||!ref(d.yearId)||!modes.includes(d.mode)||typeof d.price!=='string'||!/^\d{0,16}$/.test(d.price)||typeof d.network!=='boolean'||!Array.isArray(d.items)||d.items.length>40||!Array.isArray(d.wanted)||d.wanted.length>40||new Set(d.wanted).size!==d.wanted.length||!d.wanted.every(ref))return null;
 const seen=new Set(),items=[];for(const i of d.items){if(!i||!ref(i.catalogueId)||seen.has(i.catalogueId)||!conditions.includes(i.condition)||typeof i.annotated!=='boolean'||typeof i.missingPages!=='boolean'||i.missingPages&&i.condition!=='damaged')return null;seen.add(i.catalogueId);items.push({catalogueId:i.catalogueId,condition:i.condition,annotated:i.annotated,missingPages:i.missingPages})}
 return {yearId:d.yearId,mode:d.mode,price:d.price,network:d.network,items,wanted:[...d.wanted],...(d.mode==='barter'&&d.allowPartial===true?{allowPartial:true}:{})};
}
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open('campus-book-drafts-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('drafts');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('BLOCKED'))})}
async function access(mode,fn){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('drafts',mode),r=fn(tx.objectStore('drafts'));tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error??Error('ABORT'));tx.onerror=()=>reject(tx.error)})}finally{db.close()}}
export async function saveBookDraft(scope,input){
 if(!binding(scope))throw Error('SCOPE');const d=normalizeDraft(input);if(!d)throw Error('DRAFT');
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']),iv=crypto.getRandomValues(new Uint8Array(12)),aad=new TextEncoder().encode(scope);
 const created=Date.now(),envelope=new TextEncoder().encode(JSON.stringify({created,expires:created+7*86400000,draft:d}));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,envelope);
 await access('readwrite',s=>s.put({key,iv,data,expires:created+7*86400000},scope));
}
export async function loadBookDraft(scope){
 if(!binding(scope))return null;const row=await access('readonly',s=>s.get(scope));if(!row)return null;
 if(!Number.isSafeInteger(row.expires)||row.expires<=Date.now()){await deleteBookDraft(scope);return null}
 try{const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:new TextEncoder().encode(scope)},row.key,row.data);const v=JSON.parse(new TextDecoder().decode(raw));if(!Number.isSafeInteger(v.created)||v.created>Date.now()||v.expires!==row.expires||v.expires-v.created!==7*86400000){await deleteBookDraft(scope);return null}return normalizeDraft(v.draft)}catch{return null}
}
export async function deleteBookDraft(scope){if(!binding(scope))return;await access('readwrite',s=>s.delete(scope))}
