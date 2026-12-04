// Private local tenant draft. Never an order, payment or transmitted report.
const DB="loyable-private-draft-v1",STORE="records";
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function tx(mode,fn){const db=await open();try{return await new Promise((resolve,reject)=>{let value;const t=db.transaction(STORE,mode);fn(t.objectStore(STORE),v=>value=v);t.oncomplete=()=>resolve(value);t.onabort=()=>reject(t.error??Error("draft storage"));t.onerror=()=>reject(t.error)})}finally{db.close()}}
function scope(s){if(s.role!=="tenant"||s.require_password_change!==false||s.discoveryCompleted!==true||s.tourCompleted!==true||!Number.isFinite(s.expires_at)||s.expires_at<=Date.now()||![s.organization_id,s.member_id,s.device_id].every(x=>typeof x==="string"&&x.length>0))throw Error("draft scope");return JSON.stringify([s.organization_id,s.member_id,s.device_id])}
async function key(id){const candidate=await crypto.subtle.generateKey({name:"AES-GCM",length:256},false,["encrypt","decrypt"]);return tx("readwrite",(st,done)=>{const q=st.get("key:"+id);q.onsuccess=()=>{if(q.result)done(q.result);else{st.add(candidate,"key:"+id);done(candidate)}}})}
export const maxBytes=2*1024*1024;
export function validateAttachment(file){return file&&["application/pdf","image/jpeg","image/png"].includes(file.type)&&file.size>0&&file.size<=maxBytes}
export async function saveDraft(s,text,file){
 const id=scope(s);if(typeof text!=="string"||text.length>4000||file&&!validateAttachment(file))throw Error("invalid draft");
 const k=await key(id),iv=crypto.getRandomValues(new Uint8Array(12));const meta=new TextEncoder().encode(JSON.stringify({text,attachment:file?{name:file.name.slice(0,120),type:file.type,size:file.size}:null}));
 const size=new Uint8Array(4);new DataView(size.buffer).setUint32(0,meta.length);
 const bytes=await new Blob([size,meta,...(file?[file]:[])]).arrayBuffer();
 const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(id)},k,bytes);scope(s);
 await tx("readwrite",st=>st.put({iv,encrypted},"draft:"+id));
}
export async function loadDraft(s){
 const id=scope(s),record=await tx("readonly",(st,done)=>{const q=st.get("draft:"+id);q.onsuccess=()=>done(q.result)});scope(s);if(!record)return {text:"",file:null};
 const k=await key(id),raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:record.iv,additionalData:new TextEncoder().encode(id)},k,record.encrypted);
 scope(s);const n=new DataView(raw).getUint32(0),meta=JSON.parse(new TextDecoder().decode(raw.slice(4,4+n)));
 const file=meta.attachment?new File([raw.slice(4+n)],meta.attachment.name,{type:meta.attachment.type}):null;
 if(file&&!validateAttachment(file)||typeof meta.text!=="string"||meta.text.length>4000)throw Error("invalid draft");
 return {text:meta.text,file};
}
export async function deleteDraft(s){const id=scope(s);await tx("readwrite",st=>{st.delete("draft:"+id);st.delete("key:"+id)})}
