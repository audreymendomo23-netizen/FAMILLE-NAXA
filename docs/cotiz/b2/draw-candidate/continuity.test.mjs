import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {signMessage,makeManifest,commitment,roundTime,signApproval,signContest,signResolution,sha} from './protocol.mjs';
export async function runContinuityRecipe({q,test,group,cycle,register,a,b,c,foreign,beacon}){
 // Separate cycles: recovered witnesses may not authorize another recovery.
 for(const who of [b,c]){
  const id=await cycle(),aliases=new Map();
  for(const x of [a,b,c])aliases.set(x,(await register(id,x)).alias);
  const snap=await test.run(a.token,'snapshot',group,id),at=roundTime(beacon.round)-600000;
  const m=makeManifest(snap.input,at,snap.trust),f={manifest:m,trust:snap.trust,commitment:commitment(m)};
  for(const [key,actor,data] of [['freeze',a.actor,f],['organizer',a.actor,signApproval(m,'organizer',aliases.get(a),at,a.key)],['controller',b.actor,signApproval(m,'controller',aliases.get(b),at,b.key)]])await q('insert into public.cz_draw_events(cycle_id,event_key,actor,data) values($1,$2,$3,$4)',[id,key,actor,JSON.stringify(data)]);
  const original=await test.run(b.token,'finalize',group,id,{beacon});
  const replacement=generateKeyPairSync('ed25519'),pem=replacement.publicKey.export({type:'spki',format:'pem'}),fp=sha(replacement.publicKey.export({type:'spki',format:'der'})),alias=aliases.get(who);
  const msg=(kind,witness='')=>Buffer.from(JSON.stringify(['COTIZ-DRAW-v1',kind,group,id,f.commitment,alias,fp,witness]));
  const payload={publicKey:pem,signature:signMessage(replacement.privateKey,msg('CONTINUITY_REQUEST')).toString('hex')};
  await assert.rejects(test.run(foreign.token,'continuity_request',group,id,payload));
  await test.run(who.token,'continuity_request',group,id,payload);
  const vote=x=>({alias,signature:signMessage(x.key,msg('CONTINUITY_WITNESS',aliases.get(x))).toString('hex')});
  await assert.rejects(test.run(who.token,'continuity_vote',group,id,vote(who)));
  const witnesses=[a,b,c].filter(x=>x!==who);
  await test.run(witnesses[0].token,'continuity_vote',group,id,vote(witnesses[0]));
  assert.equal((await test.run(who.token,'status',group,id)).continuity.find(x=>x.request.alias===alias).granted,null);
  await test.run(witnesses[1].token,'continuity_vote',group,id,vote(witnesses[1]));
  const grant=(await test.run(who.token,'status',group,id)).continuity.find(x=>x.request.alias===alias).granted;assert.equal(grant.fingerprint,fp);
  const time=Date.now(),dispute=signContest(m,aliases.get(c),'RESULT',sha('synthetic continuity evidence'),time,who===c?replacement.privateKey:c.key);
  if(who===c)await assert.rejects(test.run(c.token,'contest',group,id,{contest:signContest(m,alias,'RESULT',sha('old revoked key'),time,c.key)}));
  await test.run(c.token,'contest',group,id,{contest:dispute});
  const resolution=signResolution(m,dispute,aliases.get(b),'REJECTED',sha('synthetic continuity resolution'),Date.now(),who===b?replacement.privateKey:b.key);
  if(who===b)await assert.rejects(test.run(b.token,'resolve',group,id,{member:aliases.get(c),resolution:signResolution(m,dispute,alias,'REJECTED',sha('old revoked key'),Date.now(),b.key)}));
  await test.run(b.token,'resolve',group,id,{member:aliases.get(c),resolution});
  assert.deepEqual(await test.run(c.token,'certificate',group,id),original);
  assert.deepEqual(await test.run(who.token,'receipt',group,id),original.receipt);
 }
 console.log('COTIZ_DRAW_CONTINUITY_CONTROLLER_AND_POST_LOSS_CONTEST_PASS');
}
