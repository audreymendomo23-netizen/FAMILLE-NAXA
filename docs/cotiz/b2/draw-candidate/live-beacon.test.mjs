// CI only: commit to a future public beacon, wait for the actual pinned round, never choose a replacement.
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {makeManifest,commitment,roundTime,signApproval,sha,fetchFixedBeacon,makeCertificate,verifyCertificate} from './protocol.mjs';
const id=n=>n.toString(16).padStart(32,'0'),actor=n=>{const k=generateKeyPairSync('ed25519');return {id:id(n),publicKey:k.publicKey.export({type:'spki',format:'pem'}),key:k.privateKey}};
const a=actor(1),b=actor(2),pub=({id,publicKey})=>({id,publicKey}),trust={group:id(10),cycle:id(20),rulesHash:sha('live CI fixture'),organizer:pub(a),controller:pub(b),members:[{...pub(a),parts:2},{...pub(b),parts:1}]};
const at=Date.now(),m=makeManifest({group:trust.group,cycle:trust.cycle,rulesHash:trust.rulesHash,entries:[[a.id,1],[a.id,2],[b.id,1]]},at,trust);
const receipt={manifest:m,commitment:commitment(m),approvals:[signApproval(m,'organizer',a.id,at,a.key),signApproval(m,'controller',b.id,at,b.key)]};
assert.ok(roundTime(m.round)-Date.now()>590000);
console.log('COTIZ_DRAW_LIVE_FIXED_ROUND_COMMITTED',m.round,receipt.commitment,new Date(roundTime(m.round)).toISOString());
await assert.rejects(fetchFixedBeacon(m.round));
await sleep(Math.max(0,roundTime(m.round)-Date.now()+5000));
let beacon,last;
for(let i=0;i<8;i++){try{beacon=await fetchFixedBeacon(m.round);break}catch(e){last=e;await sleep(5000)}}
if(!beacon)throw last;
assert.equal(beacon.round,m.round);
const proof=await makeCertificate(receipt,beacon,trust);assert.equal((await verifyCertificate(proof,trust,receipt.commitment)).cryptographicResultVerified,true);
assert.equal(proof.order.length,3);console.log('COTIZ_DRAW_LIVE_FUTURE_PINNED_BEACON_PASS',m.round,receipt.commitment);
