import test from 'node:test';import assert from 'node:assert/strict';import {generateKeyPairSync,sign} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {openPersistentCollaborationLab} from '../../../kultiva/backend-candidate/collaboration-persistence-lab.mjs';
import {collaborationActions} from '../../../kultiva/backend-candidate/collaboration-lab.mjs';
import {createAuthenticatedCollaborationLab,receiptBytes} from '../../../kultiva/backend-candidate/collaboration-authenticated-lab.mjs';
const org='10000000-0000-4000-8000-000000000001',actor='20000000-0000-4000-8000-000000000001',other='20000000-0000-4000-8000-000000000002',farm='farm1';
const identity=generateKeyPairSync('rsa',{modulusLength:2048}),destinationKeys=Object.fromEntries(Object.keys(collaborationActions).map(d=>[d,generateKeyPairSync('rsa',{modulusLength:2048})]));
const jwk=(key,kid)=>({...key.publicKey.export({format:'jwk'}),kid,alg:'RS256',use:'sig'});
const config={issuer:'https://fixture.invalid',audience:'agricolte-lab',organizationId:org,keys:[jwk(identity,'identity')]};
const now='2026-12-11T00:00:00.000Z',epoch=Date.parse(now)/1000;
function token(sub=actor,claims={}){const a=Buffer.from(JSON.stringify({alg:'RS256',typ:'JWT',kid:'identity'})).toString('base64url'),b=Buffer.from(JSON.stringify({iss:config.issuer,aud:config.audience,sub,iat:epoch,exp:epoch+300,...claims})).toString('base64url');return 'Bearer '+a+'.'+b+'.'+sign('RSA-SHA256',Buffer.from(a+'.'+b),identity.privateKey).toString('base64url')}
function fixture(maxRecords=1000){
 let time=now,revoked=false,active=true;const gateway=createAuthenticatedCollaborationLab({environment:'synthetic_lab',identityConfig:config,receiptKeys:Object.entries(destinationKeys).map(([destination,k])=>({...jwk(k,'receipt-'+destination),destination})),clock:()=>time,maxRecords,lookupGrant:s=>s.actorId!==actor||s.farmId!==farm?null:{...s,active,allowedDestinations:Object.keys(collaborationActions),consent:{...s,id:'consent-'+s.destination,action:collaborationActions[s.destination],granted:true,revoked,grantedAt:'2026-12-10T00:00:00.000Z',expiresAt:'2026-12-11T00:10:00.000Z'}}});
 return {gateway,setTime:x=>{time=x},revoke:()=>{revoked=true},deactivate:()=>{active=false}};
}
const request=(destination='jobly',id='r')=>({id,farmId:farm,destination,resourceId:'resource'});
const signed=(p,r,changes={},signer=r.destination)=>{const receipt={...p.envelope,status:'fixture_received',envelopeDigest:p.digest,issuedAt:now,...changes};return {...r,receipt,kid:'receipt-'+r.destination,signature:sign('RSA-SHA256',receiptBytes(receipt),destinationKeys[signer].privateKey).toString('base64url')}};
test('V11 five laboratory referrals use real RSA identity and destination-specific signed receipts; no remote effects',()=>{const {gateway:g}=fixture();for(const destination of Object.keys(collaborationActions)){const r=request(destination,'r-'+destination),p=g.prepare(token(),r);assert.equal(p.ok,true);assert.equal(p.envelope.action,collaborationActions[destination]);assert.equal(g.prepare(token(),r).duplicate,true);const q=signed(p,r),a=g.acknowledge(token(),q);assert.equal(a.ok,true);assert.equal(a.state,'signed_fixture_matched');for(const k of ['remoteEffect','remoteConfirmed','paymentConfirmed','accessGranted'])assert.equal(a[k],false);assert.equal(g.acknowledge(token(),q).duplicate,true);}});
test('V11 deny token forgery, cross-farm/actor, privilege injection, expiry, and altered request',()=>{const {gateway:g}=fixture();const r=request();for(const [h,x] of [[token(other),r],[token(actor,{aud:'wrong'}),r],[token(actor,{iat:epoch-600,exp:epoch-1}),r],[token(),{...r,farmId:'wrong'}],[token(),{...r,role:'administrator'}],['Bearer broken',r]])assert.equal(g.prepare(h,x).ok,false);assert.equal(g.prepare(token(),r).ok,true);assert.equal(g.prepare(token(),{...r,resourceId:'other'}).reason,'IDEMPOTENCY_CONFLICT');});
test('V11 reject wrong destination signature, tampering, replay across scope, revocation and expired identity',()=>{const f=fixture(),g=f.gateway,r=request(),p=g.prepare(token(),r),q=signed(p,r);assert.equal(g.acknowledge(token(),signed(p,r,{},'cotiz')).ok,false);assert.equal(g.acknowledge(token(),{...q,receipt:{...q.receipt,issuedAt:'2026-12-11T00:00:00.001Z'}}).ok,false);assert.equal(g.acknowledge(token(),signed(p,r,{status:'paid'})).ok,false);assert.equal(g.acknowledge(token(other),q).ok,false);assert.equal(g.acknowledge(token(),{...q,farmId:'other'}).ok,false);assert.equal(g.acknowledge(token(),q).ok,true);f.revoke();assert.equal(g.acknowledge(token(),q).ok,false);assert.equal(g.prepare(token(),r).ok,false);const expired=fixture(),p2=expired.gateway.prepare(token(),r);expired.setTime('2026-12-11T00:05:00.000Z');assert.equal(expired.gateway.acknowledge(token(),signed(p2,r)).ok,false);});
test('V11 fail closed without active membership, bounded lab journal, no production mode',()=>{const f=fixture(1),g=f.gateway,r=request();assert.equal(g.prepare(token(),r).ok,true);assert.equal(g.prepare(token(),request('cotiz','new')).reason,'LAB_RECORD_LIMIT');f.deactivate();assert.equal(g.prepare(token(),r).ok,false);assert.throws(()=>createAuthenticatedCollaborationLab({environment:'production'}));});

