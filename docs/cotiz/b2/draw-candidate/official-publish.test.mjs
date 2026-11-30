// Real PostgreSQL + real future drand + external TSA, entirely synthetic accounts.
// A generated review key tests the mechanism only, not actual independent review.
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {PgDraw} from './pg-store.mjs';
import {signApproval,signContest,signResolution,roundTime,sha,fetchFixedBeacon} from './protocol.mjs';
import {officialReleaseDigest,reviewMessage} from './official-release.mjs';
import {externalTsa} from './external-tsa-fixture.mjs';
export async function runOfficialPublicationRecipe({pool,q,api,anon,test,group,cycle,register,a,b,c,foreign}){
 assert.equal(process.env.GITHUB_ACTIONS,'true');assert.match(api,/^http:\/\/(localhost|127\.0\.0\.1):/);
 const id=await cycle(),aa=await register(id,a),bb=await register(id,b),cc=await register(id,c);
 const f=await test.run(a.token,'freeze',group,id),m=f.manifest;
 for(const [role,x,alias] of [['organizer',a,aa.alias],['controller',b,bb.alias]])await test.run(x.token,'approve',group,id,{approval:signApproval(m,role,alias,Date.now(),x.key)});
 const receipt=await test.run(c.token,'receipt',group,id);
 const {ca,stamp,der}=await externalTsa(receipt,f.trust);
 const k=generateKeyPairSync('ed25519'),now=Date.now();
 const review={releaseDigest:await officialReleaseDigest(),tsaFingerprint:sha(ca),origin:'https://draw.example.invalid',reportDigest:sha('SYNTHETIC REVIEW NOT INDEPENDENT'),validFrom:now-1000,validUntil:now+3600000,requirements:['independent-timestamp','key-recovery','post-loss-contestation','official-turns','https-and-restoration','independent-review']};
 review.signature=sign(null,reviewMessage(review),k.privateKey).toString('hex');
 const config={review,reviewerPublicKey:k.publicKey.export({type:'spki',format:'pem'}),origin:review.origin};
 const gate=new PgDraw(pool,{apiUrl:api,anonKey:anon,timestampTrust:ca,officialRelease:config});
 const noReview=new PgDraw(pool,{apiUrl:api,anonKey:anon,timestampTrust:ca});
 await assert.rejects(gate.run(b.token,'timestamp_submit',group,id,{response:'AAAA'}));
 assert.deepEqual(await gate.run(b.token,'timestamp_submit',group,id,{response:der.toString('base64')}),stamp);
 await assert.rejects(gate.run(b.token,'finalize',group,id));
 await assert.rejects(gate.run(b.token,'publish_official',group,id),/NO_RESULT/);
 assert.ok(stamp.at<roundTime(m.round)-60000);
 console.log('COTIZ_DRAW_OFFICIAL_FIXTURE_COMMITTED',m.round,f.commitment);
 await sleep(Math.max(0,roundTime(m.round)-Date.now()+5000));
 let beacon,last;for(let n=0;n<8;n++){try{beacon=await fetchFixedBeacon(m.round);break}catch(e){last=e;await sleep(5000)}}if(!beacon)throw last;
 const proof=await gate.run(b.token,'finalize',group,id,{beacon});
 await assert.rejects(noReview.run(b.token,'publish_official',group,id),/OFFICIAL_REVIEW_REQUIRED/);
 for(const x of [a,c,foreign])await assert.rejects(gate.run(x.token,'publish_official',group,id));
 const dispute=signContest(m,cc.alias,'RESULT',sha('synthetic dispute'),Date.now(),c.key);
 await gate.run(c.token,'contest',group,id,{contest:dispute});
 await assert.rejects(gate.run(b.token,'publish_official',group,id),/OFFICIAL_DISPUTE_PENDING/);
 await gate.run(b.token,'resolve',group,id,{member:cc.alias,resolution:signResolution(m,dispute,bb.alias,'REJECTED',sha('synthetic independent decision'),Date.now(),b.key)});
 const before=await q('select count(*)::int n from public.cz_b2_turns where cycle_id=$1',[id]);assert.equal(before[0].n,0);
 const [p1,p2]=await Promise.all([gate.run(b.token,'publish_official',group,id),gate.run(b.token,'publish_official',group,id)]);
 assert.deepEqual(p1,p2);assert.equal(p1.official,true);assert.equal(p1.financialActivity,false);
 assert.equal(p1.commitment,f.commitment);assert.equal(p1.turns.length,proof.order.length);
 const rows=await q('select position,member_id,part_no from public.cz_b2_turns where cycle_id=$1 order by position',[id]);assert.deepEqual(rows,p1.turns);
 assert.equal((await q("select count(*)::int n from public.cz_draw_events where cycle_id=$1 and event_key='official_publication'",[id]))[0].n,1);
 await assert.rejects(q('update public.cz_b2_turns set position=100 where cycle_id=$1 and position=1',[id]),/official draw order immutable/);
 await assert.rejects(q('delete from public.cz_b2_turns where cycle_id=$1 and position=1',[id]),/official draw order immutable/);
 const status=await gate.run(c.token,'status',group,id);assert.equal(status.official,true);
 assert.equal((await q('select state from public.cz_b2_cycles where id=$1',[id]))[0].state,'draft');
 console.log('COTIZ_DRAW_OFFICIAL_PUBLICATION_ATOMIC_CONCURRENT_IMMUTABLE_FIXTURE_PASS',id,p1.commitment);
}
