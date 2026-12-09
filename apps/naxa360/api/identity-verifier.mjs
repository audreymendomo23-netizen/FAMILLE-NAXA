// Generic pinned RS256 verifier. No provider/network discovery and no token-controlled keys.
import {createPublicKey,verify} from 'node:crypto';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const decode=s=>{if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error('INVALID_TOKEN');const bytes=Buffer.from(s,'base64url');if(bytes.toString('base64url')!==s)throw Error('NONCANONICAL');return bytes;};
const json=s=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(s)));
export function createIdentityVerifier({issuer,audience,keys,resolveSession,clock=()=>Date.now(),maxAgeSeconds,clockSkewSeconds}){
 if(typeof issuer!=='string'||!issuer||typeof audience!=='string'||!audience||!plain(keys)||!Object.keys(keys).length||typeof resolveSession!=='function'||typeof clock!=='function'||!Number.isSafeInteger(maxAgeSeconds)||maxAgeSeconds<=0||!Number.isSafeInteger(clockSkewSeconds)||clockSkewSeconds<0||clockSkewSeconds>60)throw Error('INVALID_AUTH_CONFIG');
 const pinned=new Map(Object.entries(keys).map(([kid,pem])=>{const key=createPublicKey(pem);if(!id(kid)||key.asymmetricKeyType!=='rsa'||key.asymmetricKeyDetails.modulusLength<2048)throw Error('INVALID_AUTH_KEY');return [kid,key]}));
 return async token=>{try{
  if(typeof token!=='string'||token.length>8192)return null;const parts=token.split('.');if(parts.length!==3)return null;
  const [a,b,c]=parts,h=json(a),p=json(b);
  if(!plain(h)||Object.keys(h).some(k=>!['alg','kid','typ'].includes(k))||h.alg!=='RS256'||h.typ!=='JWT'||!pinned.has(h.kid))return null;
  if(!verify('RSA-SHA256',Buffer.from(a+'.'+b),pinned.get(h.kid),decode(c)))return null;
  const now=Math.floor(clock()/1000);
  if(!Number.isSafeInteger(now)||!plain(p)||p.iss!==issuer||!(p.aud===audience||Array.isArray(p.aud)&&p.aud.every(x=>typeof x==='string')&&p.aud.includes(audience))||!id(p.sub)||!id(p.sid)||![p.iat,p.exp].every(Number.isSafeInteger)||p.exp<=p.iat||p.exp-p.iat>maxAgeSeconds||p.iat>now+clockSkewSeconds||p.exp<=now-clockSkewSeconds||now-p.iat>maxAgeSeconds+clockSkewSeconds||(p.nbf!==undefined&&(!Number.isSafeInteger(p.nbf)||p.nbf>now+clockSkewSeconds||p.nbf>=p.exp)))return null;
  // Current session, tenant and device are resolved by server-owned data, never token role claims.
  const session=await resolveSession({subject:p.sub,sessionId:p.sid});
  const after=Math.floor(clock()/1000);
  if(!Number.isSafeInteger(after)||after<now||p.exp<=after-clockSkewSeconds||after-p.iat>maxAgeSeconds+clockSkewSeconds)return null;
  if(!session||session.active!==true||session.subject!==p.sub||session.sessionId!==p.sid||!id(session.tenantId)||!id(session.deviceId))return null;
  return {subject:p.sub,actorId:p.sub,tenantId:session.tenantId,deviceId:session.deviceId,sessionId:p.sid};
 }catch{return null;}};
}