test('V11 durable laboratory grants, revocation, receipt idempotency and recovery across SQLite reopen',()=>{
 const dir=mkdtempSync(join(tmpdir(),'agricolte-v11-'));const path=join(dir,'lab.sqlite');const options={path,environment:'synthetic_lab',identityConfig:config,receiptKeys:Object.entries(destinationKeys).map(([destination,k])=>({...jwk(k,'receipt-'+destination),destination})),clock:()=>now};let lab;
 try{
  lab=openPersistentCollaborationLab(options);const receipts=[];
  for(const destination of Object.keys(collaborationActions)){
   const r=request(destination,'durable-'+destination),s={organizationId:org,actorId:actor,farmId:farm,destination,resourceId:r.resourceId};const consent={...s,id:'grant-'+destination,action:collaborationActions[destination],granted:true,revoked:false,grantedAt:'2026-12-10T00:00:00.000Z',expiresAt:'2026-12-11T00:10:00.000Z'};
   assert.equal(lab.gateway.prepare(token(),r).ok,false);assert.throws(()=>lab.provisionGrant(s,{expectedVersion:0,active:true,consent:{...consent,actorId:other}}));
   assert.equal(lab.provisionGrant(s,{expectedVersion:0,active:true,consent}),1);assert.throws(()=>lab.provisionGrant(s,{expectedVersion:0,active:true,consent}));
   const p=lab.gateway.prepare(token(),r);assert.equal(p.ok,true);receipts.push({r,s,q:signed(p,r)});
  }
  lab.close();lab=openPersistentCollaborationLab(options);
  for(const {r,q} of receipts){assert.equal(lab.gateway.prepare(token(),r).duplicate,true);assert.equal(lab.gateway.acknowledge(token(),q).duplicate,false)}
  lab.close();lab=openPersistentCollaborationLab(options);
  for(const {r,s,q} of receipts){assert.equal(lab.gateway.acknowledge(token(),q).duplicate,true);assert.throws(()=>lab.revokeGrant(s,0));assert.equal(lab.revokeGrant(s,1),2);assert.equal(lab.gateway.acknowledge(token(),q).ok,false);assert.equal(lab.gateway.prepare(token(),r).ok,false)}
  lab.close();lab=openPersistentCollaborationLab(options);
  for(const {r,q} of receipts){assert.equal(lab.gateway.prepare(token(),r).ok,false);assert.equal(lab.gateway.acknowledge(token(),q).ok,false)}
 }finally{lab?.close();rmSync(dir,{recursive:true,force:true})}
});
test('V11 durable laboratory rejects production and database closure never grants access',()=>{
 const dir=mkdtempSync(join(tmpdir(),'agricolte-v11-'));let lab;
 try{const opts={path:join(dir,'lab.sqlite'),identityConfig:config,receiptKeys:[],clock:()=>now};assert.throws(()=>openPersistentCollaborationLab({...opts,environment:'production'}));lab=openPersistentCollaborationLab({...opts,environment:'synthetic_lab'});lab.close();const denied=lab.gateway.prepare(token(),request());assert.equal(denied.ok,false);assert.equal(denied.accessGranted,false);lab=null}
 finally{lab?.close();rmSync(dir,{recursive:true,force:true})}
});

import {startCollaborationHttpLab} from '../../../kultiva/backend-candidate/collaboration-http-lab.mjs';
test('V11 isolated HTTP end-to-end five signed referrals, deny missing auth and wrong signature',async()=>{
 const {gateway}=fixture(),server=await startCollaborationHttpLab({gateway,environment:'synthetic_lab'});
 try{const post=async(path,data,authorization=token())=>{const r=await fetch(server.url+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:authorization},body:JSON.stringify(data)});return {status:r.status,body:await r.json()}};
 for(const destination of Object.keys(collaborationActions)){const r=request(destination,'http-'+destination),p=await post('/v11/prepare',r);assert.equal(p.status,200);assert.equal(p.body.remoteEffect,false);const q=signed(p.body,r);assert.equal((await post('/v11/acknowledge',{...q,signature:'bad'})).status,403);const ack=await post('/v11/acknowledge',q);assert.equal(ack.status,200);assert.equal(ack.body.accessGranted,false);assert.equal((await post('/v11/acknowledge',q)).body.duplicate,true)}
 assert.equal((await post('/v11/prepare',request(),'Bearer invalid')).status,403);assert.equal((await fetch(server.url+'/v11/prepare')).status,404);
 }finally{await server.close()}
});
