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

// A single durable maintenance report per tenant/device, encrypted independently of private drafts.
// Local creation never grants a server right; only a validated acknowledgement removes the event.
function reportScope(s){return "maintenance:"+scope(s)}
function reportPayload(p){
 if(!p||typeof p.lease_id!=="string"||!p.lease_id||typeof p.title!=="string"||!p.title.trim()||p.title.length>120||typeof p.description!=="string"||p.description.trim().length<10||p.description.length>2000)throw Error("invalid report");
 const {lease_id,title,description,category="",perceived_urgency="",observed_at="",access_availability=""}=p;
 if(typeof category!=="string"||category.length>120||!["","low","normal","urgent","critical"].includes(perceived_urgency)||typeof observed_at!=="string"||observed_at&&!Number.isFinite(Date.parse(observed_at))||typeof access_availability!=="string"||access_availability.length>500)throw Error("invalid report metadata");
 return {lease_id,title,description,category,perceived_urgency,observed_at,access_availability};
}
async function decryptReport(s,id,record){
 if(!record)return null;
 const k=await key(id),raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:record.iv,additionalData:new TextEncoder().encode(id)},k,record.encrypted);
 if(reportScope(s)!==id)throw Error("report scope");
 const value=JSON.parse(new TextDecoder().decode(raw));
 if(value.event_id!==record.event_id||typeof value.event_id!=="string")throw Error("invalid event");
 return {...reportPayload(value),event_id:value.event_id};
}
export async function pendingMaintenance(s){
 const id=reportScope(s),record=await tx("readonly",(st,done)=>{const q=st.get("report:"+id);q.onsuccess=()=>done(q.result)});
 return decryptReport(s,id,record);
}
export async function queueMaintenance(s,p){
 const id=reportScope(s),payload=reportPayload(p),event_id=crypto.randomUUID(),iv=crypto.getRandomValues(new Uint8Array(12)),k=await key(id);
 const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(id)},k,new TextEncoder().encode(JSON.stringify({...payload,event_id})));
 if(reportScope(s)!==id)throw Error("report scope");
 const record=await tx("readwrite",(st,done)=>{const q=st.get("report:"+id);q.onsuccess=()=>{if(q.result)done(q.result);else{const r={event_id,iv,encrypted};st.add(r,"report:"+id);done(r)}}});
 const chosen=await decryptReport(s,id,record);
 if(JSON.stringify(reportPayload(chosen))!==JSON.stringify(payload))throw Error("report pending");
 return chosen;
}
export async function sendPendingMaintenance(s,refresh,send){
 const id=reportScope(s);
 const run=async()=>{
  const pending=await pendingMaintenance(s);if(!pending)return null;
  const fresh=await refresh();if(reportScope(fresh)!==id)throw Error("report scope changed");
  const response=await send(pending);
  if(response?.ok!==true||typeof response.data?.id!=="string"||!response.data.id||typeof response.data?.state!=="string"||!response.data.state)throw Error("report not acknowledged");
  if(reportScope(fresh)!==id)throw Error("report scope expired");
  await tx("readwrite",st=>{const q=st.get("report:"+id);q.onsuccess=()=>{if(q.result?.event_id===pending.event_id)st.delete("report:"+id)}});
  return response.data;
 };
 const locks=globalThis.navigator?.locks;return locks?.request?locks.request("loyable-maintenance:"+id,{mode:"exclusive"},run):run();
}
