import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createBookBilateralMediation} from '../apps/web/campus237/server/book-exchange-bilateral-mediation.mjs';
import {createBookRetention} from '../apps/web/campus237/server/book-exchange-retention.mjs';
import {inspectBookReadiness} from '../apps/web/campus237/server/book-exchange-readiness.mjs';
import {createBookOperations} from '../apps/web/campus237/server/book-exchange-operations.mjs';
import {deflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createBookExchangePostgres,createBookParentAuthorizer} from '../apps/web/campus237/server/book-exchange-postgres.mjs';
import {createBookSourceSync} from '../apps/web/campus237/server/book-exchange-source-sync.mjs';
import {normalizeBookPhoto} from '../apps/web/campus237/server/book-exchange-photo.mjs';
import {createBookNoticeAuthorization} from '../apps/web/campus237/server/book-exchange-notice-authorization.mjs';
import {createBookNoticeScheduler} from '../apps/web/campus237/server/book-exchange-notice-scheduler.mjs';
import {createBookFamilyInbox} from '../apps/web/campus237/server/book-exchange-family-inbox.mjs';
import {createBookNoticeWorker} from '../apps/web/campus237/server/book-exchange-notice-worker.mjs';
import {createBookExchangeHttp} from '../apps/web/campus237/server/book-exchange-http.mjs';
const require=createRequire(import.meta.url),{Pool}=require('pg');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const a=id(1),b=id(2),c=id(3),org=id(4),net=id(5),year=id(6),buyer=id(7),seller=id(8),buyer2=id(9),bookA=id(10),bookB=id(11),eq=id(12),offer=id(13),ex1=id(14),ex2=id(15);
const pool=new Pool({connectionString:process.env.DATABASE_URL});
const origin='https://campus.test';
const session=(schoolId,actorId)=>({appId:'campus237',role:'parent',verified:true,schoolId,organizationId:org,actorId,deviceId:id(20),expiresAt:Date.now()+600000});
const runtime={async connect(){const db=await pool.connect();try{await db.query('SET ROLE campus_books_runtime');return {query:(...args)=>db.query(...args),release(e){db.release(e||true)}}}catch(e){db.release(e);throw e}}};
const service=createBookExchangePostgres({pool:runtime,authorize:async(db,req)=>req.session,authorizeModerator:async(db,req)=>req.session});
const go=(s,action,args={})=>service.execute({session:s},action,args);
test('PostgreSQL authoritative ledger: default deny, approved catalogue, cross-school concurrent reservations, replay and revoke',async()=>{
 try{
  await pool.query('INSERT INTO campus_books_candidate.schools(school_id,organization_id,network_id,network_enabled,peers) VALUES($1,$4,$5,true,ARRAY[$2]::uuid[]),($2,$4,$5,true,ARRAY[$1]::uuid[]),($3,$4,NULL,false,ARRAY[]::uuid[])',[a,b,c,org,net]);
  for(const [s,u] of [[a,buyer],[a,buyer2],[b,seller]])await pool.query("INSERT INTO campus_books_candidate.parent_grants VALUES($1,$2,$3,true,true,now()+interval '1 hour')",[s,u,id(21)]);
  for(const [s,k] of [[a,bookA],[b,bookB]]){await pool.query("INSERT INTO campus_books_candidate.years VALUES($1,$2,'2026/2027',true)",[s,year]);await pool.query("INSERT INTO campus_books_candidate.catalogue VALUES($1,$2,$3,'Manuel','4e','math','2026',NULL,$4,true,true)",[s,year,k,eq])}
  const db=await runtime.connect();try{assert.equal((await db.query('SELECT * FROM campus_books_candidate.schools')).rowCount,0);await db.query('BEGIN');await db.query("SELECT set_config('campus.books.schools',$1,true)",[a]);assert.equal((await db.query('SELECT * FROM campus_books_candidate.schools')).rowCount,1);await assert.rejects(db.query("INSERT INTO campus_books_candidate.ledger VALUES($1,'offers','x','','','{\"id\":\"x\"}')",[b]),e=>e.code==='42501');await db.query('ROLLBACK')}finally{db.release()}
  const A=session(a,buyer),B=session(b,seller),A2=session(a,buyer2);
  assert.equal((await go(A,'catalogue')).books.length,1);
  const sourceRef=id(60);let snapshot={verified:true,sourceRef,complete:true,revision:1,school:{schoolId:c,organizationId:org,networkEnabled:false,peers:[]},parents:[{schoolId:c,actorId:buyer,childRef:id(21),active:true,adultVerified:true,expiresAt:Date.now()+600000}],years:[{schoolId:c,id:year,label:'2026/2027',approved:true}],books:[]};
  const sync=createBookSourceSync({pool,authorize:async()=>({verified:true,schoolId:c,sourceRef,organizationId:org,expiresAt:Date.now()+600000}),readApprovedSnapshot:async()=>snapshot});
  assert.equal((await sync.sync({schoolId:c,sourceRef})).status,'committed');assert.equal((await sync.sync({schoolId:c,sourceRef})).replayed,true);
  assert.equal((await go(session(c,buyer),'catalogue')).years.length,1);
  snapshot={...snapshot,revision:2,parents:[]};assert.equal((await sync.sync({schoolId:c,sourceRef})).status,'committed');assert.equal((await go(session(c,buyer),'mine')).reason,'PARENT_GRANT');
  snapshot={...snapshot,revision:1};assert.equal((await sync.sync({schoolId:c,sourceRef})).reason,'STALE_OR_COLLISION');
  const watch=id(22);assert.equal((await go(A,'subscribe',{watch:{id:watch,yearId:year,wanted:[bookA],modes:['sale'],network:true,maxPriceXaf:2000}})).status,'committed');
  assert.equal((await go(B,'publish',{offer:{id:offer,yearId:year,mode:'sale',priceXaf:1500,visibility:'network',items:[{catalogueId:bookB,condition:'good',annotated:false,missingPages:false}],wanted:[]}})).alertsQueued,1);
  const photoId=id(61),image='iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAIAAADZSiLoAAAAGHRFWHRDb21tZW50AHByaXZhdGUgbWV0YWRhdGGezJzmAAAAF0lEQVR4nGOUSwlgYGBgYGBgYoABBAsAFz4A2Gvn87QAAAAASUVORK5CYII=';
  assert.equal(Buffer.from(normalizeBookPhoto(image).base64,'base64').includes(Buffer.from('private metadata')),false);
  assert.equal((await go(B,'stagePhoto',{offerId:offer,photoId,base64:'invalid'})).reason,'PHOTO_FORMAT');
  assert.equal((await go(B,'stagePhoto',{offerId:offer,photoId,base64:image})).state,'pending');
  assert.equal((await go(A,'photosForOffer',{offerSchoolId:b,offerId:offer})).photos.length,0);
  const modB={...session(b,id(62)),role:'moderator'},modA={...session(a,id(63)),role:'moderator'};
  assert.equal((await go(B,'reviewPhoto',{photoId,expectedVersion:0,outcome:'approved',reviewRef:id(64)})).reason,'SESSION');
  assert.equal((await go(modA,'reviewPhoto',{photoId,expectedVersion:0,outcome:'approved',reviewRef:id(64)})).status,'rejected');
  assert.equal((await go(modB,'moderationQueue')).photos.length,1);
  assert.equal((await go(modB,'reviewPhoto',{photoId,expectedVersion:0,outcome:'approved',reviewRef:id(64)})).state,'approved');
  assert.equal((await go(A,'photosForOffer',{offerSchoolId:b,offerId:offer})).photos.length,1);
  // A generated 1280x720 PNG is real pixel data, not a mislabeled small image.
  const crc=buf=>{let v=0xffffffff;for(const x of buf){v^=x;for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0)}return(v^0xffffffff)>>>0};
  const chunk=(tag,bytes)=>{const h=Buffer.alloc(4),t=Buffer.from(tag),c=Buffer.alloc(4);h.writeUInt32BE(bytes.length);c.writeUInt32BE(crc(Buffer.concat([t,bytes])));return Buffer.concat([h,t,bytes,c])};
  const hdr=Buffer.alloc(13);hdr.writeUInt32BE(1280,0);hdr.writeUInt32BE(720,4);hdr[8]=8;hdr[9]=2;
  const raw=Buffer.alloc((1280*3+1)*720);for(let y=0;y<720;y++)raw.fill(y%256,y*3841+1,(y+1)*3841);
  const hd=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('tEXt',Buffer.from('Comment\0private metadata')),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]).toString('base64');
  assert.equal(normalizeBookPhoto(hd),null);assert.equal(normalizeBookPhoto(hd,{hd:true}).width,1280);
  const hdId=id(70),hdArgs={offerId:offer,photoId:hdId,base64:hd};
  assert.equal((await go(B,'stagePhoto',hdArgs)).state,'pending');
  assert.equal((await go(B,'stagePhoto',hdArgs)).replayed,true);
  assert.equal((await go(A,'photoContent',{offerSchoolId:b,offerId:offer,photoId:hdId})).status,'rejected');
  assert.equal((await go(modA,'moderationPhotoContent',{photoId:hdId})).status,'rejected');
  const review=await go(modB,'moderationPhotoContent',{photoId:hdId});assert.equal(review.photo.width,1280);assert.equal(review.photo.height,720);assert.equal(Buffer.from(review.photo.base64,'base64').includes(Buffer.from('private metadata')),false);
  const stored=(await pool.query("SELECT body FROM campus_books_candidate.ledger WHERE school_id=$1 AND kind='photos' AND record_id=$2",[b,hdId])).rows[0];assert.equal(JSON.parse(stored.body).hasBlob,true);assert.equal(JSON.parse(stored.body).base64,undefined);
  assert.equal((await pool.query('SELECT 1 FROM campus_books_candidate.photo_bytes WHERE school_id=$1 AND photo_id=$2',[b,hdId])).rowCount,1);
  assert.equal((await go(modB,'reviewPhoto',{photoId:hdId,expectedVersion:0,outcome:'approved',reviewRef:id(71)})).state,'approved');
  const listing=await go(A,'photosForOffer',{offerSchoolId:b,offerId:offer});assert.equal(listing.photos.find(x=>x.id===hdId).base64,undefined);
  assert.equal((await go(A,'photoContent',{offerSchoolId:b,offerId:offer,photoId:hdId})).photo.base64,review.photo.base64);
  assert.equal((await go(A,'removePhoto',{photoId:hdId,expectedVersion:1})).status,'rejected');
  assert.equal((await go(B,'removePhoto',{photoId:hdId,expectedVersion:1})).state,'removed');
  assert.equal((await pool.query('SELECT 1 FROM campus_books_candidate.photo_bytes WHERE school_id=$1 AND photo_id=$2',[b,hdId])).rowCount,0);
  assert.equal((await go(A,'photoContent',{offerSchoolId:b,offerId:offer,photoId:hdId})).status,'rejected');
  const rejectedId=id(72);assert.equal((await go(B,'stagePhoto',{...hdArgs,photoId:rejectedId})).state,'pending');
  assert.equal((await go(modB,'reviewPhoto',{photoId:rejectedId,expectedVersion:0,outcome:'rejected',reviewRef:id(73)})).state,'rejected');
  assert.equal((await pool.query('SELECT 1 FROM campus_books_candidate.photo_bytes WHERE school_id=$1 AND photo_id=$2',[b,rejectedId])).rowCount,0);
  console.log('BOOKS_HD_PRIVATE PASS 1280x720, binary isolation, quarantine, content scope, deletion');
  assert.equal((await go(A,'alerts')).alerts.length,1);
  let sends=0,verified=false,noticeNow=Date.now();const worker=createBookNoticeWorker({clock:()=>noticeNow,pool:runtime,authorizeSchool:async(db,s)=>s===a,authorizeNotice:createBookNoticeAuthorization(),transport:async x=>{sends++;assert.deepEqual(Object.keys(x).sort(),['idempotencyKey','message','recipientRef','schoolId']);return {idempotencyKey:x.idempotencyKey,status:'delivered',receiptRef:'test-receipt'}},verifyReceipt:async()=>verified});
  const pending={schoolId:a,eventId:'match:'+b+':'+offer+':'+watch,recipientId:buyer};assert.equal((await worker.dispatch(pending)).status,'pending');verified=true;assert.equal((await worker.dispatch(pending)).status,'pending');assert.equal(sends,1);
  const scheduler=createBookNoticeScheduler({pool:runtime,worker,clock:()=>noticeNow,authorizeSchool:async(db,s)=>s===a});assert.equal((await scheduler.tick({schoolIds:[a]})).scanned,0);noticeNow+=31000;const batch=await scheduler.tick({schoolIds:[a,c]});assert.equal(batch.delivered,1);assert.equal(batch.denied,1);assert.equal((await worker.dispatch(pending)).replayed,true);assert.equal(sends,2);
  assert.equal((await worker.dispatch({...pending,schoolId:c})).status,'denied');
  assert.equal((await go(A,'browse',{yearId:year,network:false})).offers.length,0);assert.equal((await go(A,'browse',{yearId:year,network:true})).offers.length,1);
  assert.equal((await go(session(c,buyer),'mine')).reason,'PARENT_GRANT');
  for(const [s,x] of [[A,ex1],[A2,ex2]])assert.equal((await go(s,'propose',{exchangeId:x,targetSchoolId:b,otherOfferId:offer})).status,'committed');
  assert.equal((await go(A,'sendMessage',{exchangeId:ex1,messageId:id(65),text:'Bonjour, le manuel est-il complet ?'})).status,'committed');
  assert.equal((await go(A2,'conversation',{exchangeId:ex1})).status,'rejected');
  assert.equal((await go(B,'conversation',{exchangeSchoolId:a,exchangeId:ex1})).messages[0].mine,false);
  assert.equal((await go(B,'sendMessage',{exchangeSchoolId:a,exchangeId:ex1,messageId:id(66),text:'Appelez le 699123456'})).reason,'MESSAGE_CONTENT');
  const reportId=id(67);assert.equal((await go(B,'reportExchange',{exchangeSchoolId:a,exchangeId:ex1,reportId,reason:'book_condition'})).status,'committed');
  assert.equal((await go(B,'transition',{exchangeSchoolId:a,exchangeId:ex1,event:{id:id(68),action:'accept',expectedVersion:0,agreementAmountXaf:1500,agreementPayer:'proposer'}})).reason,'DISPUTE_PENDING');
  assert.equal((await go(modA,'reviewExchangeReport',{reportId,expectedVersion:0,outcome:'resolved',reviewRef:id(69)})).status,'committed');
  const accept=(x,n)=>go(B,'transition',{exchangeSchoolId:a,exchangeId:x,event:{id:id(n),action:'accept',expectedVersion:0,agreementAmountXaf:1500,agreementPayer:'proposer'}});
  const outcomes=await Promise.all([accept(ex1,30),accept(ex2,31)]);assert.equal(outcomes.filter(x=>x.status==='committed').length,1);assert.equal(outcomes.filter(x=>x.status==='rejected').length,1);
  const winner=outcomes[0].status==='committed'?ex1:ex2,who=winner===ex1?A:A2;
  assert.equal((await go(who,'propose',{exchangeId:winner,targetSchoolId:b,otherOfferId:offer})).replayed,true);
  assert.equal((await go(who,'transition',{exchangeId:winner,event:{id:id(32),action:'confirm_handover',expectedVersion:1,paymentDeclared:true}})).status,'committed');
  const done=await go(B,'transition',{exchangeSchoolId:a,exchangeId:winner,event:{id:id(33),action:'confirm_handover',expectedVersion:2,paymentDeclared:true}});assert.equal(done.exchange.state,'completed');assert.equal(done.exchange.paymentVerified,false);
  // Bounded concurrency and cursor traversal; not a production capacity benchmark.
  const start=Date.now();for(let n=100;n<124;n++)assert.equal((await go(B,'publish',{offer:{id:id(n),yearId:year,mode:'donation',visibility:'network',items:[{catalogueId:bookB,condition:'good',annotated:false,missingPages:false}],wanted:[]}})).status,'committed');
  const pages=[];let cursor;do{const page=await go(A2,'browse',{yearId:year,network:true,mode:'donation',pageSize:7,...(cursor?{cursor}:{})});assert.equal(page.status,'available');assert.ok(page.offers.length<=7);pages.push(...page.offers.map(o=>o.id));cursor=page.nextCursor}while(cursor);
  assert.equal(pages.length,24);assert.equal(new Set(pages).size,24);
  assert.equal((await go(A2,'browse',{yearId:year,network:true,pageSize:51})).reason,'PAGE');
  assert.equal((await go(A2,'browse',{yearId:year,network:false,pageSize:7,cursor:{schoolId:b,offerId:id(100)}})).reason,'PAGE_SCOPE');
  const parallel=await Promise.all(Array.from({length:8},()=>go(A2,'browse',{yearId:year,network:true,mode:'donation',pageSize:7})));
  assert.ok(parallel.every(p=>p.status==='available'&&p.offers.length===7));console.log('BOOKS_BOUNDED_LOAD 24 offers / 8 concurrent reads / cursor traversal',Date.now()-start,'ms');
  await pool.query('UPDATE campus_books_candidate.parent_grants SET active=false WHERE school_id=$1 AND actor_id=$2',[a,buyer]);assert.equal((await go(A,'mine')).reason,'PARENT_GRANT');
  const http=createBookExchangeHttp({origin,service:{execute:(req,action,args)=>go(A2,action,args)}});const res=await http(new Request(origin+'/api/campus/book-exchange',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action:'mine'})}));assert.equal(res.status,200);

  // Isolated schema fixture mirrors the audited hosted family inbox contract; never contacts production.
  await pool.query("CREATE SCHEMA famille_core; CREATE TABLE famille_core.applications(id uuid PRIMARY KEY,code text,status text); CREATE TABLE famille_core.memberships(user_id uuid,organization_id uuid,app_id uuid,status text); CREATE TABLE famille_core.notification_preferences(user_id uuid,app_id uuid,channel text,enabled boolean,PRIMARY KEY(user_id,app_id,channel)); CREATE TABLE famille_core.notifications(id uuid PRIMARY KEY,user_id uuid,app_id uuid,event_code text,title_key text,body_key text,payload jsonb)");
  const app=id(74);await pool.query("INSERT INTO famille_core.applications VALUES($1,'campus237','active')",[app]);
  await pool.query("INSERT INTO famille_core.memberships VALUES($1,$2,$3,'active')",[buyer2,org,app]);
  await pool.query("INSERT INTO famille_core.notification_preferences VALUES($1,$2,'in_app',true)",[buyer2,app]);
  const inbox=createBookFamilyInbox({pool,authorizeRecipient:async(db,{schoolId,recipientId})=>schoolId===a&&recipientId===buyer2?{verified:true,schoolId,recipientId,organizationId:org}:null});
  const outbound={schoolId:a,recipientRef:buyer2,idempotencyKey:'b'.repeat(64),message:'Nouvelle information disponible dans CAMPUS237.'};
  const receipt=await inbox.transport(outbound);assert.equal(receipt.channel,'in_app');assert.equal(await inbox.verifyReceipt(receipt),true);
  assert.equal((await inbox.transport(outbound)).receiptRef,receipt.receiptRef);
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM famille_core.notifications')).rows[0].n,1);
  assert.equal((await inbox.transport({...outbound,schoolId:c})).status,'denied');
  assert.equal(await inbox.verifyReceipt({...receipt,receiptRef:id(999)}),false);
  await pool.query('UPDATE famille_core.notification_preferences SET enabled=false');
  assert.equal((await inbox.transport({...outbound,idempotencyKey:'c'.repeat(64)})).status,'denied');
  assert.equal(await inbox.verifyReceipt(receipt),false);console.log('BOOKS_FAMILY_INBOX PASS verified insertion, idempotence, recipient scope and preference');
  // Mirror hosted role catalogue shape, retain planned app and deny assignment/activation.
  await pool.query("UPDATE famille_core.applications SET status='planned'; CREATE TABLE famille_core.role_catalog(app_id uuid REFERENCES famille_core.applications,role_code text,display_name text NOT NULL,scope_type text NOT NULL,is_system boolean NOT NULL DEFAULT true,can_read_transaction_details boolean NOT NULL DEFAULT false,can_write_transactions boolean NOT NULL DEFAULT false,can_read_financial_aggregates boolean NOT NULL DEFAULT false,can_manage_billing boolean NOT NULL DEFAULT false,is_platform_admin boolean NOT NULL DEFAULT false,is_commercial boolean NOT NULL DEFAULT false,is_partner boolean NOT NULL DEFAULT false,PRIMARY KEY(app_id,role_code));");
  const draft=readFileSync(new URL('../supabase/drafts/campus_books_role_catalog_candidate.sql',import.meta.url),'utf8');
  await pool.query(draft);await pool.query(draft);
  assert.deepEqual((await pool.query("SELECT role_code,scope_type,is_platform_admin,can_write_transactions FROM famille_core.role_catalog ORDER BY role_code")).rows,[{role_code:'director',scope_type:'location',is_platform_admin:false,can_write_transactions:false},{role_code:'parent',scope_type:'location',is_platform_admin:false,can_write_transactions:false}]);
  assert.equal((await pool.query("SELECT status FROM famille_core.applications WHERE code='campus237'")).rows[0].status,'planned');
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM famille_core.memberships')).rows[0].n,1);
  console.log('BOOKS_ROLE_CATALOG PASS two location roles, no new memberships, app remains planned');
  // Dedicated read-path scalability fixture, after mutation assertions. No production data.
  const template=(await pool.query("SELECT body FROM campus_books_candidate.ledger WHERE school_id=$1 AND kind='offers' AND record_id=$2",[b,id(100)])).rows[0].body;
  await pool.query("INSERT INTO campus_books_candidate.ledger(school_id,kind,record_id,body) SELECT $1,'offers',k,jsonb_set($2::jsonb,'{id}',to_jsonb(k))::text FROM (SELECT '00000000-0000-4000-8000-'||lpad(n::text,12,'0') AS k FROM generate_series(1000,2199) n) q",[b,template]);
  await pool.query("INSERT INTO campus_books_candidate.ledger(school_id,kind,record_id,digest,body) SELECT $1,'events','scale-fixture-'||n,'fixture','{}' FROM generate_series(1,50001) n",[b]);
  const started=Date.now(),query={yearId:year,network:true,mode:'donation',pageSize:50};
  assert.equal((await go(A2,'catalogue')).books.length,1);
  const observed=[];let nextCursor;do{const page=await go(A2,'browse',{...query,...(nextCursor?{cursor:nextCursor}:{})});assert.equal(page.status,'available');assert.ok(page.offers.length<=50);observed.push(...page.offers.map(o=>o.id));nextCursor=page.nextCursor}while(nextCursor);
  assert.equal(observed.length,1224);assert.equal(new Set(observed).size,1224);
  const latency=await Promise.all(Array.from({length:32},async()=>{const t=Date.now(),v=await go(A2,'browse',query);assert.equal(v.offers.length,50);return Date.now()-t}));
  latency.sort((a,b)=>a-b);console.log('BOOKS_INDEXED_SCALE PASS 1224 live offers / 50001 unrelated events / 32 concurrent reads',JSON.stringify({totalMs:Date.now()-started,p50:latency[15],p95:latency[30],max:latency[31]}));

  // All these transactions run AFTER more than 50,000 unrelated history rows exist.
  const mutationStarted=Date.now(),newOffer=id(3000),newExchange=id(3001),otherExchange=id(3002),newWatch=id(3003);
  const created=await go(B,'publish',{offer:{id:newOffer,yearId:year,mode:'donation',visibility:'network',items:[{catalogueId:bookB,condition:'good',annotated:false,missingPages:false}],wanted:[]}});assert.equal(created.status,'committed');
  assert.equal((await go(A2,'subscribe',{watch:{id:newWatch,yearId:year,wanted:[bookA],modes:['donation'],network:true,maxPriceXaf:0}})).alertsQueued,1225);
  assert.equal((await go(A2,'propose',{exchangeId:newExchange,targetSchoolId:b,otherOfferId:newOffer})).status,'committed');
  assert.equal((await go(A2,'sendMessage',{exchangeId:newExchange,messageId:id(3004),text:'Manuel disponible ?'})).status,'committed');
  assert.equal((await go(B,'conversation',{exchangeSchoolId:a,exchangeId:newExchange})).messages.length,1);
  assert.equal((await go(A2,'reportExchange',{exchangeId:newExchange,reportId:id(3005),reason:'book_condition'})).status,'committed');
  const acceptNew={exchangeSchoolId:a,exchangeId:newExchange,event:{id:id(3006),action:'accept',expectedVersion:0}};
  assert.equal((await go(B,'transition',acceptNew)).reason,'DISPUTE_PENDING');
  assert.equal((await go(modA,'reviewExchangeReport',{reportId:id(3005),expectedVersion:0,outcome:'resolved',reviewRef:id(3007)})).status,'committed');
  assert.equal((await go(A2,'propose',{exchangeId:otherExchange,targetSchoolId:b,otherOfferId:newOffer})).status,'committed');
  const races=await Promise.all([go(B,'transition',acceptNew),go(B,'transition',{exchangeSchoolId:a,exchangeId:otherExchange,event:{id:id(3008),action:'accept',expectedVersion:0}})]);
  assert.equal(races.filter(x=>x.status==='committed').length,1);assert.equal(races.filter(x=>x.status==='rejected').length,1);
  const accepted=races.find(x=>x.status==='committed').exchange.id;
  const first=await go(A2,'transition',{exchangeId:accepted,event:{id:id(3009),action:'cancel',expectedVersion:1}});assert.equal(first.status,'committed');
  const finalCancel={exchangeSchoolId:a,exchangeId:accepted,event:{id:id(3010),action:'cancel',expectedVersion:2}};
  assert.equal((await go(B,'transition',finalCancel)).exchange.state,'cancelled');
  assert.equal((await go(B,'transition',finalCancel)).replayed,true);
  assert.equal((await go(A2,'mine')).watches.some(w=>w.id===newWatch),true);
  const scaleNoticeWorker=createBookNoticeWorker({pool:runtime,authorizeSchool:async(db,s)=>s===a,authorizeNotice:createBookNoticeAuthorization(),transport:async x=>({idempotencyKey:x.idempotencyKey,status:'delivered',receiptRef:'scale-test-receipt'}),verifyReceipt:async()=>true});
  assert.equal((await scaleNoticeWorker.dispatch({schoolId:a,eventId:'match:'+b+':'+newOffer+':'+newWatch,recipientId:buyer2})).status,'delivered');
  assert.equal((await go(A2,'unsubscribe',{watchId:newWatch})).status,'committed');
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM campus_books_candidate.ledger WHERE school_id=$1 AND kind='notices' AND body::jsonb->>'watchId'=$2",[a,newWatch])).rows[0].n,0);
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM campus_books_candidate.ledger WHERE school_id=$1 AND kind='events' AND record_id LIKE 'scale-fixture-%'",[b])).rows[0].n,50001);
  console.log('BOOKS_TARGETED_MUTATIONS PASS publication, 1225 matches, reservation race, dispute, cancellation replay and unsubscribe above global ledger limit',Date.now()-mutationStarted,'ms');


  // History keyset: traverse a private history exceeding the original 500-row limit.
  const history=[];let historyCursor;do{const page=await go(B,'mine',{section:'offers',pageSize:50,...(historyCursor?{cursor:historyCursor}:{})});assert.equal(page.status,'available');history.push(...page.offers.map(o=>o.id));historyCursor=page.nextCursor}while(historyCursor);
  assert.ok(history.length>=1225);assert.equal(new Set(history).size,history.length);
  assert.equal((await go(B,'mine',{section:'offers',pageSize:10,cursor:{schoolId:a,id:offer}})).reason,'PAGE');
  assert.equal((await go(A2,'mine',{section:'offers',pageSize:50})).offers.length,0);
  const msgPage=await go(B,'conversation',{exchangeSchoolId:a,exchangeId:newExchange,pageSize:1});assert.equal(msgPage.messages.length,1);assert.equal(msgPage.nextCursor,null);
  console.log('BOOKS_PRIVATE_PAGING PASS',history.length,'private offers, no duplicates, cursor scope, conversation page');
  // Terminate the actual database connection after a reservation row has been updated but before commit.
  const crashOffer=id(3200),crashExchange=id(3201),crashEvent=id(3202);
  assert.equal((await go(B,'publish',{offer:{id:crashOffer,yearId:year,mode:'donation',visibility:'network',items:[{catalogueId:bookB,condition:'good',annotated:false,missingPages:false}],wanted:[]}})).status,'committed');
  assert.equal((await go(A2,'propose',{exchangeId:crashExchange,targetSchoolId:b,otherOfferId:crashOffer})).status,'committed');
  let killed=false;
  const crashPool={async connect(){const db=await pool.connect();const pid=db.processID;db.on('error',()=>{});return {async query(q,...rest){const result=await db.query(q,...rest);if(!killed&&typeof q==='string'&&q.startsWith('UPDATE campus_books_candidate.ledger SET')&&rest[0]?.[1]==='offers'){killed=true;assert.equal((await pool.query('SELECT pg_terminate_backend($1) AS ok',[pid])).rows[0].ok,true);throw Error('TEST_CONNECTION_INTERRUPTED')}return result},release(e){db.release(e||true)}}}};
  const interrupted=createBookExchangePostgres({pool:crashPool,authorize:async(db,req)=>req.session});
  const acceptCrash={exchangeSchoolId:a,exchangeId:crashExchange,event:{id:crashEvent,action:'accept',expectedVersion:0}};
  await assert.rejects(interrupted.execute({session:B},'transition',acceptCrash));assert.equal(killed,true);
  const inspect=async(s,kind,k)=>JSON.parse((await pool.query("SELECT body FROM campus_books_candidate.ledger WHERE school_id=$1 AND kind=$2 AND record_id=$3",[s,kind,k])).rows[0].body);
  assert.equal((await inspect(b,'offers',crashOffer)).state,'published');assert.equal((await inspect(a,'exchanges',crashExchange)).state,'proposed');
  assert.equal((await pool.query("SELECT 1 FROM campus_books_candidate.ledger WHERE school_id=$1 AND kind='events' AND record_id=$2",[a,crashEvent])).rowCount,0);
  assert.equal((await go(B,'transition',acceptCrash)).exchange.state,'accepted');assert.equal((await go(B,'transition',acceptCrash)).replayed,true);
  console.log('BOOKS_INTERRUPTED_TRANSACTION PASS actual backend termination, rollback, same-event retry and replay');
  // Revoke the convention without granting access to former partner records.
  await pool.query("UPDATE campus_books_candidate.schools SET network_enabled=false WHERE school_id=$1",[b]);
  try{
   assert.equal((await go(B,'conversation',{exchangeSchoolId:a,exchangeId:crashExchange})).status,'rejected');
   assert.equal((await go(A2,'mine',{section:'exchanges',pageSize:50})).exchanges.some(x=>x.id===crashExchange),false);
   assert.equal((await go(B,'networkHoldQueue')).reason,'SESSION');
   const qA=await go(modA,'networkHoldQueue'),qB=await go(modB,'networkHoldQueue');
   const hA=qA.holds.find(x=>x.id===crashExchange),hB=qB.holds.find(x=>x.id===crashOffer);assert.ok(hA&&hB);
   assert.equal(qB.holds.some(x=>x.id===crashExchange),false);assert.equal(qA.holds.some(x=>x.id===crashOffer),false);
   assert.equal(Object.hasOwn(hA,'offerSchools'),false);assert.equal(Object.hasOwn(hB,'ownerId'),false);
   const reviewHold={kind:'offers',referenceId:crashOffer,eventId:id(3203),expectedVersion:hB.version,reviewRef:id(3204)};
   assert.equal((await go(modA,'reviewNetworkHold',reviewHold)).status,'rejected');
   const reviewed=await go(modB,'reviewNetworkHold',reviewHold);assert.equal(reviewed.hold.mediation,'coordination_required');assert.equal(reviewed.reservationReleased,false);
   assert.equal((await go(modB,'reviewNetworkHold',reviewHold)).replayed,true);
   assert.equal((await inspect(b,'offers',crashOffer)).state,'reserved');
   assert.equal((await go(A2,'transition',{exchangeId:crashExchange,event:{id:id(3205),action:'confirm_handover',expectedVersion:1}})).status,'rejected');
  }finally{await pool.query("UPDATE campus_books_candidate.schools SET network_enabled=true WHERE school_id=$1",[b])}
  console.log('BOOKS_NETWORK_HOLD PASS revoked convention, separate local moderation, no release or cross-school data');
  // Local listing moderation and meeting planning use the same authoritative ledger.
  const mOffer=id(3300),mExchange=id(3301),mReport=id(3302),reviewer2={...modB,actorId:id(3303)};
  const B2=session(b,buyer2); // independent local verified parent fixture
  await pool.query("INSERT INTO campus_books_candidate.parent_grants VALUES($1,$2,$3,true,true,now()+interval '1 hour') ON CONFLICT(school_id,actor_id) DO UPDATE SET active=true,adult_verified=true,expires_at=excluded.expires_at",[b,buyer2,id(21)]);
  assert.equal((await go(B,'publish',{offer:{id:mOffer,yearId:year,mode:'donation',visibility:'school',items:[{catalogueId:bookB,condition:'good',annotated:false,missingPages:false}],wanted:[]}})).status,'committed');
  assert.equal((await go(A2,'reportOffer',{offerId:mOffer,reportId:mReport,reason:'privacy'})).status,'rejected');
  assert.equal((await go(B2,'reportOffer',{offerId:mOffer,reportId:mReport,reason:'privacy'})).status,'committed');
  assert.equal((await go(modB,'offerReviewQueue')).reports.some(x=>x.id===mReport),true);
  const decision={reportId:mReport,expectedVersion:0,offerVersion:0,outcome:'suspended',reviewRef:id(3304)};
  assert.equal((await go(modA,'reviewOfferReport',decision)).status,'rejected');
  assert.equal((await go(modB,'reviewOfferReport',decision)).offerState,'suspended');
  assert.equal((await go(B2,'browse',{yearId:year,pageSize:50})).offers.some(x=>x.id===mOffer),false);
  assert.equal((await go(B2,'propose',{exchangeId:mExchange,otherOfferId:mOffer})).status,'rejected');
  assert.equal((await go(B,'appealOffer',{offerId:mOffer,expectedVersion:1,eventId:id(3305)})).appeal,'pending');
  const appeal={offerId:mOffer,expectedVersion:2,outcome:'restored',reviewRef:id(3306)};
  assert.equal((await go(modB,'reviewOfferAppeal',appeal)).status,'rejected');
  assert.equal((await go(reviewer2,'offerReviewQueue')).appeals.some(x=>x.id===mOffer),true);
  assert.equal((await go(reviewer2,'reviewOfferAppeal',appeal)).offerState,'published');
  assert.equal((await go(B2,'propose',{exchangeId:mExchange,otherOfferId:mOffer})).status,'committed');
  assert.equal((await go(B,'transition',{exchangeId:mExchange,event:{id:id(3307),action:'accept',expectedVersion:0}})).status,'committed');
  const plan={exchangeId:mExchange,eventId:id(3308),expectedVersion:1,meetingAction:'propose',at:Date.now()+86400000,venue:'public_place'};
  assert.equal((await go(B2,'planMeeting',plan)).meetingState,'proposed');
  assert.equal((await go(B2,'planMeeting',plan)).replayed,true);
  const meetAccept={exchangeId:mExchange,eventId:id(3309),expectedVersion:2,meetingAction:'accept'};
  assert.equal((await go(B2,'planMeeting',meetAccept)).status,'rejected');
  assert.equal((await go(B,'planMeeting',meetAccept)).meetingState,'confirmed');
  assert.equal((await go(B,'meeting',{exchangeId:mExchange})).meeting.state,'confirmed');
  assert.equal((await go(A2,'meeting',{exchangeSchoolId:b,exchangeId:mExchange})).status,'rejected');
  assert.equal((await go(B,'planMeeting',{exchangeId:mExchange,eventId:id(3310),expectedVersion:3,meetingAction:'cancel'})).meetingState,'cancelled');
  assert.equal((await inspect(b,'offers',mOffer)).state,'reserved');
  console.log('BOOKS_LISTING_MEETING PASS local suspension, independent appeal, bilateral meeting, replay, no release');
  // Partial barter: exact subset and explicit counterparty consent, never implicit release.
  const second=id(3320),third=id(3321),left=id(3322),right=id(3323),partialExchange=id(3324);
  await pool.query("INSERT INTO campus_books_candidate.catalogue(school_id,year_id,id,title,grade,subject,edition,approved) VALUES($1,$2,$3,'Livre complémentaire','4e','math','2026',true),($1,$2,$4,'Livre restant','4e','math','2026',true)",[b,year,second,third]);
  const item=k=>({catalogueId:k,condition:'good',annotated:false,missingPages:false});
  assert.equal((await go(B2,'publish',{offer:{id:left,yearId:year,mode:'barter',allowPartial:true,items:[item(second),item(third)],wanted:[bookB]}})).status,'committed');
  assert.equal((await go(B,'publish',{offer:{id:right,yearId:year,mode:'barter',allowPartial:true,items:[item(bookB)],wanted:[second]}})).status,'committed');
  const selection={own:[second],other:[bookB]},partialArgs={exchangeId:partialExchange,ownOfferId:left,otherOfferId:right,partial:selection};
  assert.equal((await go(B2,'propose',{...partialArgs,partial:{own:[third],other:[bookB]}})).status,'rejected');
  assert.equal((await go(B2,'propose',partialArgs)).exchange.partial.own[0],second);
  assert.equal((await go(B2,'propose',partialArgs)).replayed,true);
  const acceptPartial={exchangeId:partialExchange,event:{id:id(3325),action:'accept',expectedVersion:0}};
  assert.equal((await go(B,'transition',acceptPartial)).status,'rejected');
  assert.equal((await go(B,'transition',{...acceptPartial,event:{...acceptPartial.event,partialConsent:selection}})).exchange.state,'accepted');
  assert.equal((await inspect(b,'offers',left)).state,'reserved');
  assert.equal((await go(B2,'transition',{exchangeId:partialExchange,event:{id:id(3326),action:'confirm_handover',expectedVersion:1}})).status,'committed');
  assert.equal((await go(B,'transition',{exchangeId:partialExchange,event:{id:id(3327),action:'confirm_handover',expectedVersion:2}})).exchange.state,'completed');
  const disposition=(await inspect(b,'offers',left)).partialDisposition;
  assert.deepEqual(disposition,{transferred:[second],remaining:[third],relistRequired:true});
  assert.equal((await inspect(b,'offers',left)).state,'exchanged');
  console.log('BOOKS_PARTIAL_BARTER PASS explicit subset, bilateral consent, reservation, handover and remainder');

  // Cross-school partial barter with distinct local references and official equivalence.
  const aSecond=id(3400),aThird=id(3401),eqSecond=id(3402),eqThird=id(3403),networkLeft=id(3404),networkRight=id(3405),networkExchange=id(3406);
  await pool.query("UPDATE campus_books_candidate.catalogue SET exchange_key=CASE WHEN id=$1 THEN $3::uuid ELSE $4::uuid END,equivalence_approved=true WHERE school_id=$5 AND id IN ($1,$2)",[second,third,eqSecond,eqThird,b]);
  await pool.query("INSERT INTO campus_books_candidate.catalogue(school_id,year_id,id,title,grade,subject,edition,exchange_key,equivalence_approved,approved) VALUES($1,$2,$3,'Livre complémentaire','4e','math','2026',$5,true,true),($1,$2,$4,'Livre restant','4e','math','2026',$6,true,true)",[a,year,aSecond,aThird,eqSecond,eqThird]);
  assert.equal((await go(A2,'publish',{offer:{id:networkLeft,yearId:year,mode:'barter',visibility:'network',allowPartial:true,items:[item(bookA),item(aThird)],wanted:[aSecond]}})).status,'committed');
  assert.equal((await go(B,'publish',{offer:{id:networkRight,yearId:year,mode:'barter',visibility:'network',allowPartial:true,items:[item(second)],wanted:[bookB]}})).status,'committed');
  const np={own:[bookA],other:[second]},nargs={exchangeId:networkExchange,ownOfferId:networkLeft,otherOfferId:networkRight,targetSchoolId:b,partial:np};
  assert.equal((await go(A2,'propose',{...nargs,partial:{own:[aThird],other:[second]}})).status,'rejected');
  assert.equal((await go(A2,'propose',nargs)).exchange.partial.other[0],second);
  const naccept={exchangeSchoolId:a,exchangeId:networkExchange,event:{id:id(3407),action:'accept',expectedVersion:0,partialConsent:np}};
  await pool.query("UPDATE campus_books_candidate.schools SET network_enabled=false WHERE school_id=$1",[b]);
  assert.equal((await go(B,'transition',naccept)).status,'rejected');
  await pool.query("UPDATE campus_books_candidate.schools SET network_enabled=true WHERE school_id=$1",[b]);
  assert.equal((await go(B,'transition',naccept)).exchange.state,'accepted');
  console.log('BOOKS_NETWORK_PARTIAL PASS equivalent local references, reciprocal opt-in and revocation gate');
  // Independently verified consent ports simulated, real SQL cancellation/locks and tombstone.
  const approvals=[id(3410),id(3411),id(3412),id(3413)],coordinator=id(3414);let allowSecond=false;
  const mediation=createBookBilateralMediation({pool,authorizeCoordinator:async(db,q)=>({verified:true,actorId:coordinator,schoolIds:q.schoolIds,expiresAt:Date.now()+600000}),verifyApproval:async(db,q)=>q.approvalRef===approvals[3]&&!allowSecond?null:{verified:true,role:q.role,schoolId:q.schoolId,approvalRef:q.approvalRef,digest:q.digest,actorId:q.actorId??(q.schoolId===a?id(3415):id(3416)),expiresAt:Date.now()+600000}});
  const closeCase={schoolId:a,partnerSchoolId:b,exchangeId:networkExchange,eventId:id(3417),expectedVersion:1,approvalRefs:approvals};
  assert.equal((await mediation.cancel(closeCase)).reason,'NETWORK_ACTIVE');
  await pool.query("UPDATE campus_books_candidate.schools SET network_enabled=false WHERE school_id=$1",[b]);
  try{
   assert.equal((await mediation.cancel(closeCase)).reason,'APPROVAL_REQUIRED');
   assert.equal((await inspect(b,'offers',networkRight)).state,'reserved');
   allowSecond=true;const closed=await mediation.cancel(closeCase);assert.equal(closed.state,'cancelled');assert.equal(closed.offersRepublished,false);assert.equal((await mediation.cancel(closeCase)).replayed,true);
   assert.equal((await inspect(a,'offers',networkLeft)).state,'withdrawn');assert.equal((await inspect(b,'offers',networkRight)).reservation,null);
   assert.equal((await go(B,'conversation',{exchangeSchoolId:a,exchangeId:networkExchange})).status,'rejected');
  }finally{await pool.query("UPDATE campus_books_candidate.schools SET network_enabled=true WHERE school_id=$1",[b])}
  console.log('BOOKS_BILATERAL_MEDIATION PASS four approvals, missing approval rollback, withdrawal and replay without network restoration');
  // Retention: synthetic local listing, expired photo, independent legal-hold decision.
  const retOffer=id(3420),retPhoto=id(3421),heldPhoto=id(3422);
  assert.equal((await go(B,'publish',{offer:{id:retOffer,yearId:year,mode:'donation',items:[item(bookB)],wanted:[]}})).status,'committed');
  for(const photoId of [retPhoto,heldPhoto])assert.equal((await go(B,'stagePhoto',{offerId:retOffer,photoId,base64:image})).status,'committed');
  assert.equal((await go(B,'withdraw',{offerId:retOffer,expectedVersion:0})).status,'committed');
  await pool.query("UPDATE campus_books_candidate.ledger SET body=jsonb_set(body::jsonb,'{at}',to_jsonb($1::bigint))::text WHERE school_id=$2 AND kind='photos' AND record_id=ANY($3::text[])",[Date.now()-90*86400000,b,[retPhoto,heldPhoto]]);
  const retention=createBookRetention({pool,authorizeSchool:async(db,s)=>({verified:s===b,schoolId:s,expiresAt:Date.now()+600000}),readPolicy:async(db,s)=>({approved:true,schoolId:s,revision:id(3423),noticeDays:30,photoDays:30}),canErase:async(db,q)=>q.kind==='photo'&&q.recordId===retPhoto});
  assert.equal((await retention.run({schoolId:a})).reason,'RETENTION_POLICY');
  const dry=await retention.run({schoolId:b});assert.equal(dry.eligible,1);assert.equal(dry.erased,0);
  assert.equal((await pool.query("SELECT 1 FROM campus_books_candidate.photo_bytes WHERE school_id=$1 AND photo_id=$2",[b,retPhoto])).rowCount,1);
  assert.equal((await retention.run({schoolId:b,dryRun:false})).erased,1);
  assert.equal((await inspect(b,'photos',retPhoto)).state,'removed');
  assert.equal((await pool.query("SELECT 1 FROM campus_books_candidate.photo_bytes WHERE school_id=$1 AND photo_id=$2",[b,retPhoto])).rowCount,0);
  assert.equal((await pool.query("SELECT 1 FROM campus_books_candidate.photo_bytes WHERE school_id=$1 AND photo_id=$2",[b,heldPhoto])).rowCount,1);
  assert.equal((await retention.run({schoolId:b,dryRun:false})).erased,0);
  let policyReads=0;
  const revokedPolicy=createBookRetention({pool,authorizeSchool:async(db,s)=>({verified:true,schoolId:s,expiresAt:Date.now()+600000}),readPolicy:async(db,s)=>({approved:++policyReads===1,schoolId:s,revision:id(3423),noticeDays:30,photoDays:30}),canErase:async()=>true});
  assert.equal((await revokedPolicy.run({schoolId:b,dryRun:false})).reason,'RETENTION_AUTH');
  assert.equal((await pool.query("SELECT 1 FROM campus_books_candidate.photo_bytes WHERE school_id=$1 AND photo_id=$2",[b,heldPhoto])).rowCount,1);
  console.log('BOOKS_RETENTION_REVOKED_POLICY PASS fail closed before erasure');

  console.log('BOOKS_RETENTION PASS dry-run, school deny, photo bytes erased, legal hold preserved and replay tombstone');
  // Durable notification delivery tombstone survives removal of its old message body.
  const oldNotice='retention-fixture-'+id(3424);
  await pool.query("INSERT INTO campus_books_candidate.ledger(school_id,kind,record_id,recipient,body) VALUES($1,'notices',$2,$3,$4)",[b,oldNotice,seller,JSON.stringify({template:'book_exchange_match',lockScreenText:'Nouvelle information disponible dans CAMPUS237.',deliveryConfirmed:false})]);
  await pool.query("INSERT INTO campus_books_candidate.delivery_attempts(school_id,event_id,recipient,state,attempts,lease_token,lease_until,receipt_ref) VALUES($1,$2,$3,'delivered',1,$4,now()-interval '90 days','fixture-receipt')",[b,oldNotice,seller,id(3425)]);
  const noticeRetention=createBookRetention({pool,authorizeSchool:async(db,s)=>({verified:s===b,schoolId:s,expiresAt:Date.now()+600000}),readPolicy:async(db,s)=>({approved:true,schoolId:s,revision:id(3423),noticeDays:30,photoDays:30}),canErase:async(db,q)=>q.kind==='notice'&&q.recordId===oldNotice});
  assert.equal((await noticeRetention.run({schoolId:b,dryRun:false})).erased,1);
  assert.equal((await pool.query("SELECT 1 FROM campus_books_candidate.ledger WHERE school_id=$1 AND kind='notices' AND record_id=$2",[b,oldNotice])).rowCount,0);
  assert.equal((await pool.query("SELECT 1 FROM campus_books_candidate.delivery_attempts WHERE school_id=$1 AND event_id=$2 AND state='delivered'",[b,oldNotice])).rowCount,1);
  console.log('BOOKS_NOTICE_RETENTION PASS delivery tombstone preserved');
  // Listing abuse: replay is allowed, repeat of a closed report on the same listing version is not.
  const abuseOffer=id(3430),abuseReport=id(3431);
  assert.equal((await go(B,'publish',{offer:{id:abuseOffer,yearId:year,mode:'donation',items:[item(bookB)],wanted:[]}})).status,'committed');
  const abuseArgs={offerId:abuseOffer,reportId:abuseReport,reason:'privacy'};
  assert.equal((await go(B2,'reportOffer',abuseArgs)).status,'committed');
  assert.equal((await go(B2,'reportOffer',abuseArgs)).replayed,true);
  assert.equal((await go(modB,'reviewOfferReport',{reportId:abuseReport,expectedVersion:0,offerVersion:0,outcome:'dismissed',reviewRef:id(3432)})).status,'committed');
  assert.equal((await go(B2,'reportOffer',{...abuseArgs,reportId:id(3433)})).reason,'REPORT_PENDING');
  // Existing listing reports by this actor count toward the daily cap.
  let capped=false;for(let i=0;i<12;i++){const oid=id(3440+i),rid=id(3460+i);assert.equal((await go(B,'publish',{offer:{id:oid,yearId:year,mode:'donation',items:[item(bookB)],wanted:[]}})).status,'committed');const r=await go(B2,'reportOffer',{offerId:oid,reportId:rid,reason:'other'});if(r.reason==='REPORT_RATE'){capped=true;break}assert.equal(r.status,'committed')}
  assert.equal(capped,true);console.log('BOOKS_REPORT_RATE PASS same-version duplicate and daily cap');
  const tr=id(3480),trEvent=id(3481);
  assert.equal((await go(B2,'reportExchange',{exchangeId:mExchange,reportId:tr,reason:'book_condition'})).status,'committed');
  assert.equal((await go(modB,'reviewExchangeReport',{reportId:tr,expectedVersion:0,outcome:'resolved',reviewRef:id(3482)})).status,'committed');
  const trAppeal={exchangeId:mExchange,reportId:tr,eventId:trEvent,expectedVersion:1};
  assert.equal((await go(B2,'appealExchangeReport',trAppeal)).report.appeal,'pending');
  assert.equal((await go(B2,'appealExchangeReport',trAppeal)).replayed,true);
  assert.equal((await go(B,'transition',{exchangeId:mExchange,event:{id:id(3483),action:'confirm_handover',expectedVersion:4}})).reason,'DISPUTE_PENDING');
  const trReview={reportId:tr,expectedVersion:2,outcome:'reopened',reviewRef:id(3484)};
  assert.equal((await go(modB,'reviewExchangeAppeal',trReview)).status,'rejected');
  assert.equal((await go(reviewer2,'exchangeAppealQueue')).appeals.some(v=>v.id===tr),true);
  assert.equal((await go(reviewer2,'reviewExchangeAppeal',trReview)).report.state,'pending');
  assert.equal((await inspect(b,'offers',mOffer)).state,'reserved');
  console.log('BOOKS_TRANSACTION_APPEAL PASS independent review, replay, dispute freeze and no reservation release');


  // End-to-end operational composition on isolated PostgreSQL only.
  const keyId=id(3100),keypair=generateKeyPairSync('ed25519'),now=Date.now();
  const sourceDoc={purpose:'campus237.books.approved-source.v1',schoolId:c,sourceRef,keyId,organizationId:org,issuedAt:now-1000,expiresAt:now+600000,snapshot:{complete:true,sourceRef,revision:3,school:{schoolId:c,organizationId:org,networkEnabled:false,peers:[]},parents:[buyer,seller].map(actorId=>({schoolId:c,actorId,childRef:id(21),active:true,adultVerified:true,expiresAt:now+600000})),years:[{schoolId:c,id:year,label:'2026/2027',approved:true}],books:[{schoolId:c,yearId:year,id:bookA,title:'Manuel',grade:'4e',subject:'math',edition:'2026',author:'Auteur test',publisher:'Éditeur test',approved:true,equivalenceApproved:false}]}};
  const signed=doc=>{const payload=JSON.stringify(doc);return {schoolId:c,sourceRef,keyId,payload,signature:sign(null,Buffer.from(payload),keypair.privateKey).toString('base64')}};
  let keyActive=true;
  const resolveKey=async()=>({active:keyActive,schoolId:c,sourceRef,organizationId:org,expiresAt:now+600000,publicKey:keypair.publicKey.export({type:'spki',format:'pem'})});
  const disabledOps=createBookOperations({schoolIds:[c]});assert.equal((await disabledOps.tick()).status,'disabled');assert.equal((await disabledOps.importSource(signed(sourceDoc))).status,'disabled');
  await pool.query("CREATE TABLE famille_core.locations(id uuid PRIMARY KEY,organization_id uuid,status text,deleted_at timestamptz); CREATE TABLE famille_core.organization_apps(organization_id uuid,app_id uuid,status text);");
  await pool.query("INSERT INTO famille_core.locations VALUES($1,$2,'active',NULL)",[c,org]);await pool.query("INSERT INTO famille_core.organization_apps VALUES($1,$2,'active')",[org,app]);
  const ops=createBookOperations({schoolIds:[c],sourcePool:pool,workerPool:pool,inboxPool:pool,resolveKey,enabled:true});
  assert.equal((await ops.importSource(signed(sourceDoc))).reason,'SOURCE_SCOPE'); // planned application
  await pool.query("UPDATE famille_core.applications SET status='active'"); // isolated fixture, not hosted
  const envelope=signed(sourceDoc);
  assert.equal((await ops.importSource({...envelope,payload:envelope.payload+' '})).reason,'SOURCE_SCOPE');
  assert.equal((await ops.importSource(signed({...sourceDoc,expiresAt:now-1}))).reason,'SIGNED_SOURCE_SCOPE');
  assert.equal((await ops.importSource({...envelope,schoolId:a})).reason,'OPERATIONS_SCOPE');
  assert.equal((await ops.importSource(envelope)).status,'committed');
  assert.equal((await ops.importSource(envelope)).replayed,true);
  keyActive=false;assert.equal((await ops.importSource(envelope)).reason,'SOURCE_SCOPE');keyActive=true;
  await pool.query("INSERT INTO famille_core.memberships VALUES($1,$2,$3,'active')",[buyer,org,app]);
  await pool.query("INSERT INTO famille_core.notification_preferences VALUES($1,$2,'in_app',true)",[buyer,app]);
  const bibliography=await go(session(c,buyer),'catalogue');assert.equal(bibliography.books.length,1);assert.equal(bibliography.books[0].author,'Auteur test');assert.equal(bibliography.books[0].publisher,'Éditeur test');
  const watchC=id(3101),offerC=id(3102);
  assert.equal((await go(session(c,buyer),'subscribe',{watch:{id:watchC,yearId:year,wanted:[bookA],modes:['donation'],network:false}})).status,'committed');
  assert.equal((await go(session(c,seller),'publish',{offer:{id:offerC,yearId:year,mode:'donation',visibility:'school',items:[{catalogueId:bookA,condition:'good',annotated:false,missingPages:false}],wanted:[]}})).alertsQueued,1);
  const batchC=await ops.tick();assert.equal(batchC.delivered,1);assert.equal(batchC.errors,0);assert.equal((await ops.tick()).scanned,0);
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM famille_core.notifications WHERE user_id=$1 AND payload->>'schoolId'=$2",[buyer,c])).rows[0].n,1);

  // Full SQL identity resolution + real HTTP handler, synthetic signed-claims verifier only.
  await pool.query("ALTER TABLE famille_core.memberships ADD COLUMN id uuid DEFAULT gen_random_uuid(); CREATE SCHEMA auth; CREATE SCHEMA famille_private; CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid,tag text,not_after timestamptz); CREATE TABLE famille_private.account_devices(id uuid PRIMARY KEY,auth_session_id uuid,user_id uuid,app_code text,status text,organization_id uuid,location_id uuid); CREATE TABLE famille_core.role_assignments(membership_id uuid,app_id uuid,organization_id uuid,role_code text,status text,starts_at timestamptz,expires_at timestamptz,location_id uuid);");
  const authSession=id(3110),device=id(3111),token='synthetic.campus.verified.token.0001';
  await pool.query("INSERT INTO auth.sessions VALUES($1,$2,'famille:campus237',now()+interval '1 hour')",[authSession,buyer]);
  await pool.query("INSERT INTO famille_private.account_devices VALUES($1,$2,$3,'campus237','active',$4,$5)",[device,authSession,buyer,org,c]);
  await pool.query("INSERT INTO famille_core.role_assignments SELECT id,app_id,organization_id,'parent','active',now()-interval '1 minute',now()+interval '1 hour',$1 FROM famille_core.memberships WHERE user_id=$2 AND app_id=$3",[c,buyer,app]);
  const claims={iss:origin+'/auth/v1',aud:'authenticated',role:'authenticated',is_anonymous:false,sub:buyer,session_id:authSession,exp:Math.floor(Date.now()/1000)+600};
  const options={authClient:{auth:{getClaims:async t=>({data:{claims:t===token?claims:null}})}},issuer:claims.iss,allowNative:true,readCredential:async req=>req.headers.get('cookie')==='fixture_session=ok'?{token,organizationId:org,siteId:c}:null};
  const authService=createBookExchangePostgres({pool,authorize:createBookParentAuthorizer(options),authorizeModerator:createBookParentAuthorizer({...options,moderator:true})});
  const webApi=createBookExchangeHttp({origin,service:authService}),modApi=createBookExchangeHttp({origin,service:authService,moderation:true});
  const request=(native=false,deviceRef=device,site=c,moderation=false)=>new Request(origin+(moderation?'/api/campus/book-moderation':'/api/campus/book-exchange'),{method:'POST',headers:{origin,'content-type':'application/json',...(native?{authorization:'Bearer '+token,'x-campus-native':'1','x-campus-organization':org,'x-campus-site':site,'x-campus-actor':buyer,'x-campus-device':deviceRef}:{cookie:'fixture_session=ok'})},body:JSON.stringify({action:moderation?'moderationQueue':'catalogue'})});
  assert.equal((await webApi(request())).status,200);
  assert.equal((await webApi(request(true))).status,200);
  assert.equal((await webApi(request(true,id(999)))).status,401);
  assert.equal((await webApi(request(true,device,a))).status,401);
  assert.equal((await modApi(request(true,device,c,true))).status,401);
  await pool.query("UPDATE famille_private.account_devices SET status='revoked' WHERE id=$1",[device]);assert.equal((await webApi(request(true))).status,401);
  console.log('BOOKS_AUTH_HTTP PASS actual SQL identity, cookie and native bearer, wrong scope and revocation; claims fixture only');
  const readiness=await inspectBookReadiness({pool,schoolIds:[c]});assert.equal(readiness.status,'database_ready');assert.equal(readiness.goLiveAuthorized,false);
  // Adversarial privilege drift in the disposable database, restored immediately.
  const hasApi=(await pool.query("SELECT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') AS ok")).rows[0].ok;
  if(hasApi){
   await pool.query('GRANT campus_books_runtime TO authenticated WITH INHERIT FALSE, SET TRUE');
   try{const bad=await inspectBookReadiness({pool,schoolIds:[c]});assert.equal(bad.status,'blocked');assert.equal(bad.checks.noApiInheritedAccess,false)}finally{await pool.query('REVOKE campus_books_runtime FROM authenticated')}
  }
  await pool.query('GRANT UPDATE ON campus_books_candidate.parent_grants TO campus_books_runtime');
  try{const bad=await inspectBookReadiness({pool,schoolIds:[c]});assert.equal(bad.status,'blocked');assert.equal(bad.checks.sourceRuntimeSeparated,false)}finally{await pool.query('REVOKE UPDATE ON campus_books_candidate.parent_grants FROM campus_books_runtime')}
  assert.equal((await inspectBookReadiness({pool,schoolIds:[c]})).status,'database_ready');
  console.log('BOOKS_PRIVILEGE_DRIFT PASS role escalation and source write drift fail closed, grants restored');

  const removed={...sourceDoc,snapshot:{...sourceDoc.snapshot,revision:4,parents:[]}};assert.equal((await ops.importSource(signed(removed))).status,'committed');
  assert.equal((await go(session(c,buyer),'catalogue')).reason,'PARENT_GRANT');
  const blocked=await inspectBookReadiness({pool,schoolIds:[c]});assert.equal(blocked.status,'blocked');assert.equal(blocked.checks.sourcesPresent,false);console.log('BOOKS_READINESS PASS fail-closed after revocation, no automatic go-live');
  console.log('BOOKS_SIGNED_OPERATIONS PASS signed source, planned/active gate, tamper, expiry, key revocation, actual isolated inbox insertion, dedupe, source revocation');
 }finally{await pool.end()}
});
test('identity authorizer requires verified family parent role and binds organization/site/device',async()=>{
 const claims={iss:origin+'/auth/v1',aud:'authenticated',role:'authenticated',is_anonymous:false,sub:buyer,session_id:id(40),exp:Math.floor(Date.now()/1000)+600};
 const row={user_id:buyer,session_id:id(40),app_code:'campus237',app_status:'active',organization_id:org,site_id:a,device_id:id(20),device_status:'active',role_code:'parent',expires_ms:null};
 let current=row;const authorize=createBookParentAuthorizer({authClient:{auth:{getClaims:async()=>({data:{claims}})}},issuer:claims.iss,readCredential:async()=>({token:'test',organizationId:org,siteId:a})});
 const db={query:async()=>({rows:[current]})};assert.equal((await authorize(db,{})).actorId,buyer);current={...row,role_code:'teacher'};assert.equal(await authorize(db,{}),null);
});

