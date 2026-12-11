import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,createHash} from 'node:crypto';
import {createDuoTaskDelivery,runDuoScheduledTasks} from '../packages/core-web/src/operations/duo-task-delivery-postgres.mjs';
import {createRequire} from 'node:module';
import {createDuoTaskPostgres} from '../packages/core-web/src/operations/duo-task-postgres.mjs';
import {createDuoTaskReferenceProvider,createDuoVerifiedBusinessReader} from '../packages/core-web/src/operations/duo-task-reference-provider.mjs';
const {Pool}=createRequire(import.meta.url)('pg');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const pool=new Pool({connectionString:process.env.DATABASE_URL});
const schema='duo_tasks_candidate.';
test.after(()=>pool.end());
for(const [appId,kind,leadRole,staffRole,offset] of [['naxa-hotel','cleaning','manager','housekeeping',1],['campus237','lesson_recovery','director','teacher',10]]){
 test(appId+' serializable ledger, source and staff providers, concurrency, completion and RLS',async()=>{
 const scope={appId,organizationId:id(offset),siteId:id(offset+1)},k=[appId,scope.organizationId,scope.siteId],lead=id(40),staff=id(41),source=id(42),proof=id(43),device=id(44);
 const permission=appId==='naxa-hotel'?'hotel.tasks.read':'campus.tasks.read';let now=100;
 const access=(userId,role)=>({scope,session:{userId,deviceId:device,expiresAt:1000},eligible:new Map([[permission,{roles:[role]}]])});
 let revoked=false;const authorize=async(db,a)=>revoked?null:{userId:a.session.userId,deviceId:device,roles:a.eligible.get(permission).roles,expiresAt:1000};
 const records=new Map();let version=0;
 const read=async(db,{kind,id})=>records.get(kind+':'+id);
 const provider=createDuoTaskReferenceProvider({pool,readVerifiedReference:createDuoVerifiedBusinessReader({readHotel:read,readCampus:read,readStaff:read,readEvidence:read})});
 const write=async(kind,id,body)=>{records.set(kind+':'+id,{...scope,id,...body,committed:true,sourceVersion:++version});assert.equal((await provider.publish({scope,kind,id})).status,'committed');assert.equal((await provider.publish({scope,kind,id})).replayed,true)};

 await write('source',source,{verified:true,state:'requires_action',kind,dueAt:120});
 await write('staff',staff,{verified:true,active:true,role:staffRole});
 const bad=id(49);records.set('source:'+bad,{...scope,siteId:id(999),id:bad,committed:true,verified:true,sourceVersion:1,kind,state:'requires_action',dueAt:120});assert.equal((await provider.publish({scope,kind:'source',id:bad})).status,'rejected');
 let service=createDuoTaskPostgres({pool,authorize,clock:()=>now});const L=access(lead,leadRole),S=access(staff,staffRole);
 const cycle={businessDate:'2026-12-11',slot:'morning',enqueueNotice:async n=>({status:'queued',dedupeKey:n.dedupeKey})};
 const imports=await Promise.all([service.cycle(L,cycle),service.cycle(L,cycle)]);assert.equal(imports.reduce((a,b)=>a+b.ingested,0),1);
 const t=(await service.list(L)).rows[0];assert.equal(t.kind,kind);assert.deepEqual(t.options,[{action:'assign',referenceId:staff}]);
 const assign={taskId:t.id,eventId:id(45),action:'assign',expectedVersion:0,referenceId:staff};
 const race=await Promise.all([service.execute(L,assign),service.execute(L,{...assign,eventId:id(46)})]);assert.equal(race.filter(x=>x.status==='committed').length,1);
 service=createDuoTaskPostgres({pool,authorize,clock:()=>now});assert.equal((await service.dashboard(S)).metrics.assigned,1);
 await write('staff',staff,{verified:true,active:false,role:staffRole});assert.equal((await service.list(S)).status,'rejected');
 await write('staff',staff,{verified:true,active:true,role:staffRole});
 now=130;
 const secret=Buffer.alloc(32,17);let sent=0,validAck=false;
 const delivery=createDuoTaskDelivery({pool,endpoint:'https://fixture.invalid/notify',secret,clock:()=>now,fetchImpl:async(url,init)=>{sent++;const b=JSON.parse(init.body);assert.equal(b.recipientRef,staff);assert.equal(init.headers['x-duo-signature'],createHmac('sha256',secret).update(init.body).digest('hex'));assert.ok(!init.body.includes(t.id));const raw=JSON.stringify({idempotencyKey:b.idempotencyKey,status:'delivered',receiptRef:'fixture-receipt'});return new Response(raw,{headers:{'x-duo-signature':validAck?createHmac('sha256',secret).update(raw).digest('hex'):'0'.repeat(64)}})}});
 const scheduled=await runDuoScheduledTasks({service,delivery,listAccess:()=>[L],businessDate:'2026-12-11',slot:'morning'});assert.equal(scheduled[0].cycle.handedOff,1);assert.equal(scheduled[0].handoff.results[0].deliveryConfirmed,false);assert.equal(sent,1);
 validAck=true;const retried=await delivery.drain(scope);assert.equal(retried.results[0].deliveryConfirmed,true);assert.equal(retried.results[0].humanReadConfirmed,false);assert.equal(sent,2);assert.equal((await delivery.drain(scope)).results.length,0);
 await write('source',source,{verified:true,state:'withdrawn',kind,dueAt:120});
 assert.equal((await service.list(S)).rows[0].options.length,0);
 assert.equal((await service.execute(S,{taskId:t.id,eventId:id(57),action:'start',expectedVersion:1})).reason,'SOURCE_WITHDRAWN');
 assert.equal((await service.cycle(L,cycle)).handedOff,0);
 await write('source',source,{verified:true,state:'requires_action',kind,dueAt:120});


 assert.equal((await service.execute(S,{taskId:t.id,eventId:id(47),action:'start',expectedVersion:1})).task.state,'in_progress');
 const newReminder=await service.cycle(L,{...cycle,enqueueNotice:delivery.enqueue});assert.equal(newReminder.handedOff,1);
 await write('source',source,{verified:true,state:'withdrawn',kind,dueAt:120});
 const suppressed=await delivery.drain(scope);assert.equal(suppressed.results.length,1);assert.equal(suppressed.results[0].reason,'REVOKED');assert.equal(sent,2);
 // A real completed business episode may still be closed with matching proof.

 const complete={taskId:t.id,eventId:id(48),action:'complete',expectedVersion:2,referenceId:proof};
 assert.equal((await service.execute(S,complete)).status,'rejected');
 await write('evidence',proof,{verified:true,state:'completed',sourceId:source,taskId:t.id});
 assert.equal((await service.execute(S,complete)).task.state,'completed');assert.equal((await service.dashboard(L)).metrics.completed,1);
 revoked=true;assert.equal((await service.dashboard(L)).status,'rejected');revoked=false;
 const db=await pool.connect();try{await db.query('BEGIN');await db.query('SET LOCAL ROLE duo_tasks_runtime');assert.equal((await db.query('SELECT * FROM '+schema+'ledgers')).rowCount,0);
 await db.query("SELECT set_config('duo.tasks.app',$1,true),set_config('duo.tasks.org',$2,true),set_config('duo.tasks.site',$3,true)",[appId,id(999),id(998)]);assert.equal((await db.query('SELECT * FROM '+schema+'ledgers')).rowCount,0);await db.query('ROLLBACK')}finally{db.release()}
 });
}

