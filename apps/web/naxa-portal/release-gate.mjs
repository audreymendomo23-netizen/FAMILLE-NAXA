import {createPublicKey,verify} from 'node:crypto';
const hash=/^[0-9a-f]{64}$/;
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().replace('.000Z','Z')===s;
export function approvedUrl(value,origins){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.search&&origins.includes(u.origin)&&!/(?:^|\.)pages\.dev$|(?:^|\.)vercel\.app$|(?:^|\.)githubusercontent\.com$/.test(u.hostname);}catch{return false;}}
export function admitRelease(record,registry,now=new Date()){
 try{
  if(!record||!registry||registry.schema!==1||!Array.isArray(registry.authorizedOrigins)||!Array.isArray(registry.revoked))return null;
  const {keyId,payload,signature}=record;
  const key=registry.trustedKeys?.[keyId];if(!key||typeof payload!=='string'||typeof signature!=='string')return null;
  const pub=createPublicKey(key);if(pub.asymmetricKeyType!=='ed25519'||!verify(null,Buffer.from(payload),pub,Buffer.from(signature,'base64')))return null;
  const m=JSON.parse(payload);
  if(m.status!=='available'||!m.slug||!m.id||registry.revoked.includes(m.id)||!date(m.approvedAt)||!date(m.expiresAt)||Date.parse(m.approvedAt)>now.getTime()||Date.parse(m.expiresAt)<=now.getTime()||Date.parse(m.expiresAt)<=Date.parse(m.approvedAt))return null;
  if(!m.approvalReference||!m.qualificationReference||!approvedUrl(m.web?.url,registry.authorizedOrigins))return null;
  if(m.apk){const a=m.apk;if(!approvedUrl(a.url,registry.authorizedOrigins)||!a.url.endsWith('.apk')||!hash.test(a.sha256)||!hash.test(a.certificateSha256)||!Number.isSafeInteger(a.bytes)||a.bytes<=0||!Number.isSafeInteger(a.versionCode)||a.versionCode<=0||!Number.isSafeInteger(a.minVersionCode)||a.minVersionCode<=0||a.minVersionCode>a.versionCode||!a.versionName||!Number.isSafeInteger(a.minAndroidApi)||a.minAndroidApi<21||!a.verificationReference||!date(a.publishedAt)||Date.parse(a.publishedAt)>now.getTime())return null;}
  return m;
 }catch{return null;}
}
export function admittedCatalogue(registry,slugs,now=new Date()){const out=new Map();if(!Array.isArray(registry?.manifests))throw Error('Invalid release registry');for(const record of registry.manifests){const m=admitRelease(record,registry,now);if(!m||!slugs.includes(m.slug)||out.has(m.slug))throw Error('Invalid or duplicate release manifest');out.set(m.slug,m);}return out;}
