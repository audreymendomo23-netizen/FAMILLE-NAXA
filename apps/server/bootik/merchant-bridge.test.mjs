// Run only against the disposable localhost bootik_release_candidate pointed to by the two fixture DSNs.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import pg from 'pg';
import {captureCredit,reconcilePending,verifyMerchantGateway,paymentServiceMode} from './payment-worker.mjs';
const options=(raw,user)=>{
 const u=new URL(raw??'');
 if(!['postgresql:','postgres:'].includes(u.protocol)||!['localhost','127.0.0.1'].includes(u.hostname)
  ||u.pathname!=='/bootik_release_candidate'||u.username!==user||u.search||u.hash)throw Error('BOOTIK_LOCAL_WORKER_FIXTURE_REQUIRED');
 return {connectionString:raw,max:1};
};
test('merchant/refund processes cannot accept mixed connection configuration',()=>{
 const payment='postgresql://localhost/example',refund='postgresql://localhost/refund-example',token='x'.repeat(32);
 assert.deepEqual(paymentServiceMode({BOOTIK_PAYMENT_DATABASE_URL:payment}),{mode:'merchant',url:payment});
 assert.deepEqual(paymentServiceMode({BOOTIK_PAYMENT_SERVICE_MODE:'refund',BOOTIK_REFUND_DATABASE_URL:refund,BOOTIK_BILLING_EVENT_TOKEN:token}),{mode:'refund',url:refund,token});
 for(const env of [{},{BOOTIK_PAYMENT_DATABASE_URL:payment,BOOTIK_REFUND_DATABASE_URL:refund},{BOOTIK_PAYMENT_DATABASE_URL:payment,BOOTIK_BILLING_EVENT_TOKEN:token},{BOOTIK_PAYMENT_SERVICE_MODE:'refund',BOOTIK_REFUND_DATABASE_URL:refund,BOOTIK_BILLING_EVENT_TOKEN:'short'}])assert.throws(()=>paymentServiceMode(env));
});
test('scoped TCP merchant login cannot mutate the ledger or refund; reconciles two concordant fixture proofs once',async()=>{
 const admin=new pg.Pool(options(process.env.BOOTIK_MERCHANT_FIXTURE_ADMIN_URL,'postgres'));
 const db=new pg.Pool(options(process.env.BOOTIK_MERCHANT_FIXTURE_WORKER_URL,'bootik_worker_fixture'));
 const Q=(x,p)=>admin.query(x,p);
 try{
 const {app_id:a}=(await Q('select app_id from bootik.bk_app_registration')).rows[0];
const u=randomUUID(),o=randomUUID(),s=randomUUID(),intent=randomUUID(),key=randomUUID();
await Q('insert into auth.users(id) values($1)',[u]);await Q('insert into bootik.bk_organizations(organization_id,app_id,display_name) values($1,$2,$3)',[o,a,'Sandbox']);
await Q('insert into bootik.bk_locations(id,organization_id,app_id,display_name) values($1,$2,$3,$4)',[s,o,a,'Sandbox']);
await Q('insert into bootik.bk_members values($1,$2,$3,$4,true)',[o,a,u,'manager']);await Q('insert into bootik.bk_member_sites values($1,$2,$3,$4)',[o,a,u,s]);
const token=randomBytes(32).toString('hex'),hash=createHash('sha256').update(token).digest('hex');
 const ref='SANDBOX-'+randomUUID().slice(0,8).toUpperCase(),when=new Date().toISOString();
await Q("insert into bootik.bk_payment_destinations(channel,reference,beneficiary) values('mtn_momo','BOOTIK-SANDBOX','Sandbox') on conflict(channel) do nothing");
 const dest=(await Q("select reference from bootik.bk_payment_destinations where channel='mtn_momo' and active")).rows[0]?.reference;
 assert.ok(['TEST-DESTINATION','BOOTIK-SANDBOX'].includes(dest),'Only a synthetic merchant destination is allowed');
await Q("insert into bootik.bk_merchant_devices(token_hash,channel,destination) values($1,'mtn_momo',$2)",[hash,dest]);
await Q("insert into bootik.bk_payment_intents(id,organization_id,app_id,user_id,location_id,universe,plan,months,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state,request_key) values($1,$2,$3,$4,$5,'retailer','access',1,4000,'mtn_momo',$6,'Sandbox','Synthetic',now()+interval '1 hour','awaiting_verification',$7)",[intent,o,a,u,s,dest,key]);
await Q("insert into bootik.bk_payer_proofs(intent_id,channel,reference,amount_fcfa,destination,provider_at,evidence_sha) values($1,'mtn_momo',$2,4000,$3,$4,$5)",[intent,ref,dest,when,'a'.repeat(64)]);

 assert.equal((await db.query('select current_user as u,session_user as session')).rows[0].u,'bootik_worker_fixture');
 assert.equal((await db.query('select current_user as u,session_user as session')).rows[0].session,'bootik_worker_fixture');
 await verifyMerchantGateway(db);
 assert.equal(await reconcilePending(db,{restricted:true}),0);
 const credit={channel:'mtn_momo',direction:'merchant_credit',success:true,sender_origin_id:'MobileMoney',reference:ref,amount_fcfa:4000,destination:dest,provider_at:when,evidence_sha:'b'.repeat(64)};
 await assert.rejects(captureCredit(db,'1'.repeat(64),credit,{restricted:true}));
 await assert.rejects(captureCredit(db,token,{...credit,destination:'WRONG'},{restricted:true}));
 await assert.rejects(db.query('select * from bootik.bk_payment_intents'),{code:'42501'});
 await assert.rejects(db.query("update bootik.bk_payment_intents set state='confirmed'"),{code:'42501'});
 await assert.rejects(db.query('insert into bootik.bk_paid_periods default values'),{code:'42501'});
 await assert.rejects(db.query('select bootik.bk_confirm_refund($1,$2,$3,$4,$5,$6,$7)',[intent,'mtn_momo',ref,'REFUND-1',4000,when,'e'.repeat(64)]),{code:'42501'});
 const captured=await captureCredit(db,token,credit,{restricted:true});
 assert.equal(await captureCredit(db,token,credit,{restricted:true}),captured);
 assert.equal(await reconcilePending(db,{restricted:true}),1);
 assert.equal(await reconcilePending(db,{restricted:true}),0);
 assert.equal((await Q('select state from bootik.bk_payment_intents where id=$1',[intent])).rows[0].state,'confirmed');
 assert.equal((await Q('select count(*)::int n from bootik.bk_paid_periods where organization_id=$1',[o])).rows[0].n,1);
 await assert.rejects(verifyMerchantGateway(admin),{message:'BOOTIK_MERCHANT_GATEWAY_PRIVILEGES_INVALID'});
 }finally{await Promise.allSettled([db.end(),admin.end()]);}
});
