// An independently signed, release-specific authorization, not a self-certification.
import {readFile} from 'node:fs/promises';
import {createPublicKey,verify} from 'node:crypto';
import {sha,VERSION} from './protocol.mjs';
export const officialFiles=['protocol.mjs','pg-store.mjs','timestamp.mjs','draw.sql','server.mjs','mobile.mjs','mobile.html','report.mjs','official-release.mjs','official-server.mjs','mobile.css','package.json','../candidat-2026-11-29/finance.sql'];
const hash=/^[a-f0-9]{64}$/;
const required=['independent-timestamp','key-recovery','post-loss-contestation','official-turns','https-and-restoration','independent-review'];
const check=(ok,code)=>{if(!ok)throw Error(code)};
export async function officialReleaseDigest(){
 const contents=await Promise.all(officialFiles.map(async name=>[name,sha(await readFile(new URL(name,import.meta.url)))]));
 return sha(Buffer.from(JSON.stringify(contents)));
}
export function reviewMessage(review){
 return Buffer.from(JSON.stringify([VERSION,'OFFICIAL-RELEASE-v1',review.releaseDigest,review.tsaFingerprint,review.origin,review.reportDigest,review.validFrom,review.validUntil,review.requirements]));
}
export function verifyOfficialRelease(config,releaseDigest,timestampTrust,now){
 check(config&&typeof config==='object'&&config.review&&typeof config.reviewerPublicKey==='string','OFFICIAL_REVIEW_REQUIRED');
 const a=config.review;
 check(Object.keys(a).sort().join(',')==='origin,releaseDigest,reportDigest,requirements,signature,tsaFingerprint,validFrom,validUntil','OFFICIAL_REVIEW_INVALID');
 check(hash.test(releaseDigest)&&a.releaseDigest===releaseDigest&&hash.test(a.reportDigest)&&typeof timestampTrust==='string'&&a.tsaFingerprint===sha(timestampTrust),'OFFICIAL_REVIEW_INVALID');
 check(Array.isArray(a.requirements)&&JSON.stringify(a.requirements)===JSON.stringify(required),'OFFICIAL_REVIEW_INVALID');
 let u;try{u=new URL(a.origin)}catch{throw Error('OFFICIAL_REVIEW_INVALID')}
 check(u.protocol==='https:'&&u.origin===a.origin&&!u.username&&!u.password&&u.hostname!=='localhost'&&!/^(127\.|0\.|\[)/.test(u.hostname)&&config.origin===a.origin,'OFFICIAL_REVIEW_INVALID');
 check(Number.isSafeInteger(a.validFrom)&&Number.isSafeInteger(a.validUntil)&&a.validFrom<=now&&now<a.validUntil&&a.validUntil-a.validFrom<=366*86400000,'OFFICIAL_REVIEW_EXPIRED');
 let key;try{key=createPublicKey(config.reviewerPublicKey)}catch{throw Error('OFFICIAL_REVIEW_INVALID')}
 check(key.asymmetricKeyType==='ed25519'&&typeof a.signature==='string'&&/^[a-f0-9]{128}$/.test(a.signature)&&verify(null,reviewMessage(a),key,Buffer.from(a.signature,'hex')),'OFFICIAL_REVIEW_INVALID');
 return {releaseDigest,tsaFingerprint:a.tsaFingerprint,reportDigest:a.reportDigest,reviewerFingerprint:sha(key.export({type:'spki',format:'der'})),origin:a.origin,validFrom:a.validFrom,validUntil:a.validUntil,requirements:a.requirements,signature:a.signature};
}