for(const [appId,leadRole,kind,offset] of [['naxa-hotel','manager','cleaning',200],['campus237','director','lesson_recovery',300]]){
 test(appId+' indexed keyset pages of 125 tasks and concurrent scoped reads',async()=>{
  const scope={appId,organizationId:id(offset),siteId:id(offset+1)},k=[appId,scope.organizationId,scope.siteId],permission=appId==='naxa-hotel'?'hotel.tasks.read':'campus.tasks.read';
  const a={scope,session:{userId:id(400),deviceId:id(401),expiresAt:1000},eligible:new Map([[permission,{roles:[leadRole]}]])};
  const service=createDuoTaskPostgres({pool,clock:()=>100,authorize:async()=>({userId:a.session.userId,deviceId:a.session.deviceId,roles:[leadRole],expiresAt:1000})});
  const sourceRows=Array.from({length:125},(_,i)=>({...scope,id:id(500+i),verified:true,sourceVersion:1,state:'requires_action',kind,dueAt:200}));
  const db=await pool.connect();try{await db.query('BEGIN');await db.query('SET LOCAL ROLE duo_tasks_source_writer');await db.query("SELECT set_config('duo.tasks.app',$1,true),set_config('duo.tasks.org',$2,true),set_config('duo.tasks.site',$3,true)",k);await db.query('INSERT INTO '+schema+"references(app_id,organization_id,site_id,kind,id,body) SELECT $1,$2,$3,'source',(x->>'id')::uuid,x FROM jsonb_array_elements($4::jsonb) x",[...k,JSON.stringify(sourceRows)]);await db.query('COMMIT')}finally{db.release()}
  const r=await service.cycle(a,{businessDate:'2026-12-11',slot:'morning',enqueueNotice:async n=>({status:'queued',dedupeKey:n.dedupeKey})});assert.equal(r.ingested,125);
  let cursor=null,seen=[];do{const page=await service.listPage(a,{limit:40,cursor});assert.equal(page.status,'available');assert.ok(page.rows.length<=40);seen.push(...page.rows.map(x=>x.id));cursor=page.nextCursor}while(cursor);
  assert.equal(seen.length,125);assert.equal(new Set(seen).size,125);assert.deepEqual(seen,[...seen].sort());
  assert.equal((await service.listPage(a,{limit:101})).status,'rejected');
  assert.equal((await service.getActionRow(a,seen.at(-1))).rows[0].id,seen.at(-1));
  const reads=await Promise.all(Array.from({length:8},()=>service.listPage(a,{limit:25})));assert.ok(reads.every(x=>x.rows.length===25&&x.nextCursor));
  const foreign={...a,scope:{...scope,siteId:id(999)}};assert.deepEqual((await service.listPage(foreign)).rows,[]);
 });
}