test('native bearer opt-in denies mismatched actor/device and never uses cookie fallback',async()=>{
 const token='test.native.credential.0123456789',claims={iss:origin+'/auth/v1',aud:'authenticated',role:'authenticated',is_anonymous:false,sub:buyer,session_id:id(40),exp:Math.floor(Date.now()/1000)+600};
 const row={user_id:buyer,session_id:id(40),app_code:'campus237',app_status:'active',organization_id:org,site_id:a,device_id:id(20),device_status:'active',role_code:'parent',expires_ms:null};
 const db={query:async()=>({rows:[row]})};
 const options={authClient:{auth:{getClaims:async t=>({data:{claims:t===token?claims:null}})}},issuer:claims.iss,readCredential:async()=>{throw Error('COOKIE_FALLBACK')}};
 const request=(device=id(20),actor=buyer)=>new Request(origin+'/api/campus/book-exchange',{headers:{authorization:'Bearer '+token,'x-campus-native':'1','x-campus-organization':org,'x-campus-site':a,'x-campus-actor':actor,'x-campus-device':device}});
 assert.equal(await createBookParentAuthorizer(options)(db,request()),null);
 const auth=createBookParentAuthorizer({...options,allowNative:true});
 assert.equal((await auth(db,request())).actorId,buyer);
 assert.equal(await auth(db,request(id(999))),null);
 assert.equal(await auth(db,request(id(20),buyer2)),null);
});
