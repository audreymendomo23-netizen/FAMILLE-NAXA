import {createHash,randomUUID} from 'node:crypto';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const schema='campus_books_candidate.',message='Nouvelle information disponible dans CAMPUS237.';
const allowedTemplates=new Set(['book_exchange_match','book_exchange_proposed','book_exchange_accept','book_exchange_decline','book_exchange_withdraw','book_exchange_confirm_handover','book_exchange_cancel']);
// Trusted scheduler only: no HTTP action. The host must independently verify the current
// recipient grant, offer, watch and network eligibility. Transport and receipt verifier are explicit ports.
export function createBookNoticeWorker({pool,authorizeSchool,authorizeNotice,transport,verifyReceipt,clock=Date.now}={}){
 if(typeof pool?.connect!=='function'||![authorizeSchool,authorizeNotice,transport,verifyReceipt].every(x=>typeof x==='function'))throw Error('NOTICE_CONFIGURATION');
 async function tx(s,work){const db=await pool.connect();let broken=false;try{await db.query('BEGIN');if(await authorizeSchool(db,s)!==true){await db.query('ROLLBACK');return {status:'denied'}}await db.query('SET LOCAL ROLE campus_books_runtime');await db.query("SELECT set_config('campus.books.schools',$1,true)",[s]);const v=await work(db);await db.query('COMMIT');return v}catch(e){try{await db.query('ROLLBACK')}catch{broken=true;db.release(e)}throw e}finally{if(!broken)db.release()}}
 const read=async(db,s,e,u)=>(await db.query('SELECT body FROM '+schema+"ledger WHERE school_id=$1 AND kind='notices' AND record_id=$2 AND recipient=$3",[s,e,u])).rows[0];
 const eligible=async(db,s,e,u)=>{const row=await read(db,s,e,u);if(!row)return false;const n=JSON.parse(row.body);if(!allowedTemplates.has(n.template)||n.lockScreenText!==message||n.deliveryConfirmed!==false)return false;const parent=await db.query('SELECT 1 FROM '+schema+'parent_grants WHERE school_id=$1 AND actor_id=$2 AND active AND adult_verified AND expires_at>clock_timestamp()',[s,u]);return parent.rowCount===1&&await authorizeNotice({db,schoolId:s,eventId:e,recipientId:u,notice:n})===true};
 return {async dispatch({schoolId:s,eventId:e,recipientId:u}={}){
  if(!uuid(s)||!uuid(u)||typeof e!=='string'||!e||e.length>240)return {status:'denied'};
  const token=randomUUID(),now=clock();if(!Number.isSafeInteger(now))throw Error('CLOCK');
  const claim=await tx(s,async db=>{
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['campus-books-notice:'+s+':'+e+':'+u]);
   const row=(await db.query('SELECT * FROM '+schema+'delivery_attempts WHERE school_id=$1 AND event_id=$2 AND recipient=$3 FOR UPDATE',[s,e,u])).rows[0];
   if(row?.state==='delivered')return {status:'delivered',replayed:true,deliveryConfirmed:true,humanReadConfirmed:false};
   if(row?.state==='revoked'||row?.state==='review_required')return {status:row.state,deliveryConfirmed:false};
   if(!await eligible(db,s,e,u)){
    if(row)await db.query("UPDATE "+schema+"delivery_attempts SET state='revoked',receipt_ref=NULL WHERE school_id=$1 AND event_id=$2 AND recipient=$3",[s,e,u]);
    else await db.query("INSERT INTO "+schema+"delivery_attempts(school_id,event_id,recipient,state,attempts,lease_token,lease_until) VALUES($1,$2,$3,'revoked',1,$4,clock_timestamp())",[s,e,u,token]);
    return {status:'revoked',deliveryConfirmed:false}
   }
   if(['sending','pending'].includes(row?.state)&&new Date(row.lease_until).getTime()>now)return {status:'pending',deliveryConfirmed:false};
   if(row?.attempts>=5){await db.query("UPDATE "+schema+"delivery_attempts SET state='review_required' WHERE school_id=$1 AND event_id=$2 AND recipient=$3",[s,e,u]);return {status:'review_required',deliveryConfirmed:false}}
   const attempts=(row?.attempts??0)+1;await db.query('INSERT INTO '+schema+"delivery_attempts(school_id,event_id,recipient,state,attempts,lease_token,lease_until) VALUES($1,$2,$3,'sending',$4,$5,$6) ON CONFLICT(school_id,event_id,recipient) DO UPDATE SET state='sending',attempts=excluded.attempts,lease_token=excluded.lease_token,lease_until=excluded.lease_until",[s,e,u,attempts,token,new Date(now+30000)]);return {status:'claimed',attempts};
  });
  if(claim.status!=='claimed')return claim;
  const dedupeKey=createHash('sha256').update(JSON.stringify([s,e,u])).digest('hex');
  let receipt=null;
  // Recheck before handing the generic notification to the configured provider.
  const gate=await tx(s,async db=>({status:await eligible(db,s,e,u)?'eligible':'revoked'}));
  if(gate.status==='eligible')try{const reply=await transport({idempotencyKey:dedupeKey,recipientRef:u,schoolId:s,message});if(reply?.idempotencyKey===dedupeKey&&reply.status==='delivered'&&typeof reply.receiptRef==='string'&&reply.receiptRef.length>0&&reply.receiptRef.length<=240&&await verifyReceipt(reply)===true)receipt=reply.receiptRef}catch{}
  return tx(s,async db=>{
   const row=(await db.query('SELECT * FROM '+schema+'delivery_attempts WHERE school_id=$1 AND event_id=$2 AND recipient=$3 FOR UPDATE',[s,e,u])).rows[0];if(!row||row.lease_token!==token||row.state!=='sending')return {status:'review_required',deliveryConfirmed:false};
   const valid=await eligible(db,s,e,u),state=!valid?'revoked':receipt?'delivered':claim.attempts>=5?'review_required':'pending';
   await db.query('UPDATE '+schema+'delivery_attempts SET state=$4,receipt_ref=$5,lease_until=$6 WHERE school_id=$1 AND event_id=$2 AND recipient=$3',[s,e,u,state,state==='delivered'?receipt:null,new Date(clock()+(state==='pending'?Math.min(3600000,30000*2**(claim.attempts-1)):0))]);return {status:state,deliveryConfirmed:state==='delivered',humanReadConfirmed:false};
  });
 }};
}
