// Shared server-only proof, bound to message, context and a short lifetime.
const bytes=s=>new TextEncoder().encode(s);
async function hmac(secret,text){const key=await crypto.subtle.importKey("raw",bytes(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,bytes(text))),x=>x.toString(16).padStart(2,"0")).join("")}
function day(now){return new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Douala",year:"numeric",month:"2-digit",day:"2-digit"}).format(now)}
export async function signMarket(secret,ip,input,now=Date.now()){
 if(typeof secret!=="string"||secret.length<32||typeof ip!=="string"||!ip||ip.length>45||!/^[0-9a-f:.]+$/i.test(ip))throw Error("config");
 const key=await hmac(secret,"ip:"+day(now)+":"+ip.toLowerCase()),nonce=crypto.randomUUID(),at=now;
 return {key,nonce,at,signature:await hmac(secret,JSON.stringify([key,nonce,at,input]))};
}
export async function verifyMarket(secret,proof,input,now=Date.now()){
 if(typeof secret!=="string"||secret.length<32||!proof||!/^[a-f0-9]{64}$/.test(proof.key??"")||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(proof.nonce??"")||!Number.isSafeInteger(proof.at)||Math.abs(now-proof.at)>60000||day(now)!==day(proof.at)||!/^[a-f0-9]{64}$/.test(proof.signature??""))return false;
 const expected=await hmac(secret,JSON.stringify([proof.key,proof.nonce,proof.at,input]));let diff=0;for(let i=0;i<64;i++)diff|=expected.charCodeAt(i)^proof.signature.charCodeAt(i);return diff===0;
}
