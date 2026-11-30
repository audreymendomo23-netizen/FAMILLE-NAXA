import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {sha} from './protocol.mjs';
import {officialReleaseDigest,reviewMessage,verifyOfficialRelease} from './official-release.mjs';
test('DRAW-07 release-specific independent-review signature gate (synthetic reviewer, not a real audit)',async()=>{
 const digest=await officialReleaseDigest(),tsa='synthetic CA only',now=Date.now();
 const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 const reviewerPublicKey=publicKey.export({type:'spki',format:'pem'});
 const review={releaseDigest:digest,tsaFingerprint:sha(tsa),origin:'https://draw.example.invalid',reportDigest:sha('synthetic review fixture'),validFrom:now-1000,validUntil:now+60000,requirements:['independent-timestamp','key-recovery','post-loss-contestation','official-turns','https-and-restoration','independent-review']};
 review.signature=sign(null,reviewMessage(review),privateKey).toString('hex');
 const config={review,reviewerPublicKey,origin:review.origin};
 assert.equal(verifyOfficialRelease(config,digest,tsa,now).releaseDigest,digest);
 for(const [c,d,t,n] of [[null,digest,tsa,now],[config,sha('modified source'),tsa,now],[config,digest,'foreign TSA',now],[config,digest,tsa,now+60001],[{...config,origin:'https://wrong.invalid'},digest,tsa,now],[{...config,review:{...review,reportDigest:sha('modified report')}},digest,tsa,now],[{...config,review:{...review,requirements:[]}},digest,tsa,now]])assert.throws(()=>verifyOfficialRelease(c,d,t,n));
 const foreign=generateKeyPairSync('ed25519').publicKey.export({type:'spki',format:'pem'});
 assert.throws(()=>verifyOfficialRelease({...config,reviewerPublicKey:foreign},digest,tsa,now));
 console.log('COTIZ_DRAW_OFFICIAL_RELEASE_SIGNATURE_GATE_FIXTURE_PASS');
});
