import {createHash} from 'node:crypto';
const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const schema='campus_books_candidate.';
const reject=reason=>({status:'rejected',reason});
// Internal only. Requires separately verified, explicit consent from both adult participants
// AND both school directors. The trusted host verifies evidence, not a browser request.
export function createBookBilateralMediation({pool,authorizeCoordinator,verifyApproval,clock=Date.now}={}){
 if(typeof pool?.connect!=='function'||typeof authorizeCoordinator!=='function'||typeof verifyApproval!=='function')throw Error('MEDIATION_CONFIGURATION');
 return {async cancel({schoolId:s,partnerSchoolId:t,exchangeId,eventId,expectedVersion,approvalRefs}={}){
  if(![s,t,exchangeId,eventId].every(id)||s===t||!Number.isSafeInteger(expectedVersion)||expectedVersion<0||!Array.isArray(approvalRefs)||approvalRefs.length!==4||!approvalRefs.every(id)||new Set(approvalRefs).size!==4)return reject('MEDIATION_FORMAT');
  const scope=[s,t].sort(),digest=createHash('sha256').update(JSON.stringify(['cancel_revoked',s,t,exchangeId,eventId,expectedVersion,approvalRefs])).digest('hex');
  const db=await pool.connect();let broken=false;
  try{
   await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
   const finish=async v=>{await db.query(v.status==='rejected'?'ROLLBACK':'COMMIT');return v};
   const auth=await authorizeCoordinator(db,{schoolIds:scope,exchangeId,eventId,digest});
   if(auth?.verified!==true||!id(auth.actorId)||auth.expiresAt<=clock()||JSON.stringify(auth.schoolIds)!==JSON.stringify(scope))return await finish(reject('MEDIATION_AUTH'));
   await db.query('SET LOCAL ROLE campus_books_runtime');
   await db.query("SELECT set_config('campus.books.schools',$1,true)",[scope.join(',')]);
   for(const k of scope)await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['campus-books:'+k]);
   const prior=(await db.query("SELECT digest,body FROM "+schema+"ledger WHERE school_id=$1 AND kind='events' AND record_id=$2",[s,eventId])).rows[0];
   if(prior)return await finish(prior.digest===digest?{...JSON.parse(prior.body),replayed:true}:reject('EVENT_COLLISION'));
   const schools=(await db.query('SELECT * FROM '+schema+'schools WHERE school_id=ANY($1::uuid[])',[scope])).rows;
   if(schools.length!==2)return await finish(reject('MEDIATION_SCOPE'));
   const a=schools.find(x=>x.school_id===s),b=schools.find(x=>x.school_id===t);
   if(a.network_enabled&&b.network_enabled&&a.network_id===b.network_id&&a.peers.includes(t)&&b.peers.includes(s))return await finish(reject('NETWORK_ACTIVE'));
   const get=async(k,kind,ref)=>(await db.query("SELECT body FROM "+schema+"ledger WHERE school_id=$1 AND kind=$2 AND record_id=$3 FOR UPDATE",[k,kind,ref])).rows[0];
   const row=await get(s,'exchanges',exchangeId),x=row&&JSON.parse(row.body);
   if(!x||x.proposerSchool!==s||x.recipientSchool!==t||x.state!=='accepted'||x.version!==expectedVersion||x.confirmed?.length!==0||x.agreement?.amountXaf!==0||!Array.isArray(x.offerIds)||x.offerIds.length<1||x.offerIds.length>2||!Array.isArray(x.offerSchools)||x.offerSchools.length!==x.offerIds.length||x.offerSchools.some(k=>!scope.includes(k)))return await finish(reject('MEDIATION_STATE'));
   if((await db.query("SELECT 1 FROM "+schema+"ledger WHERE school_id=$1 AND kind='reports' AND body::jsonb->>'exchangeId'=$2 AND (body::jsonb->>'state'='pending' OR body::jsonb->'appeal'->>'state'='pending') LIMIT 1",[s,exchangeId])).rowCount)return await finish(reject('DISPUTE_PENDING'));
   const offers=[];for(let i=0;i<x.offerIds.length;i++){const k=x.offerSchools[i],r=await get(k,'offers',x.offerIds[i]),o=r&&JSON.parse(r.body);if(!o||o.state!=='reserved'||o.reservation!==s+':'+exchangeId)return await finish(reject('RESERVATION_SCOPE'));offers.push({k,o})}
   // Verify on the trusted host using separately authenticated evidence bound to exact case,
   // version, decision and event. Never treat references alone as proof of consent.
   const requirements=[{role:'parent',schoolId:s,actorId:x.proposer},{role:'parent',schoolId:t,actorId:x.recipient},{role:'director',schoolId:s},{role:'director',schoolId:t}];
   const identities=new Set([x.proposer,x.recipient,auth.actorId]);if(identities.size!==3)return await finish(reject('MEDIATION_CONFLICT'));
   await db.query('RESET ROLE');
   for(let i=0;i<requirements.length;i++){const req=requirements[i],v=await verifyApproval(db,{...req,approvalRef:approvalRefs[i],exchangeId,schoolId:req.schoolId,caseSchoolId:s,partnerSchoolId:t,expectedVersion,eventId,digest,decision:'cancel_without_handover'});
    if(v?.verified!==true||v.role!==req.role||v.schoolId!==req.schoolId||v.approvalRef!==approvalRefs[i]||v.digest!==digest||!id(v.actorId)||!Number.isSafeInteger(v.expiresAt)||v.expiresAt<=clock()||(req.actorId?v.actorId!==req.actorId:identities.has(v.actorId)))return await finish(reject('APPROVAL_REQUIRED'));
    if(!req.actorId)identities.add(v.actorId);
   }
   if(auth.expiresAt<=clock())return await finish(reject('MEDIATION_AUTH'));
   await db.query('SET LOCAL ROLE campus_books_runtime');
   await db.query("SELECT set_config('campus.books.schools',$1,true)",[scope.join(',')]);
   for(const {k,o} of offers){o.state='withdrawn';o.reservation=null;o.version++;await db.query("UPDATE "+schema+"ledger SET body=$4 WHERE school_id=$1 AND kind='offers' AND record_id=$2 AND recipient=$3",[k,o.id,'',JSON.stringify(o)])}
   x.state='cancelled';x.version++;x.networkMediation={state:'bilateral_closed',eventId,approvalRefs,coordinatorId:auth.actorId,at:clock()};await db.query("UPDATE "+schema+"ledger SET body=$3 WHERE school_id=$1 AND kind='exchanges' AND record_id=$2",[s,exchangeId,JSON.stringify(x)]);
   const result={status:'committed',state:'cancelled',reservationReleased:true,offersRepublished:false,paymentVerified:false};
   await db.query("INSERT INTO "+schema+"ledger(school_id,kind,record_id,digest,body) VALUES($1,'events',$2,$3,$4)",[s,eventId,digest,JSON.stringify(result)]);
   return await finish(result);
  }catch(e){try{await db.query('ROLLBACK')}catch{broken=true;db.release(e)}throw e}finally{if(!broken)db.release()}
 }};
}
