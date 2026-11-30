import assert from 'node:assert/strict';
import {randomUUID,generateKeyPairSync} from 'node:crypto';
import pg from 'pg';
const {Pool} = pg;
import {PgDraw,signRegistration} from './pg-store.mjs';
import {signMessage,makeManifest,commitment,roundTime,signApproval,signContest,signResolution,sha} from './protocol.mjs';
import {historicalBeacon as beacon} from './historical-beacon.mjs';
const api=process.env.API_URL,anon=process.env.ANON_KEY,dbUrl=process.env.DB_URL;
assert.match(dbUrl,/^postgresql:\/\/[^@]+@(127\.0\.0\.1|localhost):/);
assert.match(api,/^http:\/\/(127\.0\.0\.1|localhost):/);
const pool=new Pool({connectionString:dbUrl});
const test=new PgDraw(pool,{apiUrl:api,anonKey:anon});
const q=async(sql,args=[]) => (await pool.query(sql,args)).rows;
async function account(n){
 const r=await fetch(api+'/functions/v1/cotiz-b1',{method:'POST',headers:{'Content-Type':'application/json',apikey:anon},body:JSON.stringify({action:'register',request_id:randomUUID(),payload:{phone:'+237000000'+n,password:'Cotiz-draw-lab-only-123!',name:'Synthetic DRAW '+n,device_id:randomUUID(),device_label:'Draw lab',accept_terms:true,terms_version:'fixture-b1'}})});
 assert.equal(r.status,200,'registration failed');const token=(await r.json()).access_token;
 const actor=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).sub,k=generateKeyPairSync('ed25519');
 return {actor,token,key:k.privateKey,publicKey:k.publicKey.export({type:'spki',format:'pem'})};
}
try{
 const [a,b,c,foreign]=await Promise.all([721,722,723,724].map(account));
 await q('update public.cz_b1_profiles set verified=true,phone_verified=true,organizer=(id=$1) where id=any($2::uuid[])',[a.actor,[a.actor,b.actor,c.actor,foreign.actor]]);
 const group=randomUUID();
 await q("insert into public.cz_b1_groups(id,creator,dossier,state) values($1,$2,$3,'active')",[group,a.actor,JSON.stringify({name:'Synthetic Draw',capacity_max:4,visibility:'private',beneficiary_method:'random'})]);
 for(const x of [a,b,c])await q('insert into public.cz_b1_memberships(group_id,member_id,active) values($1,$2,true)',[group,x.actor]);
 await q("insert into public.cz_b1_mandates(group_id,member_id,role,state) values($1,$2,'controller','pending')",[group,b.actor]);
 await q("update public.cz_b1_mandates set state='accepted' where group_id=$1 and member_id=$2",[group,b.actor]);
 async function cycle(){
  const id=randomUUID();await q("insert into public.cz_b2_cycles(id,group_id,label,mode,state,rules_version,unit_xaf,due) select $1,id,'Draw fixture','random','draft',version,500,'2027-01-01' from public.cz_b1_groups where id=$2",[id,group]);
  for(const [x,n] of [[a,2],[b,1],[c,1]])await q('insert into public.cz_b2_parts(cycle_id,member_id,parts) values($1,$2,$3)',[id,x.actor,n]);return id;
 }
 async function register(id,x){return test.run(x.token,'register_key',group,id,{publicKey:x.publicKey,signature:signRegistration(group,id,x.actor,x.publicKey,x.key)})}
 const live=await cycle();
 // Exhaustive endpoint inventory: every exposed DRAW action must refuse foreign and anonymous identities.
 const actions=['status','register_key','freeze','approve','participate','receipt','recover_request','recover_approve','continuity_request','continuity_vote','proposed_turns','publish_official','timestamp_request','timestamp_submit','finalize','certificate','verify','export','contest','resolve'];
 let denied=0;
 for(const action of actions){
  for(const token of [foreign.token,'invalid-token']){
   await assert.rejects(test.run(token,action,group,live,{}));denied++;
  }
 }
 // All post-freeze operations are refused before registration/freeze.
 for(const action of actions.filter(x=>!['status','register_key','freeze'].includes(x))){
  await assert.rejects(test.run(a.token,action,group,live,{}));denied++;
 }
 assert.equal((await q('select count(*)::int n from public.cz_draw_events where cycle_id=$1',[live]))[0].n,0);
 console.log('COTIZ_DRAW_ENDPOINT_FOREIGN_ANONYMOUS_PRE_FREEZE_REFUSALS_PASS',denied);
 await assert.rejects(test.run(foreign.token,'status',group,live));
 await assert.rejects(test.run(a.token,'freeze',group,live));
 await assert.rejects(test.run(a.token,'register_key',group,live,{publicKey:a.publicKey,signature:'0'.repeat(128)}));
 const aa=await register(live,a),bb=await register(live,b);await register(live,c);
 await assert.rejects(test.run(c.token,'freeze',group,live));
 const frozen=await test.run(a.token,'freeze',group,live);assert.equal(frozen.manifest.entries.length,4);
 assert.equal(frozen.trust.organizer.id,aa.alias);assert.equal(frozen.trust.controller.id,bb.alias);
 assert.deepEqual(await test.run(a.token,'freeze',group,live),frozen);
 await assert.rejects(q('update public.cz_b2_parts set parts=3 where cycle_id=$1 and member_id=$2',[live,a.actor]));
 await assert.rejects(test.run(b.token,'approve',group,live,{approval:signApproval(frozen.manifest,'controller',bb.alias,Date.now(),b.key)}));
 const oa=signApproval(frozen.manifest,'organizer',aa.alias,Date.now(),a.key);
 await assert.rejects(test.run(c.token,'approve',group,live,{approval:oa}));
 await test.run(a.token,'approve',group,live,{approval:oa});
 const ca=signApproval(frozen.manifest,'controller',bb.alias,Date.now(),b.key);
 await test.run(b.token,'approve',group,live,{approval:ca});
 assert.equal((await test.run(c.token,'receipt',group,live)).commitment,frozen.commitment);
 await assert.rejects(test.run(c.token,'finalize',group,live,{beacon}));
 // Changes to actual group rules block a new state transition even after approvals.
 await q('update public.cz_b1_groups set version=version+1 where id=$1',[group]);
 await assert.rejects(test.run(c.token,'finalize',group,live,{beacon}));
 await q('update public.cz_b1_groups set version=version-1 where id=$1',[group]);
 const acl=(await q("select has_table_privilege('anon','public.cz_draw_events','SELECT') a,has_table_privilege('authenticated','public.cz_draw_events','SELECT') b,has_table_privilege('service_role','public.cz_draw_events','UPDATE') u,has_table_privilege('service_role','public.cz_draw_events','DELETE') d,has_table_privilege('service_role','public.cz_draw_events','INSERT') i"))[0];assert.deepEqual(acl,{a:false,b:false,u:false,d:false,i:true});
 // Historic public beacon test: privileged fixture seeds the prior commitment only in the disposable lab.
 // The live route never accepts a client clock or externally supplied roster.
 const original=await test.run(c.token,'status',group,live),alias=original.alias;
 const replacement=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),replacementPem=replacement.publicKey.export({type:'spki',format:'pem'});
 const fp=sha(replacement.publicKey.export({type:'spki',format:'der'}));
 const rm=kind=>Buffer.from(JSON.stringify(['COTIZ-DRAW-v1',kind,group,live,frozen.commitment,alias,fp]));
 const req={publicKey:replacementPem,signature:signMessage(replacement.privateKey,rm('RECOVER_REQUEST')).toString('hex')};
 await assert.rejects(test.run(a.token,'recover_request',group,live,req));
 await assert.rejects(test.run(b.token,'recover_request',group,live,req));
 await assert.rejects(test.run(c.token,'recover_request',group,live,{...req,signature:'0'.repeat(128)}));
 const [request1,request2]=await Promise.all([test.run(c.token,'recover_request',group,live,req),test.run(c.token,'recover_request',group,live,req)]);
 assert.deepEqual(request1,request2);
 const another=generateKeyPairSync('ed25519'),anotherPem=another.publicKey.export({type:'spki',format:'pem'}),anotherFp=sha(another.publicKey.export({type:'spki',format:'der'}));
 await assert.rejects(test.run(c.token,'recover_request',group,live,{publicKey:anotherPem,signature:signMessage(another.privateKey,Buffer.from(JSON.stringify(['COTIZ-DRAW-v1','RECOVER_REQUEST',group,live,frozen.commitment,alias,anotherFp]))).toString('hex')}));
 await assert.rejects(test.run(b.token,'recover_approve',group,live,{role:'organizer',alias,signature:signMessage(b.key,rm('RECOVER_ORGANIZER')).toString('hex')}));
 await assert.rejects(test.run(a.token,'timestamp_request',group,live));
 await assert.rejects(test.run(a.token,'timestamp_submit',group,live,{response:'AAAA'}));
 await assert.rejects(test.run(c.token,'recover_approve',group,live,{role:'organizer',alias,signature:req.signature}));
 const approveRecovery=(x,role)=>test.run(x.token,'recover_approve',group,live,{role,alias,signature:signMessage(x.key,rm('RECOVER_'+role.toUpperCase())).toString('hex')});
 await approveRecovery(a,'organizer');
 const participation=key=>{const at=Date.now();return {actor:alias,commitment:frozen.commitment,at,signature:signMessage(key,Buffer.from(JSON.stringify(['COTIZ-DRAW-v1','PARTICIPATE',frozen.commitment,alias,at]))).toString('hex')}};
 await assert.rejects(test.run(c.token,'participate',group,live,{participation:participation(replacement.privateKey)}));
 await approveRecovery(b,'controller');
 await assert.rejects(test.run(c.token,'participate',group,live,{participation:participation(c.key)}));
 const ack=participation(replacement.privateKey);
 const [ack1,ack2]=await Promise.all([test.run(c.token,'participate',group,live,{participation:ack}),test.run(c.token,'participate',group,live,{participation:ack})]);assert.deepEqual(ack1,ack2);
 await assert.rejects(test.run(c.token,'participate',group,live,{participation:{...ack,commitment:'0'.repeat(64)}}));
 await assert.rejects(test.run(a.token,'participate',group,live,{participation:ack}));
 assert.equal((await q("select count(*)::int n from public.cz_draw_events where cycle_id=$1 and event_key='recovery_granted:'||$2",[live,alias]))[0].n,1);
 const after=await test.run(c.token,'status',group,live);assert.equal(after.frozen.commitment,original.frozen.commitment);assert.equal(after.acknowledgements.length,1);
 assert.equal(after.recovery[0].granted.fingerprint,fp);
 console.log('COTIZ_DRAW_RECOVERY_DUAL_APPROVAL_FROZEN_KEYS_UNCHANGED_PASS');
 const historical=await cycle(),ha=await register(historical,a),hb=await register(historical,b),hc=await register(historical,c);
 const snap=await test.run(a.token,'snapshot',group,historical),at=roundTime(beacon.round)-600000;
 const m=makeManifest(snap.input,at,snap.trust),f={manifest:m,trust:snap.trust,commitment:commitment(m)};
 for(const [key,actor,data] of [['freeze',a.actor,f],['organizer',a.actor,signApproval(m,'organizer',ha.alias,at,a.key)],['controller',b.actor,signApproval(m,'controller',hb.alias,at,b.key)]])await q('insert into public.cz_draw_events(cycle_id,event_key,actor,data) values($1,$2,$3,$4)',[historical,key,actor,JSON.stringify(data)]);
 await assert.rejects(test.run(foreign.token,'finalize',group,historical,{beacon}));
 await assert.rejects(test.run(c.token,'finalize',group,historical,{beacon:{...beacon,randomness:'0'.repeat(64)}}));
 const [result,replay]=await Promise.all([test.run(c.token,'finalize',group,historical,{beacon}),test.run(b.token,'finalize',group,historical,{beacon})]);assert.deepEqual(result,replay);
 await assert.rejects(test.run(c.token,'proposed_turns',group,historical));const projected=await test.run(a.token,'proposed_turns',group,historical);assert.equal(projected.turns.length,4);assert.equal(projected.official,false);await assert.rejects(test.run(a.token,'publish_official',group,historical),/ROLE_FORBIDDEN/);await assert.rejects(test.run(b.token,'publish_official',group,historical),/OFFICIAL_TIMESTAMP_REQUIRED/);await assert.rejects(test.run(b.token,'publish_official',group,historical,{official:true}),/INVALID_REQUEST/);await assert.rejects(q('insert into public.cz_b2_turns(cycle_id,position,member_id,part_no) values($1,1,$2,1)',[historical,a.actor]),/official draw publication required/);assert.deepEqual(projected.turns.map(x=>x.position),[1,2,3,4]);assert.equal(new Set(projected.turns.map(x=>x.member_id+':'+x.part_no)).size,4);
 assert.equal(result.order.length,4);assert.equal((await test.run(a.token,'verify',group,historical,{retainedCommitment:f.commitment})).cryptographicResultVerified,true);
 const docs=await test.run(c.token,'export',group,historical,{retainedCommitment:f.commitment});assert.equal(docs.length,4);assert.equal(Buffer.from(docs[3].data,'base64').subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.match(Buffer.from(docs[1].data,'base64').toString(),/^%PDF/);
 const dispute=signContest(m,hc.alias,'RESULT',sha('synthetic evidence'),Date.now(),c.key);
 await assert.rejects(test.run(a.token,'contest',group,historical,{contest:dispute}));
 await test.run(c.token,'contest',group,historical,{contest:dispute});
 const resolution=signResolution(m,dispute,hb.alias,'UPHELD_MANUAL_REVIEW',sha('synthetic note'),Date.now(),b.key);
 await assert.rejects(test.run(a.token,'resolve',group,historical,{member:hc.alias,resolution}));
 await test.run(b.token,'resolve',group,historical,{member:hc.alias,resolution});
 assert.equal((await test.run(c.token,'status',group,historical)).disputes[0].resolution.decision,'UPHELD_MANUAL_REVIEW');
 assert.deepEqual(await test.run(c.token,'certificate',group,historical),result);
 const persisted=(await q('select count(*)::int n from public.cz_draw_events where cycle_id=$1',[historical]))[0].n;
 await assert.rejects(test.run(c.token,'recover_request',group,historical,req));
 await assert.rejects(test.run(c.token,'participate',group,historical,{participation:ack}));
 await assert.rejects(test.run(c.token,'verify',group,historical,{retainedCommitment:'0'.repeat(64)}));
 await assert.rejects(test.run(c.token,'contest',group,historical,{contest:{...dispute,code:'OTHER'}}));
 await assert.rejects(test.run(b.token,'resolve',group,historical,{member:hc.alias,resolution:{...resolution,decision:'REJECTED'}}));
 assert.deepEqual(await test.run(c.token,'contest',group,historical,{contest:dispute}),dispute);
 assert.deepEqual(await test.run(b.token,'resolve',group,historical,{member:hc.alias,resolution}),resolution);
 assert.deepEqual(await test.run(b.token,'finalize',group,historical,{beacon}),result);
 assert.equal((await q('select count(*)::int n from public.cz_draw_events where cycle_id=$1',[historical]))[0].n,persisted);
 console.log('COTIZ_DRAW_RECOVERY_CONCURRENT_REPLAY_RESULT_IMMUTABILITY_PASS');
 assert.equal((await q('select count(*)::int n from public.cz_b2_turns where cycle_id=$1',[historical]))[0].n,0);
 // Separate synthetic cycle for continuity of controller and contestation after loss.
 const {runContinuityRecipe}=await import('./continuity.test.mjs');
 await runContinuityRecipe({q,test,group,cycle,register,a,b,c,foreign,beacon});
 // Qualification of official publication with synthetic independent-review key,
 // external timestamp, actual future beacon, and isolated database only.
 const {runOfficialPublicationRecipe}=await import('./official-publish.test.mjs');
 await runOfficialPublicationRecipe({pool,q,api,anon,test,group,cycle,register,a,b,c,foreign});
 await q('update public.cz_b1_devices set revoked_at=now() where member_id=$1',[c.actor]);
 await assert.rejects(test.run(c.token,'certificate',group,historical));
 console.log('COTIZ_DRAW_DB_REAL_AUTH_RLS_FREEZE_APPROVAL_PASS');
 console.log('COTIZ_DRAW_DB_HISTORICAL_BLS_CONCURRENT_FINALIZE_PDF_CONTEST_PASS');
}finally{await pool.end()}