import {createDuoDomainSourceReader,createDuoCommittedCoreReaders} from '../packages/core-web/src/operations/duo-task-domain-sources.mjs';
test('all eight domain adapters publish only committed actionable scoped records',async()=>{
 const fixture={
  'naxa-hotel':{cleaning:{status:'vacant_dirty'},maintenance:{status:'out_of_service'},booking_conflict:{state:'needs_replacement',confirmed:false},cash_review:{state:'open',reviewRequired:true}},
  campus237:{lesson_recovery:{state:'not_delivered',remainingMinutes:45},admission_conflict:{needsNewProposal:true,confirmed:false},library_return:{status:'on_loan',loanId:id(900),dueAt:200},administrative_followup:{state:'returned',requiresFollowup:true}}
 };
 let sequence=1000;
 for(const [appId,records] of Object.entries(fixture)){
  const scope={appId,organizationId:id(sequence++),siteId:id(sequence++)};const rows=new Map(Object.entries(records).map(([domain,record])=>[domain,{...scope,id:id(sequence++),domain,record,sourceVersion:1,committed:true,verified:true}]));
  const readers={[appId]:Object.fromEntries([...rows].map(([kind,r])=>[kind,async(db,{id})=>r.id===id?r:null]))};
  const provider=createDuoTaskReferenceProvider({pool,readVerifiedReference:createDuoDomainSourceReader({readers,deadline:()=>200})});
  for(const [domain,r] of rows){assert.equal((await provider.publish({scope,kind:'source',id:r.id})).status,'committed');assert.equal((await provider.publish({scope,kind:'source',id:r.id})).replayed,true);r.committed=false;await assert.rejects(provider.publish({scope,kind:'source',id:r.id}),/SOURCE_SCOPE/);r.committed=true}
  const actual=(await pool.query('SELECT body FROM '+schema+"references WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND kind='source'",[appId,scope.organizationId,scope.siteId])).rows.map(r=>r.body.kind).sort();assert.deepEqual(actual,Object.keys(records).sort());
 }
});
test('direct committed repository readers bind checkout and cancelled lesson to exact aggregate revisions',async()=>{
 const core=createDuoCommittedCoreReaders(),hotel={appId:'naxa-hotel',organizationId:id(1101),siteId:id(1102)},school={...hotel,appId:'campus237'},event=id(1103),aggregate=id(1104);
 let version=3;
 const hdb={query:async sql=>({rows:sql.includes('commits')?[{body:{command:{...hotel,id:event,action:'checkout',roomId:aggregate},roomVersion:3}}]:sql.includes('records')?[{version:String(version),body:{...hotel,id:aggregate,version,status:'vacant_dirty'}}]:[]})};
 assert.equal((await core['naxa-hotel'].cleaning(hdb,{scope:hotel,id:event})).closed,false);version=4;assert.equal((await core['naxa-hotel'].cleaning(hdb,{scope:hotel,id:event})).closed,true);
 const cdb={query:async sql=>({rows:sql.includes('committed_commands')?[{aggregate_id:aggregate,version:'2'}]:[{version:'2',body:{...school,id:aggregate,kind:'lesson',version:2,data:{id:aggregate,schoolId:school.siteId,version:2,state:'not_delivered',durationMinutes:45}}}]})};
 assert.equal((await core.campus237.lesson_recovery(cdb,{scope:school,id:event})).record.remainingMinutes,45);
});

