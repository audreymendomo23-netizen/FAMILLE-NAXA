// CI only: commit to a future public beacon, wait for the actual pinned round, never choose a replacement.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {externalTsa} from './external-tsa-fixture.mjs';
import {verifyTimestamp,anchorBytes} from './timestamp.mjs';
import {officialReleaseDigest} from './official-release.mjs';
import {generateKeyPairSync} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {makeManifest,commitment,roundTime,signApproval,sha,fetchFixedBeacon,makeCertificate,verifyCertificate} from './protocol.mjs';
const id=n=>n.toString(16).padStart(32,'0'),actor=n=>{const k=generateKeyPairSync('ed25519');return {id:id(n),publicKey:k.publicKey.export({type:'spki',format:'pem'}),key:k.privateKey}};
const a=actor(1),b=actor(2),pub=({id,publicKey})=>({id,publicKey}),trust={group:id(10),cycle:id(20),rulesHash:sha('live CI fixture'),organizer:pub(a),controller:pub(b),members:[{...pub(a),parts:2},{...pub(b),parts:1}]};
const at=Date.now(),m=makeManifest({group:trust.group,cycle:trust.cycle,rulesHash:trust.rulesHash,entries:[[a.id,1],[a.id,2],[b.id,1]]},at,trust);
const receipt={manifest:m,commitment:commitment(m),approvals:[signApproval(m,'organizer',a.id,at,a.key),signApproval(m,'controller',b.id,at,b.key)]};
assert.ok(roundTime(m.round)-Date.now()>590000);
const dir=process.env.DRAW_EVIDENCE_DIR;
if(dir){
 assert.equal(process.env.GITHUB_ACTIONS,'true');
 await mkdir(dir,{recursive:true});
 await writeFile(join(dir,'freeze-receipt.json'),JSON.stringify({receipt,trust},null,2));
 const {ca,stamp,der}=await externalTsa(receipt,trust);
 assert.ok(stamp.at<roundTime(m.round)-60000);
 await Promise.all([writeFile(join(dir,'tsa-response.tsr'),der),writeFile(join(dir,'tsa-ca.pem'),ca),writeFile(join(dir,'anchor.bin'),anchorBytes(receipt,trust)),writeFile(join(dir,'timestamp.json'),JSON.stringify(stamp,null,2))]);
 const verified=await verifyTimestamp(receipt,trust,await readFile(join(dir,'tsa-response.tsr')),await readFile(join(dir,'tsa-ca.pem'),'utf8'));
 assert.deepEqual(verified,stamp);
 console.log('COTIZ_DRAW_INDEPENDENT_TIMESTAMP_BEFORE_PUBLIC_ROUND_PASS',stamp.at,m.round,receipt.commitment);
}

console.log('COTIZ_DRAW_LIVE_FIXED_ROUND_COMMITTED',m.round,receipt.commitment,new Date(roundTime(m.round)).toISOString());
await assert.rejects(fetchFixedBeacon(m.round));
await sleep(Math.max(0,roundTime(m.round)-Date.now()+5000));
let beacon,last;
for(let i=0;i<8;i++){try{beacon=await fetchFixedBeacon(m.round);break}catch(e){last=e;await sleep(5000)}}
if(!beacon)throw last;
assert.equal(beacon.round,m.round);
const proof=await makeCertificate(receipt,beacon,trust);assert.equal((await verifyCertificate(proof,trust,receipt.commitment)).cryptographicResultVerified,true);
assert.equal(proof.order.length,3);console.log('COTIZ_DRAW_LIVE_FUTURE_PINNED_BEACON_PASS',m.round,receipt.commitment);

if(dir){
 await writeFile(join(dir,'certificate.json'),JSON.stringify(proof,null,2));
 const stamp=JSON.parse(await readFile(join(dir,'timestamp.json'),'utf8'));
 const {receipt:saved,trust:savedTrust}=JSON.parse(await readFile(join(dir,'freeze-receipt.json'),'utf8'));
 const ca=await readFile(join(dir,'tsa-ca.pem'),'utf8'),der=await readFile(join(dir,'tsa-response.tsr'));
 const checked=await verifyTimestamp(saved,savedTrust,der,ca);
 assert.deepEqual(checked,stamp);assert.deepEqual(proof.receipt,saved);
 await verifyCertificate(proof,savedTrust,saved.commitment);
 const evidence={classification:'SYNTHETIC_CI_ONLY_NOT_OFFICIAL',commit:process.env.GITHUB_SHA,run:process.env.GITHUB_RUN_ID,releaseDigest:await officialReleaseDigest(),commitment:saved.commitment,round:m.round,roundAt:roundTime(m.round),timestampAt:checked.at,marginMs:roundTime(m.round)-checked.at,tsaFingerprint:checked.trustFingerprint,certificateDigest:sha(Buffer.from(JSON.stringify(proof))),externalTimestampVerified:true,publicBeaconVerified:true,independentReviewObtained:false};
 await writeFile(join(dir,'evidence-index.json'),JSON.stringify(evidence,null,2));
 console.log('COTIZ_DRAW_EXTERNAL_TIMESTAMP_AND_FUTURE_BEACON_BUNDLE_PASS',JSON.stringify(evidence));
}
