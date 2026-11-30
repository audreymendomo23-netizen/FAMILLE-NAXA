// Shared server-only proof, bound to message, context and a short lifetime.
const bytes=s=>new TextEncoder().encode(s);
async function hmac(secret,text){const key=await crypto.subtle.importKey("raw",bytes(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,bytes(text))),x=>x.toString(16).padStart(2,"0")).join("")}
function day(now){return new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Douala",year:"numeric",month:"2-digit",day:"2-digit"}).format(now)}
export function canonicalIp(ip){
 if(typeof ip!=="string"||ip.length>45||!/^[0-9a-f:.]+$/i.test(ip))throw Error("ip");
 const v4=s=>{const parts=s.split(".");if(parts.length!==4||parts.some(p=>!/^(0|[1-9]\d{0,2})$/.test(p)||Number(p)>255))throw Error("ip");return parts.map(Number)};
 if(!ip.includes(":"))return v4(ip).join(".");
 let s=ip.toLowerCase();
 if(s.includes(".")){const cut=s.lastIndexOf(":"),p=v4(s.slice(cut+1));s=s.slice(0,cut+1)+((p[0]<<8)|p[1]).toString(16)+":"+((p[2]<<8)|p[3]).toString(16)}
 const halves=s.split("::");if(halves.length>2)throw Error("ip");
 const left=halves[0]?halves[0].split(":"):[],right=halves.length===2&&halves[1]?halves[1].split(":"):[];
 if([...left,...right].some(p=>!/^[a-f0-9]{1,4}$/.test(p))||halves.length===1&&left.length!==8||halves.length===2&&left.length+right.length>=8)throw Error("ip");
 const words=[...left,...Array(8-left.length-right.length).fill("0"),...right].map(p=>parseInt(p,16));
 if(words.slice(0,5).every(x=>x===0)&&words[5]===65535)return [words[6]>>8,words[6]&255,words[7]>>8,words[7]&255].join(".");
 return words.map(x=>x.toString(16)).join(":");
}
export async function signMarket(secret,ip,input,now=Date.now()){
 if(typeof secret!=="string"||secret.length<32||typeof ip!=="string"||!ip||ip.length>45||!/^[0-9a-f:.]+$/i.test(ip))throw Error("config");
 const key=await hmac(secret,"ip:"+day(now)+":"+canonicalIp(ip)),nonce=crypto.randomUUID(),at=now;
 return {key,nonce,at,signature:await hmac(secret,JSON.stringify([key,nonce,at,input]))};
}
export async function verifyMarket(secret,proof,input,now=Date.now()){
 if(typeof secret!=="string"||secret.length<32||!proof||!/^[a-f0-9]{64}$/.test(proof.key??"")||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(proof.nonce??"")||!Number.isSafeInteger(proof.at)||Math.abs(now-proof.at)>60000||day(now)!==day(proof.at)||!/^[a-f0-9]{64}$/.test(proof.signature??""))return false;
 const expected=await hmac(secret,JSON.stringify([proof.key,proof.nonce,proof.at,input]));let diff=0;for(let i=0;i<64;i++)diff|=expected.charCodeAt(i)^proof.signature.charCodeAt(i);return diff===0;
}