test('existing candidate repositories to task provider on actual PostgreSQL schemas',async()=>{
 const hotel={appId:'naxa-hotel',organizationId:id(1200),siteId:id(1201)},campus={...hotel,appId:'campus237'},event=id(1202),aggregate=id(1203),actor=id(1204),device=id(1205);
 const k=s=>[s.appId,s.organizationId,s.siteId];
 await pool.query("INSERT INTO duo_business_candidate.records(app_id,organization_id,site_id,kind,id,version,body) VALUES($1,$2,$3,'room',$4,3,$5)",[...k(hotel),aggregate,JSON.stringify({...hotel,id:aggregate,version:3,status:'vacant_dirty'})]);
 await pool.query("INSERT INTO duo_business_candidate.commits(app_id,organization_id,site_id,command_id,actor_id,device_id,operation,body) VALUES($1,$2,$3,$4,$5,$6,'reception',$7)",[...k(hotel),event,actor,device,JSON.stringify({command:{...hotel,id:event,action:'checkout',roomId:aggregate},roomVersion:3})]);
 await pool.query("INSERT INTO duo_command_candidate.aggregate_versions(app_id,organization_id,site_id,aggregate_id,body,version) VALUES($1,$2,$3,$4,$5,2)",[...k(campus),aggregate,JSON.stringify({...campus,id:aggregate,kind:'lesson',version:2,data:{id:aggregate,schoolId:campus.siteId,version:2,state:'not_delivered',durationMinutes:45}})]);
 await pool.query("INSERT INTO duo_command_candidate.committed_commands(app_id,organization_id,site_id,command_id,aggregate_id,actor_id,device_id,action,expected_version,committed_version) VALUES($1,$2,$3,$4,$5,$6,$7,'teacher.transition',1,2)",[...k(campus),event,aggregate,actor,device]);
 const provider=createDuoTaskReferenceProvider({pool,readVerifiedReference:createDuoDomainSourceReader({readers:createDuoCommittedCoreReaders(),deadline:()=>1000})});
 for(const scope of [hotel,campus]){assert.equal((await provider.publish({scope,kind:'source',id:event})).status,'committed');assert.equal((await provider.publish({scope,kind:'source',id:event})).replayed,true);const row=(await pool.query('SELECT body FROM '+schema+'references WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND id=$4',[...k(scope),event])).rows[0].body;assert.equal(row.kind,scope.appId==='naxa-hotel'?'cleaning':'lesson_recovery')}
 assert.equal((await provider.publish({scope:{...hotel,siteId:id(1299)},kind:'source',id:event})).status,'rejected');
 await pool.query("UPDATE duo_business_candidate.records SET version=4,body=jsonb_set(jsonb_set(body,'{version}','4'),' {status}'::text[],to_jsonb('vacant_clean'::text)) WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND id=$4".replace("' {status}'","'{status}'"),[...k(hotel),aggregate]);
 assert.equal((await provider.publish({scope:hotel,kind:'source',id:event})).status,'committed');
 const row=(await pool.query('SELECT body FROM '+schema+'references WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND id=$4',[...k(hotel),event])).rows[0].body;assert.equal(row.state,'withdrawn');
});

