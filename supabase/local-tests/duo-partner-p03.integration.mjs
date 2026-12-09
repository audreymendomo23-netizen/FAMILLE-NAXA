import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHmac,randomUUID} from 'node:crypto';
import {createPartnerPostgres} from '../../packages/core-web/src/operations/duo-partner-postgres.mjs';
import {receiveHotelPartner} from '../../apps/web/naxa-hotel/server/partner-p03.mjs';
import {receiveSignedSecurity} from '../../packages/core-web/src/operations/duo-security-signed-intake.mjs';
const require=createRequire(import.meta.url),{Pool}=require(process.env.DUO_PG_MODULE);
const pg=new Pool({max:6});after(()=>pg.end());
const pool={async connect(){const c=await pg.connect();try{await c.query('SET ROLE duo_partner_lab');return {query:(...a)=>c.query(...a),release:e=>c.release(e||true)}}catch(e){c.release(true);throw e}}};
const now=1000,secret=Buffer.alloc(32,5),signed=e=>{const raw=Buffer.from(JSON.stringify(e));return {raw,signature:'v1='+createHmac('sha256',secret).update(raw).digest('hex'),keyId:'key',now}};
const fixture=(sourceApp='zipple',targetApp='naxa-hotel')=>({sourceApp,targetApp,organizationId:randomUUID(),siteId:randomUUID()});
const key=s=>({...s,status:'active',secret,expiresAt:2000,maxAgeMs:100,grantId:'grant'});
const grant=s=>({...s,id:'grant',status:'active',expiresAt:2000});
const hotel=s=>({grant:grant(s),stay:{id:'stay',organizationId:s.organizationId,siteId:s.siteId,roomId:'room',status:'open'},order:{sourceApp:'zipple',status:'confirmed',paymentStatus:'unpaid',currency:'XAF',amount:2000,orderRef:'order',servicePointId:'point',organizationId:s.organizationId,hotelSiteId:s.siteId},authorization:{allowed:true,authorizationId:'auth',staffId:'staff',stayId:'stay',roomId:'room',organizationId:s.organizationId,siteId:s.siteId,orderRef:'order',servicePointId:'point',amount:2000},existingOrderRefs:[]});
const zip=s=>({...s,id:'ev',occurredAt:990,payload:{orderRef:'order',stayId:'stay'}});
const send=(e,s,repository)=>receiveHotelPartner({...signed(e),repository,resolveKey:async()=>key(s)});
const count=async(s,table='inbox')=>(await pg.query('SELECT count(*)::int AS n FROM duo_partner_candidate.'+table+' WHERE organization_id=$1 AND site_id=$2',[s.organizationId,s.siteId])).rows[0].n;
test('real PostgreSQL ZIPPLE staging/replay and business uniqueness',async()=>{
 const s=fixture(),e=zip(s),open=()=>createPartnerPostgres({pool,scope:s,loadContext:async()=>hotel(s)});
 assert.equal((await send(e,s,open())).status,'recorded');assert.equal((await send(e,s,open())).replayed,true);assert.equal((await send({...e,id:'new'},s,open())).reason,'BUSINESS_REFERENCE_COLLISION');assert.equal(await count(s),1);
});
test('real PostgreSQL rollback and independent competing deliveries',async()=>{
 const s=fixture(),e=zip(s),repo=createPartnerPostgres({pool,scope:s,loadContext:async()=>hotel(s)});
 await assert.rejects(repo.transaction(async tx=>{await tx.append(e,'0'.repeat(64),{kind:'folio_proposal',reference:'order',candidate:{test:true}});throw Error('injected')}));
 assert.equal(await count(s),0);
 const outcomes=await Promise.allSettled([send(e,s,repo),send({...e,id:'race'},s,repo)]);
 assert.equal(outcomes.filter(x=>x.status==='fulfilled'&&x.value.status==='recorded'&&!x.value.replayed).length,1);
 assert.equal(await count(s),1);
});
test('real PostgreSQL service transition version is unique',async()=>{
 const s=fixture('naxa-services'),ctx={grant:{...grant(s),providerId:'p'},handoff:{id:'handoff',organizationId:s.organizationId,siteId:s.siteId,providerId:'p',offerId:'offer',partnerRequestRef:'req',ownerApp:'naxa-services',version:0,updatedAt:900,state:'submitted'}};
 const e={...s,id:'service',occurredAt:990,payload:{requestRef:'req',providerId:'p',offerId:'offer',type:'accepted',expectedVersion:0,evidenceRef:'proof'}};
 const repo=createPartnerPostgres({pool,scope:s,loadContext:async()=>ctx});
 assert.equal((await send(e,s,repo)).status,'recorded');assert.equal((await send({...e,id:'dup'},s,repo)).reason,'BUSINESS_REFERENCE_COLLISION');assert.equal(await count(s),1);
});
for(const target of ['naxa-hotel','campus237'])test('real PostgreSQL SECURITY isolation and replay '+target,async()=>{
 const s=fixture('naxa-security',target),e={...s,id:'incident',zoneId:'zone',cameraId:'cam',type:'smoke',confidence:.9,occurredAt:990};
 const open=()=>createPartnerPostgres({pool,scope:s,loadActiveKey:async()=>key(s),lockVerifiedContext:async()=>({grant:grant(s),zone:{...s,id:'zone',videoAuthorized:true,privateZone:false,cameraIds:['cam']},policy:{...s,status:'approved',version:'v1',minConfidence:.8,maxAgeMs:100},priorRefs:[]})});
 assert.equal((await receiveSignedSecurity({...signed(e),repository:open()})).status,'queued_for_human_review');assert.equal((await receiveSignedSecurity({...signed(e),repository:open()})).reason,'INVALID_EVENT_OR_REPLAY');assert.equal(await count(s,'security_review'),1);
});
test('real PostgreSQL RLS default deny, intersite denial and no mutation grant',async()=>{
 const s=fixture(),e=zip(s),repo=createPartnerPostgres({pool,scope:s,loadContext:async()=>hotel(s)});await send(e,s,repo);
 const db=await pool.connect();try{
  await db.query('BEGIN');assert.equal((await db.query('SELECT count(*)::int AS n FROM duo_partner_candidate.inbox')).rows[0].n,0);
  await db.query("SELECT set_config('duo.partner.source',$1,true),set_config('duo.partner.target',$2,true),set_config('duo.partner.org',$3,true),set_config('duo.partner.site',$4,true)",[s.sourceApp,s.targetApp,s.organizationId,randomUUID()]);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM duo_partner_candidate.inbox')).rows[0].n,0);
  await assert.rejects(db.query('INSERT INTO duo_partner_candidate.inbox(source_app,target_app,organization_id,site_id,event_id,digest,reference,kind,body) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[s.sourceApp,s.targetApp,s.organizationId,s.siteId,'wrong','0'.repeat(64),'other','folio_proposal','{}']),{code:'42501'});
  await db.query('ROLLBACK');await db.query('BEGIN');await assert.rejects(db.query('DELETE FROM duo_partner_candidate.inbox'),{code:'42501'});await db.query('ROLLBACK');
 }finally{db.release()}
});
