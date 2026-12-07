// Local, explicitly opted-in, encrypted aggregate report; never an authenticated session.
export const KEY="loyable-offline-summary-v1",TTL=24*3600*1000,ITERATIONS=600000;
const enc=new TextEncoder(),dec=new TextDecoder(),aad=enc.encode(KEY);
const integer=x=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=0;
const array=(d,k)=>{if(!Array.isArray(d?.[k]))throw Error("invalid summary");return d[k]};
export function summary(data,session,now=Date.now()){
 if(session?.role!=="owner"||session.require_password_change!==false||!integer(session.expires_at)||session.expires_at<=now)throw Error("invalid session");
 const dues=array(data,"dues"),balances=dues.map(x=>{const v=x?.balance;if(!(typeof v==="number"||typeof v==="string"&&/^\d+$/.test(v))||!integer(Number(v)))throw Error("invalid balance");return Number(v)});
 const balance=balances.reduce((a,b)=>a+b,0);if(!integer(balance))throw Error("invalid total");
 return {version:1,created:now,expires:Math.min(session.expires_at,now+TTL),sites:array(data,"sites").length,units:array(data,"units").length,leases:array(data,"leases").length,dues:dues.length,balance};
}
function checked(v,now){if(v?.version!==1||Object.keys(v).sort().join(",")!=="balance,created,dues,expires,leases,sites,units,version"||![v.created,v.expires,v.sites,v.units,v.leases,v.dues,v.balance].every(integer)||v.created>now||v.expires<=now||v.expires<=v.created||v.expires-v.created>TTL)throw Error("expired or invalid");return v}
function password(p){if(typeof p!=="string"||p.length<12||p.length>128)throw Error("passphrase")}
const b64=b=>btoa(String.fromCharCode(...b)),bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
async function derive(p,salt){password(p);const material=await crypto.subtle.importKey("raw",enc.encode(p),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:ITERATIONS},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
export async function seal(value,p,now=Date.now()){checked(value,now);const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(p,salt);const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad},key,enc.encode(JSON.stringify(value)));return JSON.stringify({version:1,salt:b64(salt),iv:b64(iv),cipher:b64(new Uint8Array(cipher))})}
export async function unseal(raw,p,now=Date.now()){if(typeof raw!=="string"||raw.length>4096)throw Error("invalid envelope");const e=JSON.parse(raw);if(e?.version!==1||Object.keys(e).sort().join(",")!=="cipher,iv,salt,version")throw Error("invalid envelope");const salt=bytes(e.salt),iv=bytes(e.iv),cipher=bytes(e.cipher);if(salt.length!==16||iv.length!==12||cipher.length<16||cipher.length>2048)throw Error("invalid envelope");const key=await derive(p,salt);return checked(JSON.parse(dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:aad},key,cipher))),now)}
let generation=0;
export function clearOfflineSummary(){generation++;try{localStorage.removeItem(KEY)}catch{}}
export function hasOfflineSummary(){try{return !!localStorage.getItem(KEY)}catch{return false}}
export async function saveOfflineSummary(data,session,p){const g=++generation,value=summary(data,session),raw=await seal(value,p);if(g!==generation||value.expires<=Date.now())throw Error("scope changed");localStorage.setItem(KEY,raw);return value}
export async function readOfflineSummary(p){const g=generation,raw=localStorage.getItem(KEY),v=await unseal(raw,p);if(g!==generation||raw!==localStorage.getItem(KEY))throw Error("scope changed");return v}