import {createServer as createTlsServer} from 'node:https';
import {readFileSync as readTlsFile} from 'node:fs';
test('actual HTTPS signed notification and durable receipt with trusted disposable certificate',async()=>{
 const scope={appId:'naxa-hotel',organizationId:id(1400),siteId:id(1401)},k=[scope.appId,scope.organizationId,scope.siteId],source=id(1402),task=id(1403),staff=id(1404),secret=Buffer.alloc(32,29);
 const record={id:task,sourceId:source,kind:'cleaning',state:'assigned',version:1,assigneeId:staff,dueAt:100};
 const refs=[['source',source,{...scope,id:source,kind:'cleaning',state:'requires_action',dueAt:100,verified:true,sourceVersion:1}],['staff',staff,{...scope,id:staff,role:'housekeeping',active:true,verified:true,sourceVersion:1}]];
 for(const [kind,ref,body] of refs)await pool.query('INSERT INTO '+schema+'references(app_id,organization_id,site_id,kind,id,body) VALUES($1,$2,$3,$4,$5,$6)',[...k,kind,ref,JSON.stringify(body)]);
 await pool.query('INSERT INTO '+schema+'task_index(app_id,organization_id,site_id,id,kind,state,assignee_id,version,due_at,record) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[...k,task,record.kind,record.state,staff,1,100,JSON.stringify({app:scope.appId,org:scope.organizationId,site:scope.siteId,id:task,source,body:JSON.stringify(record)})]);
 let deliveries=0;
 const server=createTlsServer({key:readTlsFile(process.env.DUO_TLS_KEY),cert:readTlsFile(process.env.DUO_TLS_CERT)},async(req,res)=>{
  try{let parts=[];for await(const chunk of req)parts.push(chunk);const raw=Buffer.concat(parts),b=JSON.parse(raw);
   assert.equal(req.method,'POST');assert.equal(req.headers['x-duo-signature'],createHmac('sha256',secret).update(raw).digest('hex'));assert.equal(b.recipientRef,staff);assert.equal(req.headers['idempotency-key'],b.idempotencyKey);deliveries++;
   const response=JSON.stringify({idempotencyKey:b.idempotencyKey,status:'delivered',receiptRef:'tls-lab-receipt'});
   res.writeHead(200,{'content-type':'application/json','x-duo-signature':createHmac('sha256',secret).update(response).digest('hex')});res.end(response)
  }catch{res.writeHead(400);res.end()}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 try{
  const delivery=createDuoTaskDelivery({pool,endpoint:'https://127.0.0.1:'+server.address().port+'/notify',secret,clock:()=>200});
  const dedupeKey=createHash('sha256').update(JSON.stringify([...k,task,1,'overdue'])).digest('hex');
  assert.equal((await delivery.enqueue({...scope,taskId:task,version:1,recipientId:staff,dedupeKey,template:'task_overdue',deliveryConfirmed:false})).status,'queued');
  const r=await delivery.dispatch(scope,dedupeKey);assert.equal(r.deliveryConfirmed,true);assert.equal(r.humanReadConfirmed,false);assert.equal(deliveries,1);
  assert.equal((await delivery.dispatch(scope,dedupeKey)).replayed,true);assert.equal(deliveries,1);
  const row=(await pool.query('SELECT state,receipt FROM '+schema+'notifications WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND dedupe_key=$4',[...k,dedupeKey])).rows[0];assert.deepEqual(row,{state:'delivered',receipt:'tls-lab-receipt'});
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
});

import {createDuoEpisodeWriter,createDuoEpisodeReaders} from '../packages/core-web/src/operations/duo-task-episode-postgres.mjs';
import {createDuoOperationalTaskProvider} from '../packages/core-web/src/operations/duo-task-domain-sources.mjs';
for(const [appId,leadRole,offset,scenarios] of [
 ['naxa-hotel','manager',2000,[
  ['maintenance',{status:'out_of_service'},{status:'repaired'}],
  ['booking_conflict',{state:'needs_replacement',confirmed:false},{state:'confirmed',confirmed:true}],
  ['cash_review',{state:'open',reviewRequired:true,registerVerified:true},{state:'resolved',reviewRequired:false}]
 ]],
 ['campus237','director',3000,[
  ['admission_conflict',{needsNewProposal:true,confirmed:false},{needsNewProposal:false,confirmed:false}],
  ['library_return',{status:'on_loan'},{status:'returned'}],
  ['administrative_followup',{state:'returned',requiresFollowup:true},{state:'resolved',requiresFollowup:false}]
 ]]
]){
 test(appId+' three residual domain episodes, atomic source projection, durable read and withdrawal',async()=>{
  const scope={appId,organizationId:id(offset),siteId:id(offset+1)},k=[appId,scope.organizationId,scope.siteId],userId=id(offset+2),deviceId=id(offset+3);
  const permission=appId==='naxa-hotel'?'hotel.tasks.read':'campus.tasks.read';
  const access={scope,session:{userId,deviceId,expiresAt:1000},eligible:new Map([[permission,{roles:[leadRole]}]])};
  const service=createDuoTaskPostgres({pool,clock:()=>100,authorize:async()=>({userId,deviceId,roles:[leadRole],expiresAt:1000})});
  const provider=createDuoOperationalTaskProvider({pool,enableEpisodeProjection:true,deadline:()=>{throw Error('PERSISTED_DEADLINE_REQUIRED')}});
  // Fixture domain event store exists only in this test connection. The source event and
  // episode projection commit (or roll back) together. Production upstream ports are not simulated as deployed.
  const db=await pool.connect();let sequence=offset+10;
  try{
   await db.query('CREATE TEMP TABLE fixture_committed_domain(event_id uuid PRIMARY KEY,body jsonb NOT NULL)');await db.query('GRANT SELECT ON fixture_committed_domain TO duo_episode_writer');
   const writer=createDuoEpisodeWriter({readCommittedEvent:async(tx,{scope,domain,eventId})=>(await tx.query('SELECT body FROM fixture_committed_domain WHERE event_id=$1',[eventId])).rows[0]?.body});
   const persist=async(e,{rollback=false}={})=>{await db.query('BEGIN');try{await db.query('INSERT INTO fixture_committed_domain VALUES($1,$2)',[e.eventId,JSON.stringify(e)]);await db.query('SET LOCAL ROLE duo_episode_writer');const r=await writer(db,{scope,domain:e.domain,eventId:e.eventId});assert.equal(r.status,'projected');assert.equal((await writer(db,{scope,domain:e.domain,eventId:e.eventId})).replayed,true);await db.query(rollback?'ROLLBACK':'COMMIT')}catch(err){await db.query('ROLLBACK');throw err}};
   const opened=[];
   for(const [domain,first,last] of scenarios){
    const episodeId=id(sequence++),aggregateId=id(sequence++),eventId=id(sequence++),dueAt=200;
    const extra=domain==='library_return'?{loanId:episodeId,dueAt}:{};
    const e={...scope,domain,episodeId,aggregateId,eventId,sourceVersion:1,closed:false,dueAt,record:{...first,...extra,privateField:'must-not-project'},committed:true,verified:true};
    await persist(e);opened.push({e,last:{...last,...extra}});
    assert.equal((await provider.publish({scope,kind:'source',id:episodeId})).status,'committed');
    assert.equal((await provider.publish({scope,kind:'source',id:episodeId})).replayed,true);
    const projection=(await pool.query('SELECT record FROM duo_episode_candidate.events WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND episode_id=$4',[...k,episodeId])).rows[0].record;assert.equal(projection.privateField,undefined);
    assert.equal((await provider.publish({scope:{...scope,siteId:id(9999)},kind:'source',id:episodeId})).status,'rejected');
   }
   const cycle={businessDate:'2026-12-11',slot:'morning',enqueueNotice:async n=>({status:'queued',dedupeKey:n.dedupeKey})};
   assert.equal((await service.cycle(access,cycle)).ingested,3);
   assert.deepEqual((await service.list(access)).rows.map(x=>x.kind).sort(),scenarios.map(x=>x[0]).sort());
   const {e}=opened[0],aborted={...e,episodeId:id(sequence++),eventId:id(sequence++)};
   await persist(aborted,{rollback:true});
   assert.equal((await provider.publish({scope,kind:'source',id:aborted.episodeId})).status,'rejected');
   for(const {e,last} of opened){
    const closed={...e,eventId:id(sequence++),sourceVersion:2,closed:true,record:last};await persist(closed);
    assert.equal((await provider.publish({scope,kind:'source',id:e.episodeId})).status,'committed');
    const body=(await pool.query('SELECT body FROM '+schema+"references WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND kind='source' AND id=$4",[...k,e.episodeId])).rows[0].body;assert.equal(body.state,'withdrawn');assert.equal(body.dueAt,200);
    await assert.rejects(persist({...e,eventId:id(sequence++),sourceVersion:3}),/STALE_OR_CLOSED/);
   }
   await db.query('BEGIN');await db.query('SET LOCAL ROLE duo_episode_reader');
   assert.equal((await db.query('SELECT * FROM duo_episode_candidate.events')).rowCount,0);
   await db.query("SELECT set_config('duo.episode.app',$1,true),set_config('duo.episode.org',$2,true),set_config('duo.episode.site',$3,true)",k);
   assert.equal((await db.query('SELECT * FROM duo_episode_candidate.events')).rowCount,6);
   await assert.rejects(db.query('DELETE FROM duo_episode_candidate.events'),/permission denied/);await db.query('ROLLBACK');
  }finally{await db.query('DROP TABLE IF EXISTS fixture_committed_domain');db.release()}
 });
}

import {evaluateDuoIntegralRelease} from '../packages/core-web/src/operations/duo-integral-release-gate.mjs';
test('all-or-nothing release review refuses lab evidence, missing app, different revision and accelerated endurance',async()=>{
 const revision='a'.repeat(40),environmentId='dedicated-fixture',now=()=>400000000;
 const proof=async x=>({...x,status:'passed',synthetic:false,verified:true,proofRef:'test-proof',startedAt:0,endedAt:300000000});
 const evaluate=probe=>evaluateDuoIntegralRelease({revision,environmentId,probe,now});
 const complete=await evaluate(proof);assert.equal(complete.results.length,18);assert.equal(complete.status,'eligible_for_release_review');assert.equal(complete.productionActivated,false);assert.equal(complete.partialReleaseAllowed,false);
 for(const mutate of [r=>({...r,synthetic:true}),r=>({...r,environmentId:'another'}),r=>({...r,revision:'b'.repeat(40)}),r=>({...r,qualification:'lab'}),r=>({...r,endedAt:1000}),()=>null]){
  const x=await evaluate(async q=>{const p=await proof(q);return q.appId==='campus237'&&q.id==='V08'?mutate(p):p});assert.equal(x.status,'blocked');assert.equal(x.results.filter(r=>r.status==='blocked').length,1);
 }
 const failure=await evaluate(async q=>{if(q.appId==='naxa-hotel'&&q.id==='V01')throw Error('MISSING');return proof(q)});assert.equal(failure.status,'blocked');
});
