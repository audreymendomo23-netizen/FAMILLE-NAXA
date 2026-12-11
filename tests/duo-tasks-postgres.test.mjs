import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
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

 assert.equal((await service.execute(S,{taskId:t.id,eventId:id(47),action:'start',expectedVersion:1})).task.state,'in_progress');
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
