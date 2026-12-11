const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const schema='campus_books_candidate.';
const reject=reason=>({status:'rejected',reason});
// Internal retention job: no endpoint, disabled unless host authorizes and supplies an approved
// policy and record-level legal-hold check. Never erase transaction/evidence/replay records.
export function createBookRetention({pool,authorizeSchool,readPolicy,canErase,clock=Date.now}={}){
 if(typeof pool?.connect!=='function'||![authorizeSchool,readPolicy,canErase].every(x=>typeof x==='function'))throw Error('RETENTION_CONFIGURATION');
 return {async run({schoolId:s,dryRun=true,limit=50}={}){
  if(!id(s)||typeof dryRun!=='boolean'||!Number.isSafeInteger(limit)||limit<1||limit>100)return reject('RETENTION_FORMAT');
  const db=await pool.connect();let broken=false;
  try{
   await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
   const finish=async v=>{await db.query(v.status==='rejected'?'ROLLBACK':'COMMIT');return v};
   const auth=await authorizeSchool(db,s),policy=await readPolicy(db,s);
   if(auth?.verified!==true||auth.schoolId!==s||!Number.isSafeInteger(auth.expiresAt)||auth.expiresAt<=clock()||policy?.approved!==true||policy.schoolId!==s||!id(policy.revision)||!Number.isSafeInteger(policy.noticeDays)||policy.noticeDays<30||policy.noticeDays>730||!Number.isSafeInteger(policy.photoDays)||policy.photoDays<30||policy.photoDays>730)return await finish(reject('RETENTION_POLICY'));
   await db.query('SET LOCAL ROLE campus_books_runtime');
   await db.query("SELECT set_config('campus.books.schools',$1,true)",[s]);
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['campus-books:'+s]);
   const notices=(await db.query("SELECT l.record_id,l.recipient FROM "+schema+"ledger l JOIN "+schema+"delivery_attempts d ON d.school_id=l.school_id AND d.event_id=l.record_id AND d.recipient::text=l.recipient WHERE l.school_id=$1 AND l.kind='notices' AND d.state IN ('delivered','revoked') AND d.lease_until<$2 ORDER BY d.lease_until,l.record_id LIMIT $3",[s,new Date(clock()-policy.noticeDays*86400000),limit])).rows;
   // Only withdrawn, never-reserved offers; preserve all photos connected to any exchange
   // or report, even historical, and preserve photo metadata as an immutable tombstone.
   const photos=(await db.query("SELECT p.record_id,p.body FROM "+schema+"ledger p JOIN "+schema+"ledger o ON o.school_id=p.school_id AND o.kind='offers' AND o.record_id=p.body::jsonb->>'offerId' WHERE p.school_id=$1 AND p.kind='photos' AND p.body::jsonb->>'state' IN ('approved','pending') AND (p.body::jsonb->>'at')~'^[0-9]{1,15}$' AND (p.body::jsonb->>'at')::bigint<$2 AND o.body::jsonb->>'state'='withdrawn' AND coalesce(o.body::jsonb->>'visibility','school')='school' AND o.body::jsonb->>'reservation' IS NULL AND NOT EXISTS(SELECT 1 FROM "+schema+"ledger v WHERE v.school_id=p.school_id AND v.kind='reports' AND v.body::jsonb->>'offerId'=o.record_id) AND NOT EXISTS(SELECT 1 FROM "+schema+"ledger v WHERE v.school_id=p.school_id AND v.kind='exchanges' AND v.body::jsonb->'offerIds' ? o.record_id) ORDER BY p.record_id LIMIT $3",[s,clock()-policy.photoDays*86400000,limit])).rows;
   // Cross-school cases cannot be verified with local RLS; restrict media erasure to local
   // listings whose history has been independently checked by the legal-hold authority.
   const eligible=[];
   await db.query('RESET ROLE');
   for(const n of notices)if(await canErase(db,{schoolId:s,kind:'notice',recordId:n.record_id,recipient:n.recipient,policyRevision:policy.revision})===true)eligible.push({kind:'notice',...n});
   for(const p of photos)if(await canErase(db,{schoolId:s,kind:'photo',recordId:p.record_id,offerId:JSON.parse(p.body).offerId,policyRevision:policy.revision})===true)eligible.push({kind:'photo',...p});
   const current=await readPolicy(db,s);
   if(auth.expiresAt<=clock()||current?.approved!==true||current.schoolId!==s||current.revision!==policy.revision||current.noticeDays!==policy.noticeDays||current.photoDays!==policy.photoDays)return await finish(reject('RETENTION_AUTH'));
   // Retention authorization must still be valid immediately before any deletion.
   await db.query('SET LOCAL ROLE campus_books_runtime');await db.query("SELECT set_config('campus.books.schools',$1,true)",[s]);
   let erased=0;
   if(!dryRun)for(const p of eligible){
    if(p.kind==='notice'){await db.query("DELETE FROM "+schema+"ledger WHERE school_id=$1 AND kind='notices' AND record_id=$2 AND recipient=$3",[s,p.record_id,p.recipient]);erased++}
    else{const meta=JSON.parse(p.body);delete meta.base64;delete meta.hasBlob;meta.state='removed';meta.version++;meta.retention={policyRevision:policy.revision,at:clock()};await db.query('DELETE FROM '+schema+'photo_bytes WHERE school_id=$1 AND photo_id=$2',[s,p.record_id]);await db.query("UPDATE "+schema+"ledger SET body=$3 WHERE school_id=$1 AND kind='photos' AND record_id=$2",[s,p.record_id,JSON.stringify(meta)]);erased++}
   }
   return await finish({status:'completed',dryRun,eligible:eligible.length,erased,held:notices.length+photos.length-eligible.length});
  }catch(e){try{await db.query('ROLLBACK')}catch{broken=true;db.release(e)}throw e}finally{if(!broken)db.release()}
 }};
}
