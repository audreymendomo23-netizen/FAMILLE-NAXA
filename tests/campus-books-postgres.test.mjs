import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createBookExchangePostgres,createBookParentAuthorizer} from '../apps/web/campus237/server/book-exchange-postgres.mjs';
import {createBookNoticeWorker} from '../apps/web/campus237/server/book-exchange-notice-worker.mjs';
import {createBookExchangeHttp} from '../apps/web/campus237/server/book-exchange-http.mjs';
const require=createRequire(import.meta.url),{Pool}=require('pg');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=id(1),b=id(2),c=id(3),org=id(4),net=id(5),year=id(6),buyer=id(7),seller=id(8),buyer2=id(9),bookA=id(10),bookB=id(11),eq=id(12),offer=id(13),ex1=id(14),ex2=id(15);
const pool=new Pool({connectionString:process.env.DATABASE_URL});
const origin='https://campus.test';
const session=(schoolId,actorId)=>({appId:'campus237',role:'parent',verified:true,schoolId,organizationId:org,actorId,deviceId:id(20),expiresAt:Date.now()+600000});
const runtime={async connect(){const db=await pool.connect();try{await db.query('SET ROLE campus_books_runtime');return {query:(...args)=>db.query(...args),release(e){db.release(e||true)}}}catch(e){db.release(e);throw e}}};
const service=createBookExchangePostgres({pool:runtime,authorize:async(db,req)=>req.session});
const go=(s,action,args={})=>service.execute({session:s},action,args);
test('PostgreSQL authoritative ledger: default deny, approved catalogue, cross-school concurrent reservations, replay and revoke',async()=>{
 try{
  await pool.query('INSERT INTO campus_books_candidate.schools(school_id,organization_id,network_id,network_enabled,peers) VALUES($1,$4,$5,true,ARRAY[$2]::uuid[]),($2,$4,$5,true,ARRAY[$1]::uuid[]),($3,$4,NULL,false,ARRAY[]::uuid[])',[a,b,c,org,net]);
  for(const [s,u] of [[a,buyer],[a,buyer2],[b,seller]])await pool.query("INSERT INTO campus_books_candidate.parent_grants VALUES($1,$2,$3,true,true,now()+interval '1 hour')",[s,u,id(21)]);
  for(const [s,k] of [[a,bookA],[b,bookB]]){await pool.query("INSERT INTO campus_books_candidate.years VALUES($1,$2,'2026/2027',true)",[s,year]);await pool.query("INSERT INTO campus_books_candidate.catalogue VALUES($1,$2,$3,'Manuel','4e','math','2026',NULL,$4,true,true)",[s,year,k,eq])}
  const db=await runtime.connect();try{assert.equal((await db.query('SELECT * FROM campus_books_candidate.schools')).rowCount,0);await db.query('BEGIN');await db.query("SELECT set_config('campus.books.schools',$1,true)",[a]);assert.equal((await db.query('SELECT * FROM campus_books_candidate.schools')).rowCount,1);await assert.rejects(db.query("INSERT INTO campus_books_candidate.ledger VALUES($1,'offers','x','','','{\"id\":\"x\"}')",[b]),e=>e.code==='42501');await db.query('ROLLBACK')}finally{db.release()}
  const A=session(a,buyer),B=session(b,seller),A2=session(a,buyer2);
  assert.equal((await go(A,'catalogue')).books.length,1);
  const watch=id(22);assert.equal((await go(A,'subscribe',{watch:{id:watch,yearId:year,wanted:[bookA],modes:['sale'],network:true,maxPriceXaf:2000}})).status,'committed');
  assert.equal((await go(B,'publish',{offer:{id:offer,yearId:year,mode:'sale',priceXaf:1500,visibility:'network',items:[{catalogueId:bookB,condition:'good',annotated:false,missingPages:false}],wanted:[]}})).alertsQueued,1);
  assert.equal((await go(A,'alerts')).alerts.length,1);
  let sends=0,verified=false;const worker=createBookNoticeWorker({pool:runtime,authorizeSchool:async(db,s)=>s===a,authorizeNotice:async()=>true,transport:async x=>{sends++;assert.deepEqual(Object.keys(x).sort(),['idempotencyKey','message','recipientRef']);return {idempotencyKey:x.idempotencyKey,status:'delivered',receiptRef:'test-receipt'}},verifyReceipt:async()=>verified});
  const pending={schoolId:a,eventId:'match:'+b+':'+offer+':'+watch,recipientId:buyer};assert.equal((await worker.dispatch(pending)).status,'pending');verified=true;assert.equal((await worker.dispatch(pending)).status,'delivered');assert.equal((await worker.dispatch(pending)).replayed,true);assert.equal(sends,2);
  assert.equal((await worker.dispatch({...pending,schoolId:c})).status,'denied');
  assert.equal((await go(A,'browse',{yearId:year,network:false})).offers.length,0);assert.equal((await go(A,'browse',{yearId:year,network:true})).offers.length,1);
  assert.equal((await go(session(c,buyer),'mine')).reason,'PARENT_GRANT');
  for(const [s,x] of [[A,ex1],[A2,ex2]])assert.equal((await go(s,'propose',{exchangeId:x,targetSchoolId:b,otherOfferId:offer})).status,'committed');
  const accept=(x,n)=>go(B,'transition',{exchangeSchoolId:a,exchangeId:x,event:{id:id(n),action:'accept',expectedVersion:0,agreementAmountXaf:1500,agreementPayer:'proposer'}});
  const outcomes=await Promise.all([accept(ex1,30),accept(ex2,31)]);assert.equal(outcomes.filter(x=>x.status==='committed').length,1);assert.equal(outcomes.filter(x=>x.status==='rejected').length,1);
  const winner=outcomes[0].status==='committed'?ex1:ex2,who=winner===ex1?A:A2;
  assert.equal((await go(who,'propose',{exchangeId:winner,targetSchoolId:b,otherOfferId:offer})).replayed,true);
  assert.equal((await go(who,'transition',{exchangeId:winner,event:{id:id(32),action:'confirm_handover',expectedVersion:1,paymentDeclared:true}})).status,'committed');
  const done=await go(B,'transition',{exchangeSchoolId:a,exchangeId:winner,event:{id:id(33),action:'confirm_handover',expectedVersion:2,paymentDeclared:true}});assert.equal(done.exchange.state,'completed');assert.equal(done.exchange.paymentVerified,false);
  await pool.query('UPDATE campus_books_candidate.parent_grants SET active=false WHERE school_id=$1 AND actor_id=$2',[a,buyer]);assert.equal((await go(A,'mine')).reason,'PARENT_GRANT');
  const http=createBookExchangeHttp({origin,service:{execute:(req,action,args)=>go(A2,action,args)}});const res=await http(new Request(origin+'/api/campus/book-exchange',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action:'mine'})}));assert.equal(res.status,200);
 }finally{await pool.end()}
});
test('identity authorizer requires verified family parent role and binds organization/site/device',async()=>{
 const claims={iss:origin+'/auth/v1',aud:'authenticated',role:'authenticated',is_anonymous:false,sub:buyer,session_id:id(40),exp:Math.floor(Date.now()/1000)+600};
 const row={user_id:buyer,session_id:id(40),app_code:'campus237',app_status:'active',organization_id:org,site_id:a,device_id:id(20),device_status:'active',role_code:'parent',expires_ms:null};
 let current=row;const authorize=createBookParentAuthorizer({authClient:{auth:{getClaims:async()=>({data:{claims}})}},issuer:claims.iss,readCredential:async()=>({token:'test',organizationId:org,siteId:a})});
 const db={query:async()=>({rows:[current]})};assert.equal((await authorize(db,{})).actorId,buyer);current={...row,role_code:'teacher'};assert.equal(await authorize(db,{}),null);
});
