import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {generateKeyPairSync} from 'node:crypto';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeManifest,commitment,signApproval,sha} from './protocol.mjs';
import {timestampRequest,verifyTimestamp} from './timestamp.mjs';
const id=n=>n.toString(16).padStart(32,'0');
const actor=n=>{const k=generateKeyPairSync('ed25519');return {id:id(n),publicKey:k.publicKey.export({type:'spki',format:'pem'}),key:k.privateKey}};
const pub=({id,publicKey})=>({id,publicKey});
test('DRAW-06 RFC3161 signed imprint and timestamp window, pinned trust only',async()=>{
 const d=await mkdtemp(join(tmpdir(),'cotiz-ts-test-'));
 const run=(...args)=>execFileSync('openssl',args,{cwd:d,stdio:'pipe'});
 try{
  // Fixture CA, not an independent authority and never installed in production.
  run('req','-x509','-newkey','rsa:2048','-nodes','-days','2','-subj','/CN=COTIZ DRAW LAB CA','-keyout','ca.key','-out','ca.pem','-addext','basicConstraints=critical,CA:TRUE','-addext','keyUsage=critical,keyCertSign,cRLSign');
  run('req','-newkey','rsa:2048','-nodes','-subj','/CN=COTIZ DRAW LAB TSA','-keyout','tsa.key','-out','tsa.csr');
  await writeFile(join(d,'ext.cnf'),'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=critical,timeStamping\n');
  run('x509','-req','-in','tsa.csr','-CA','ca.pem','-CAkey','ca.key','-CAcreateserial','-days','1','-extfile','ext.cnf','-out','tsa.pem');
  await writeFile(join(d,'serial'),'01\n');
  await writeFile(join(d,'tsa.cnf'),'[tsa]\ndefault_tsa=fixture\n[fixture]\nserial=serial\ncrypto_device=builtin\nsigner_cert=tsa.pem\ncerts=ca.pem\nsigner_key=tsa.key\nsigner_digest=sha256\ndefault_policy=1.2.3.4.5\nother_policies=1.2.3.4.6\ndigests=sha256\naccuracy=secs:1\nordering=yes\ntsa_name=yes\ness_cert_id_chain=no\ness_cert_id_alg=sha256\n');
  const a=actor(1),b=actor(2),trust={group:id(10),cycle:id(20),rulesHash:sha('rules'),organizer:pub(a),controller:pub(b),members:[{...pub(a),parts:1},{...pub(b),parts:1}]};
  const now=Date.now()-1000;
  const m=makeManifest({group:trust.group,cycle:trust.cycle,rulesHash:trust.rulesHash,entries:[[a.id,1],[b.id,1]]},now,trust);
  const receipt={manifest:m,commitment:commitment(m),approvals:[signApproval(m,'organizer',a.id,now,a.key),signApproval(m,'controller',b.id,now,b.key)]};
  await writeFile(join(d,'request.tsq'),await timestampRequest(receipt,trust));
  run('ts','-reply','-config','tsa.cnf','-queryfile','request.tsq','-out','reply.tsr');
  const der=await readFile(join(d,'reply.tsr')),ca=await readFile(join(d,'ca.pem'),'utf8');
  // Surface only fixture diagnostics if the installed OpenSSL rejects a valid response.
  const {anchorBytes}=await import('./timestamp.mjs');await writeFile(join(d,'verify.data'),anchorBytes(receipt,trust));
  await import('node:fs/promises').then(fs=>fs.mkdir(join(d,'empty-trust')));
  run('ts','-verify','-data','verify.data','-in','reply.tsr','-CAfile','ca.pem','-CApath','empty-trust');
  const proof=await verifyTimestamp(receipt,trust,der,ca);
  assert.equal(proof.official,false);assert.equal(proof.format,'RFC3161');assert.ok(proof.at>=now-999);
  const bad=Buffer.from(der);bad[bad.length-20]^=1;
  await assert.rejects(verifyTimestamp(receipt,trust,bad,ca));
  await assert.rejects(verifyTimestamp(receipt,trust,der,''));
  run('req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=UNRELATED LAB CA','-keyout','other.key','-out','other.pem','-addext','basicConstraints=critical,CA:TRUE');
  await assert.rejects(verifyTimestamp(receipt,trust,der,await readFile(join(d,'other.pem'),'utf8')));
  const changed={...receipt,approvals:[receipt.approvals[0],signApproval(m,'controller',b.id,now+1,b.key)]};
  await assert.rejects(verifyTimestamp(changed,trust,der,ca));
  console.log('COTIZ_DRAW_RFC3161_FIXTURE_SIGNATURE_IMPRINT_WINDOW_PASS');
 }finally{await rm(d,{recursive:true,force:true})}
});
