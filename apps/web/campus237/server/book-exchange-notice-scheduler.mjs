const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
// Server-side scheduler entry point. School membership is checked by a trusted host for
// each batch, and dispatch independently rechecks the recipient and the source notice.
// No cron registration or transport is implicitly enabled.
export function createBookNoticeScheduler({pool,authorizeSchool,worker,clock=Date.now}={}){
 if(typeof pool?.connect!=='function'||typeof authorizeSchool!=='function'||typeof worker?.dispatch!=='function')throw Error('SCHEDULER_CONFIGURATION');
 async function due(s,limit){
  const db=await pool.connect();let broken=false;
  try{
   await db.query('BEGIN READ ONLY');
   if(await authorizeSchool(db,s)!==true){await db.query('ROLLBACK');return null}
   await db.query('SET LOCAL ROLE campus_books_runtime');
   await db.query("SELECT set_config('campus.books.schools',$1,true)",[s]);
   const q=await db.query(`SELECT l.record_id AS event_id,l.recipient FROM campus_books_candidate.ledger l
   LEFT JOIN campus_books_candidate.delivery_attempts d ON d.school_id=l.school_id AND d.event_id=l.record_id AND d.recipient::text=l.recipient
   WHERE l.school_id=$1 AND l.kind='notices' AND (d.state IS NULL OR (d.state IN ('sending','pending') AND d.lease_until<=$2))
   ORDER BY d.lease_until NULLS FIRST,l.record_id,l.recipient LIMIT $3`,[s,new Date(clock()),limit]);
   await db.query('COMMIT');return q.rows;
  }catch(e){try{await db.query('ROLLBACK')}catch{broken=true;db.release(e)}throw e}finally{if(!broken)db.release()}
 }
 return {async tick({schoolIds,limitPerSchool=20}={}){
  if(!Array.isArray(schoolIds)||!schoolIds.length||schoolIds.length>20||!schoolIds.every(uuid)||new Set(schoolIds).size!==schoolIds.length||!Number.isSafeInteger(limitPerSchool)||limitPerSchool<1||limitPerSchool>50)return {status:'rejected'};
  const counts={scanned:0,delivered:0,pending:0,revoked:0,review_required:0,denied:0,errors:0};
  for(const s of schoolIds){
   let rows;try{rows=await due(s,limitPerSchool)}catch{counts.errors++;continue}
   if(rows===null){counts.denied++;continue}
   for(const row of rows){
    counts.scanned++;
    if(!uuid(row.recipient)){counts.errors++;continue}
    try{const r=await worker.dispatch({schoolId:s,eventId:row.event_id,recipientId:row.recipient});if(Object.hasOwn(counts,r.status)&&!['scanned','errors'].includes(r.status))counts[r.status]++;else counts.errors++}catch{counts.errors++}
   }
  }
  return {status:'completed',...counts};
 }};
}
