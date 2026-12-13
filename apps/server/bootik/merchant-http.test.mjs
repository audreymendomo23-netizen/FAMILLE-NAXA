// Real application HTTP, real fixture PostgreSQL, no provider call or production access.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import pg from 'pg';
const options=(raw,user)=>{
 const u=new URL(raw??'');
 if(!['postgresql:','postgres:'].includes(u.protocol)||!['localhost','127.0.0.1'].includes(u.hostname)
  ||u.pathname!=='/bootik_release_candidate'||u.username!==user||u.search||u.hash)throw Error('BOOTIK_LOCAL_WORKER_FIXTURE_REQUIRED');
 return {connectionString:raw,max:1};
};

const waitForListening=async(child,base)=>{
 for(let tries=0;tries<80;tries++){
  if(child.exitCode!==null||child.signalCode!==null)throw Error('BOOTIK_MERCHANT_HTTP_EXITED');
  try{const r=await fetch(base+'/capture-credit',{signal:AbortSignal.timeout(400)});if(r.status===404)return;}catch{}
  await delay(100);
 }
 throw Error('BOOTIK_MERCHANT_HTTP_NOT_READY');
};
test('merchant HTTP uses the scoped worker, rejects the wrong proof, reconciles exactly once, and never exposes refund', {timeout:30000}, async()=>{
 const admin=new pg.Pool(options(process.env.BOOTIK_MERCHANT_FIXTURE_ADMIN_URL,'postgres'));
 const worker=options(process.env.BOOTIK_MERCHANT_FIXTURE_WORKER_URL,'bootik_worker_fixture');
 const Q=(x,p)=>admin.query(x,p);
 let child;
 try {
 const {app_id:a}=(await Q('select app_id from bootik.bk_app_registration')).rows[0];
const u=randomUUID(),o=randomUUID(),s=randomUUID(),intent=randomUUID(),key=randomUUID();
await Q('insert into auth.users(id) values($1)',[u]);await Q('insert into bootik.bk_organizations(organization_id,app_id,display_name) values($1,$2,$3)',[o,a,'Sandbox']);
await Q('insert into bootik.bk_locations(id,organization_id,app_id,display_name) values($1,$2,$3,$4)',[s,o,a,'Sandbox']);
await Q('insert into bootik.bk_members values($1,$2,$3,$4,true)',[o,a,u,'manager']);await Q('insert into bootik.bk_member_sites values($1,$2,$3,$4)',[o,a,u,s]);
const token=randomBytes(32).toString('hex'),hash=createHash('sha256').update(token).digest('hex');
 const ref='SANDBOX-'+randomUUID().slice(0,8).toUpperCase(),when=new Date().toISOString();
await Q("insert into bootik.bk_payment_destinations(channel,reference,beneficiary) values('orange_money','BOOTIK-HTTP-SANDBOX','Sandbox') on conflict(channel) do nothing");
 const dest=(await Q("select reference from bootik.bk_payment_destinations where channel='orange_money' and active")).rows[0]?.reference;
 assert.ok(dest==='BOOTIK-HTTP-SANDBOX','Only a synthetic merchant destination is allowed');
await Q("insert into bootik.bk_merchant_devices(token_hash,channel,destination) values($1,'orange_money',$2)",[hash,dest]);
await Q("insert into bootik.bk_payment_intents(id,organization_id,app_id,user_id,location_id,universe,plan,months,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state,request_key) values($1,$2,$3,$4,$5,'retailer','access',1,4000,'orange_money',$6,'Sandbox','Synthetic',now()+interval '1 hour','awaiting_verification',$7)",[intent,o,a,u,s,dest,key]);
await Q("insert into bootik.bk_payer_proofs(intent_id,channel,reference,amount_fcfa,destination,provider_at,evidence_sha) values($1,'orange_money',$2,4000,$3,$4,$5)",[intent,ref,dest,when,randomBytes(32).toString('hex')]);


 const portProbe=createServer().listen(0,'127.0.0.1');
 await once(portProbe,'listening');const {port}=portProbe.address();
 await new Promise((resolve,reject)=>portProbe.close(e=>e?reject(e):resolve()));
 child=spawn(process.execPath,[fileURLToPath(new URL('./payment-index.mjs',import.meta.url))],{
  env:{BOOTIK_PAYMENT_SERVICE_MODE:'merchant',BOOTIK_PAYMENT_DATABASE_URL:worker.connectionString,BOOTIK_PAYMENT_PORT:String(port)},
  stdio:'ignore'
 });
 const base='http://127.0.0.1:'+port;
 await waitForListening(child,base);
 const call=async(path,body,bearer)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json',...(bearer?{authorization:'Bearer '+bearer}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
 const credit={channel:'orange_money',direction:'merchant_credit',success:true,sender_origin_id:'OrangeMoney',reference:ref,amount_fcfa:4000,destination:dest,provider_at:when,evidence_sha:randomBytes(32).toString('hex')};
 assert.equal((await call('/confirm-refund',{},token)).status,404);
 assert.equal((await call('/capture-credit',credit)).status,400);
 assert.equal((await call('/capture-credit',credit,randomBytes(32).toString('hex'))).status,400);
 assert.equal((await call('/capture-credit',{...credit,destination:'WRONG'},token)).status,400);
 assert.equal((await call('/capture-credit',{...credit,direction:'payer_debit'},token)).status,400);
 assert.equal((await Q("select state from bootik.bk_payment_intents where id=$1",[intent])).rows[0].state,'awaiting_verification');
 const first=await call('/capture-credit',credit,token);
 assert.equal(first.status,200);
 assert.equal(first.headers.get('cache-control'),'no-store');
 const receipt=await first.json();
 assert.equal(receipt.app_id,'BOOTIK');assert.equal(receipt.state,'captured');
 assert.match(receipt.capture_id,/^[0-9a-f-]{36}$/);assert.equal(Object.hasOwn(receipt,'paid_period_id'),false);
 const replay=await call('/capture-credit',credit,token);
 assert.equal(replay.status,200);assert.deepEqual(await replay.json(),receipt);
 assert.equal((await Q("select state from bootik.bk_payment_intents where id=$1",[intent])).rows[0].state,'confirmed');
 assert.equal((await Q("select count(*)::int n from bootik.bk_paid_periods where organization_id=$1",[o])).rows[0].n,1);
 assert.equal((await Q("select count(*)::int n from bootik.bk_merchant_proofs where channel='orange_money' and reference=$1",[ref])).rows[0].n,1);
 }finally{
  if(child&&child.exitCode===null&&child.signalCode===null){const exited=once(child,'exit');child.kill();await exited;}
  await admin.end();
 }
});
