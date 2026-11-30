import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CHAIN,sha,roundTime,makeManifest,commitment,signApproval,verifyBeacon,permutation,verifyCertificate,signContest,signResolution} from './protocol.mjs';
import {DrawStore} from './store.mjs';
import {exportDocuments} from './report.mjs';
import pngjs from 'pngjs';
import jsQR from 'jsqr';
// Official drand-client historical default-chain v2 normalized round 1000 vector
// source: https://github.com/drand/drand-client/blob/master/test/data.ts (blob bea8557d4fa975327609ea529580f3fb66ccb73e)
const beacon={round:1000,randomness:'a40d3e0e7e3c71f28b7da2fd339f47f0bcf10910309f5253d7c323ec8cea3212',signature:'99bf96de133c3d3937293cfca10c8152b18ab2d034ccecf115658db324d2edc00a16a2044cd04a8a38e2a307e5ecff3511315be8d282079faf24098f283e0ed2c199663b334d2e84c55c032fe469b212c5c2087ebb83a5b25155c3283f5b79ac',previous_signature:'af0d93299a363735fe847f5ea241442c65843dc1bd3a7b79646b3b10072e908bf034d35cd69d378e3341f139100cd4cd03030399864ef8803a5a4f5e64fccc20bbae36d1ca22a6ddc43d2630c41105e90598fab11e5c7456df3925d4b577b113'};
const id=n=>n.toString(16).padStart(32,'0');
function actor(n){const k=n===2?generateKeyPairSync('ec',{namedCurve:'prime256v1'}):generateKeyPairSync('ed25519');return {id:id(n),publicKey:k.publicKey.export({type:'spki',format:'pem'}),key:k.privateKey}}
const a=actor(1),b=actor(2),c=actor(3),other=actor(4);
const pub=({id,publicKey})=>({id,publicKey});
const trust={group:id(101),cycle:id(201),rulesHash:sha('fixture rules v1'),organizer:pub(a),controller:pub(b),members:[{...pub(a),parts:2},{...pub(b),parts:1},{...pub(c),parts:1}]};
const start=roundTime(beacon.round)-600000;
const input={group:trust.group,cycle:id(201),rulesHash:sha('fixture rules v1'),entries:[[c.id,1],[a.id,2],[b.id,1],[a.id,1]]};
test('DRAW-01 fixed source BLS signature, wrong round and modified entropy refused',async()=>{
 await verifyBeacon(beacon,1000);
 await assert.rejects(verifyBeacon(beacon,999));
 await assert.rejects(verifyBeacon({...beacon,randomness:'0'.repeat(64)},1000));
 const bad='0'+beacon.signature.slice(1);
 await assert.rejects(verifyBeacon({...beacon,signature:bad,randomness:sha(Buffer.from(bad,'hex'))},1000));
 await assert.rejects(verifyBeacon({...beacon,previous_signature:'0'.repeat(192)},1000));
 assert.equal(CHAIN.hash.length,64);
});
test('DRAW-02 canonical commitments and no duplicate or missing eligible parts',()=>{
 const m=makeManifest(input,start,trust);assert.equal(m.round,1000);
 assert.equal(commitment(m),commitment(makeManifest({...input,entries:[...input.entries].reverse()},start,trust)));
 assert.notEqual(commitment(m),commitment(makeManifest({...input,rulesHash:sha('different')},start,{...trust,rulesHash:sha('different')})));
 assert.throws(()=>makeManifest({...input,entries:[[a.id,1],[a.id,1],[b.id,1]]},start,trust));
 assert.throws(()=>makeManifest({...input,entries:[[a.id,2],[b.id,1]]},start,trust));
 assert.throws(()=>commitment({...m,round:1001}));
 assert.throws(()=>commitment({...m,chain:'0'.repeat(64)}));
 assert.throws(()=>commitment({...m,entries:[...m.entries].reverse()}));
 assert.throws(()=>makeManifest({...input,entries:[[a.id,1],[a.id,2],[b.id,1]]},start,trust));
 assert.throws(()=>makeManifest({...input,entries:[[[a.id],1],[b.id,1]]},start,trust));
});
test('DRAW-03 deterministic full permutation, all parts exactly once',()=>{
 const m=makeManifest(input,start,trust),p=permutation(m,beacon.randomness);
 assert.deepEqual(p,permutation(m,beacon.randomness));
 assert.deepEqual([...p].sort(),[...m.entries].sort());
 assert.equal(new Set(p.map(e=>JSON.stringify(e))).size,m.entries.length);
});
test('DRAW-04 through DRAW-05 durable lifecycle, independent receipts, anti-replay, dispute',async()=>{
 const root=await mkdtemp(join(tmpdir(),'cotiz-draw-'));let clock=start;
 try{
  const st=new DrawStore(root,trust,{clock:()=>clock});
  const m=await st.freeze(input);
  assert.deepEqual(await st.freeze(input),m);
  await assert.rejects(st.freeze({...input,rulesHash:sha('tampered')}));
  const invalidTrust={...trust,cycle:id(202),controller:{id:b.id,publicKey:a.publicKey}};
  await assert.rejects(new DrawStore(root,invalidTrust,{clock:()=>clock}).freeze({...input,cycle:id(202)}));
  await assert.rejects(st.freeze({...input,cycle:id(203),entries:[[a.id,1],[other.id,1]]}));
  const org=signApproval(m,'organizer',a.id,clock,a.key),ctl=signApproval(m,'controller',b.id,clock,b.key);
  await assert.rejects(st.approve(m.cycle,ctl));
  await assert.rejects(st.approve(m.cycle,signApproval(m,'organizer',a.id,clock,other.key)));
  await assert.rejects(st.finalize(m.cycle,beacon));
  await st.approve(m.cycle,org);await st.approve(m.cycle,org);await st.approve(m.cycle,ctl);
  const saved=await st.receipt(m.cycle);
  assert.equal((await st.status(m.cycle)).state,'COMMITTED_WAITING_BEACON');
  await assert.rejects(st.finalize(m.cycle,beacon));
  clock=roundTime(m.round)+1000;
  await assert.rejects(st.finalize(m.cycle,{...beacon,round:1001}));
  const [proof,proof2]=await Promise.all([st.finalize(m.cycle,beacon),st.finalize(m.cycle,beacon)]);
  assert.deepEqual(proof,proof2);
  const reopened=new DrawStore(root,trust,{clock:()=>clock});
  assert.deepEqual(await reopened.certificate(m.cycle),proof);
  const documents=await exportDocuments(proof,trust,saved.commitment);assert.equal(documents.length,4);const qr=pngjs.PNG.sync.read(Buffer.from(documents[3].bytes));const decoded=jsQR(new Uint8ClampedArray(qr.data),qr.width,qr.height);assert.equal(decoded?.data,'COTIZ-DRAW-v1:'+m.cycle+':'+saved.commitment+':'+sha(documents[0].bytes));assert.deepEqual(JSON.parse(Buffer.from(documents[0].bytes).toString()),proof);for(const doc of documents.slice(1,3)){assert.match(doc.name,/\.pdf$/);assert.match(Buffer.from(doc.bytes).toString(),/^%PDF-1\.4/)}
  assert.equal((await verifyCertificate(proof,trust,saved.commitment)).retainedCommitmentMatches,true);
  assert.equal((await verifyCertificate(proof,trust)).retainedCommitmentMatches,false);
  assert.equal((await verifyCertificate(proof,trust,saved.commitment)).independentTimestampProven,false);
  await assert.rejects(verifyCertificate(proof,trust,'0'.repeat(64)));
  await assert.rejects(verifyCertificate(proof,{...trust,members:trust.members.map(x=>x.id===c.id?{...x,parts:0}:x)}));
  await assert.rejects(reopened.get(m.cycle,'../../private.json'));
  await assert.rejects(verifyCertificate({...proof,order:[...proof.order].reverse()},trust,saved.commitment));
  await assert.rejects(verifyCertificate({...proof,receipt:{...proof.receipt,manifest:{...m,rulesHash:sha('changed')}}},trust));
  await assert.rejects(st.finalize(m.cycle,{...beacon,round:1001}));
  await assert.rejects(st.freeze({...input,entries:[[a.id,1],[b.id,1]]}));
  const dispute=signContest(m,c.id,'ELIGIBILITY',sha('fixture evidence'),clock,c.key);
  await st.contest(m.cycle,dispute);await st.contest(m.cycle,dispute);
  await assert.rejects(st.contest(m.cycle,signContest(m,other.id,'RESULT',sha('foreign'),clock,other.key)));
  await assert.rejects(st.resolveContest(m.cycle,c.id,signResolution(m,dispute,b.id,'REJECTED',sha('note'),clock,a.key)));
  await st.resolveContest(m.cycle,c.id,signResolution(m,dispute,b.id,'UPHELD_MANUAL_REVIEW',sha('note'),clock,b.key));
  assert.equal((await st.status(m.cycle)).disputes[0].resolution.decision,'UPHELD_MANUAL_REVIEW');
  assert.deepEqual(await st.certificate(m.cycle),proof);
  // A controller's own dispute cannot be self-reviewed.
  const own=signContest(m,b.id,'RESULT',sha('own'),clock,b.key);await st.contest(m.cycle,own);
  await assert.rejects(st.resolveContest(m.cycle,b.id,signResolution(m,own,b.id,'REJECTED',sha('note'),clock,b.key)));
  // Missed approval deadline is permanent for this cycle; no substitute round.
  clock=start;const lateStore=new DrawStore(root,{...trust,cycle:id(204)},{clock:()=>clock});const late=await lateStore.freeze({...input,cycle:id(204)});const lateApproval=signApproval(late,'organizer',a.id,clock,a.key);
  clock=roundTime(late.round)-1000;
  await assert.rejects(lateStore.approve(late.cycle,lateApproval));assert.equal((await lateStore.status(late.cycle)).state,'EXPIRED_NO_REROLL');
  await assert.rejects(lateStore.freeze({...input,cycle:late.cycle,rulesHash:sha('reroll')}));
 }finally{await rm(root,{recursive:true,force:true})}
});
