// N4 backup: private bytes only, validated against live owner-authorized metadata.
// No client path, uploader, scope, or MIME is trusted; no overwrite or revocation reversal.
const MAX=4*1024*1024, uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kinds={unit_photo:"unit-photo-",expense_proof:"expense-proof-",declaration_proof:"proof-",contract:"contract-"};
const key=x=>x.kind+":"+x.id;
const bytes=x=>{if(typeof x!=="string"||x.length>2796204||!x.length||x.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(x))throw Error("content");return Uint8Array.from(atob(x),c=>c.charCodeAt(0))};
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(x=>x.toString(16).padStart(2,"0")).join("");
function metadata(x,org){const prefix=kinds[x.kind];if(!prefix||!uuid.test(x.id)||!uuid.test(x.uploaded_by)||x.org_id!==org||typeof x.storage_scope!=="string"||!x.storage_scope.startsWith(prefix)||!uuid.test(x.storage_scope.slice(prefix.length))||!Number.isInteger(x.byte_count)||x.byte_count<1||x.byte_count>2097152||!["application/pdf","image/jpeg","image/png"].includes(x.mime)||!(/^[a-f0-9]{64}$/.test(x.sha256)))throw Error("metadata");return x}
async function verify(x,m){const b=bytes(x.content);if(x.mime!==m.mime||b.length!==m.byte_count||await hash(b)!==m.sha256)throw Error("integrity");return b.length}
export async function n4BackupStorage({organization,load,transfer,items,mode}){
 const get=async()=>{const a=await load();if(!a||a.organization!==organization||!Array.isArray(a.items)||a.items.length>200)throw Error("scope");const map=new Map();for(const m of a.items){metadata(m,organization);if(map.has(key(m)))throw Error("duplicate");map.set(key(m),m)}return map};
 const current=await get();let total=0;
 if(mode==="export"){const result=[];for(const m of current.values()){total+=m.byte_count;if(total>MAX)throw Error("capacity");const x=await transfer("get",m);if(!x)throw Error("missing document");await verify(x,m);result.push({kind:m.kind,id:m.id,mime:m.mime,content:x.content,sha256:m.sha256})}const again=await get();if(again.size!==current.size||[...current].some(([k,m])=>JSON.stringify(again.get(k))!==JSON.stringify(m)))throw Error("changed");return result}
 if(mode!=="restore"||!Array.isArray(items)||items.length>200)throw Error("request");
 const seen=new Set(),plan=[];
 for(const x of items){if(!x||seen.has(key(x)))throw Error("duplicate");seen.add(key(x));const m=current.get(key(x));if(!m||x.sha256!==m.sha256)throw Error("unavailable");total+=await verify(x,m);if(total>MAX)throw Error("capacity");plan.push([x,m])}
 // Preflight every currently present object before any write. On an interrupted upload,
 // the next explicit restore verifies existing bytes and resumes only missing objects.
 for(const [,m] of plan){const live=(await get()).get(key(m));if(JSON.stringify(live)!==JSON.stringify(m))throw Error("changed");const old=await transfer("get",m);if(old)await verify(old,m)}
 let restored=0,existing=0;for(const [x,m] of plan){const live=(await get()).get(key(m));if(JSON.stringify(live)!==JSON.stringify(m))throw Error("changed");const old=await transfer("get",m);if(old){await verify(old,m);existing++;continue}await transfer("put",m,x);const actual=await transfer("get",m);if(!actual)throw Error("not confirmed");await verify(actual,m);const after=(await get()).get(key(m));if(JSON.stringify(after)!==JSON.stringify(m))throw Error("changed");restored++}
 return {restored,existing};
}
