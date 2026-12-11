import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const schema='duo_tasks_candidate.',where='app_id=$1 AND organization_id=$2 AND site_id=$3';
const roles={cleaning:['housekeeping','governor'],maintenance:['maintenance'],booking_conflict:['manager'],cash_review:['accountant','manager'],lesson_recovery:['teacher','academic_supervisor'],admission_conflict:['admissions','director'],library_return:['librarian'],administrative_followup:['director','admissions']};
const scopeOK=s=>['naxa-hotel','campus237'].includes(s?.appId)&&uuid(s.organizationId)&&uuid(s.siteId);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const deny=reason=>({status:'rejected',reason});
export function createDuoTaskDelivery({pool,endpoint,secret,fetchImpl=fetch,clock=Date.now}={}){
 const url=new URL(endpoint);if(typeof pool?.connect!=='function'||url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!Buffer.isBuffer(secret)||secret.length<32||typeof fetchImpl!=='function')throw Error('DELIVERY_CONFIGURATION');
 const tx=async(s,fn)=>{const db=await pool.connect();let begun=false,broken=false;const k=[s.appId,s.organizationId,s.siteId];try{
  await db.query('BEGIN');begun=true;await db.query('SET LOCAL ROLE duo_tasks_delivery');
  await db.query("SELECT set_config('duo.tasks.app',$1,true),set_config('duo.tasks.org',$2,true),set_config('duo.tasks.site',$3,true)",k);
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['duo-tasks:'+JSON.stringify(k)]);
  const r=await fn(db,k);await db.query('COMMIT');begun=false;return r
 }catch(e){if(begun)try{await db.query('ROLLBACK')}catch{broken=true;db.release(e)}throw e}finally{if(!broken)db.release()}};
 async function eligible(db,k,n){
  const t=(await db.query('SELECT kind,state,version::text,due_at::text,assignee_id::text,record FROM '+schema+'task_index WHERE '+where+' AND id=$4',[...k,n.task_id])).rows[0];
  if(!t||t.state==='completed'||Number(t.version)!==Number(n.task_version)||t.assignee_id!==n.recipient_id||Number(t.due_at)>clock())return false;
  const task=JSON.parse(t.record.body);
  if(!uuid(task.sourceId))return false;
  const source=(await db.query('SELECT body FROM '+schema+"references WHERE "+where+" AND kind='source' AND id=$4",[...k,task.sourceId])).rows[0]?.body;
  if(source?.verified!==true||source.id!==task.sourceId||source.kind!==t.kind||source.state!=='requires_action')return false;
  const staff=(await db.query('SELECT body FROM '+schema+"references WHERE "+where+" AND kind='staff' AND id=$4",[...k,n.recipient_id])).rows[0]?.body;
  return staff?.verified===true&&staff.active===true&&staff.id===n.recipient_id&&roles[t.kind]?.includes(staff.role);
 }
 async function dispatch(scope,key){
  if(!scopeOK(scope)||!hex(key))return deny('SCOPE');
  const claim=await tx(scope,async(db,k)=>{
   const n=(await db.query('SELECT * FROM '+schema+'notifications WHERE '+where+' AND dedupe_key=$4 FOR UPDATE',[...k,key])).rows[0];
   if(!n)return deny('UNKNOWN');
   if(n.state==='delivered')return {status:'delivered',replayed:true,deliveryConfirmed:true,humanReadConfirmed:false};
   if(n.state==='revoked'||!await eligible(db,k,n)){await db.query("UPDATE "+schema+"notifications SET state='revoked',lease_until=0 WHERE "+where+" AND dedupe_key=$4",[...k,key]);return deny('REVOKED')}
   if(n.state==='sending'&&Number(n.lease_until)>clock())return {status:'pending'};
   if(n.attempts>=5)return {status:'review_required'};
   const attempt=n.attempts+1;await db.query("UPDATE "+schema+"notifications SET state='sending',attempts=$5,lease_until=$6 WHERE "+where+" AND dedupe_key=$4",[...k,key,attempt,clock()+30000]);return {status:'claimed',n,attempt}
  });
  if(claim.status!=='claimed')return claim;
  const {n,attempt}=claim;
  const payload=JSON.stringify({idempotencyKey:key,appId:scope.appId,recipientRef:n.recipient_id,message:scope.appId==='naxa-hotel'?'Nouvelle information dans NAXA HOTEL.':'Nouvelle information dans CAMPUS237.'});
  let receipt=null;
  try{
   const res=await fetchImpl(url.href,{method:'POST',redirect:'error',cache:'no-store',headers:{'content-type':'application/json','idempotency-key':key,'x-duo-signature':createHmac('sha256',secret).update(payload).digest('hex')},body:payload,signal:AbortSignal.timeout(5000)});
   if(res.ok&&!res.redirected&&res.body){const reader=res.body.getReader();let size=0,parts=[];try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw Error('LIMIT')}parts.push(value)}}finally{reader.releaseLock()}
    const raw=Buffer.concat(parts),sig=res.headers.get('x-duo-signature')??'';
    if(hex(sig)&&timingSafeEqual(createHmac('sha256',secret).update(raw).digest(),Buffer.from(sig,'hex'))){const b=JSON.parse(raw);if(b.idempotencyKey===key&&b.status==='delivered'&&typeof b.receiptRef==='string'&&/^[A-Za-z0-9_.:-]{1,160}$/.test(b.receiptRef))receipt=b.receiptRef}
   }
  }catch{}
  return tx(scope,async(db,k)=>{
   const current=(await db.query('SELECT * FROM '+schema+'notifications WHERE '+where+' AND dedupe_key=$4 FOR UPDATE',[...k,key])).rows[0];
   if(current?.state!=='sending'||current.attempts!==attempt)return {status:'review_required'};
   const active=await eligible(db,k,current),state=!active?'revoked':receipt?'delivered':attempt>=5?'review_required':'pending';
   await db.query('UPDATE '+schema+'notifications SET state=$5,lease_until=0,receipt=$6 WHERE '+where+' AND dedupe_key=$4',[...k,key,state,active?receipt:null]);return {status:state,deliveryConfirmed:state==='delivered',humanReadConfirmed:false}
  });
 }
 return {
  async enqueue(n){
   if(!scopeOK(n)||!hex(n.dedupeKey)||!uuid(n.taskId)||!uuid(n.recipientId)||!Number.isSafeInteger(n.version)||n.version<0||n.template!=='task_overdue'||n.deliveryConfirmed!==false||hash([n.appId,n.organizationId,n.siteId,n.taskId,n.version,'overdue'])!==n.dedupeKey)return deny('SCOPE');
   return tx(n,async(db,k)=>{
    const row={task_id:n.taskId,task_version:n.version,recipient_id:n.recipientId};if(!await eligible(db,k,row))return deny('REVOKED');
    await db.query('INSERT INTO '+schema+'notifications(app_id,organization_id,site_id,dedupe_key,task_id,task_version,recipient_id) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING',[...k,n.dedupeKey,n.taskId,n.version,n.recipientId]);
    const prior=(await db.query('SELECT task_id::text,task_version::text,recipient_id::text FROM '+schema+'notifications WHERE '+where+' AND dedupe_key=$4',[...k,n.dedupeKey])).rows[0];
    return prior?.task_id===n.taskId&&Number(prior.task_version)===n.version&&prior.recipient_id===n.recipientId?{status:'queued',dedupeKey:n.dedupeKey}:deny('COLLISION')
   });
  },
  dispatch,
  async drain(scope,limit=50){
   if(!scopeOK(scope)||!Number.isSafeInteger(limit)||limit<1||limit>100)return deny('SCOPE');
   const keys=await tx(scope,async(db,k)=>(await db.query("SELECT dedupe_key FROM "+schema+"notifications WHERE "+where+" AND state IN ('pending','sending') AND lease_until<=$4 ORDER BY dedupe_key LIMIT $5",[...k,clock(),limit])).rows.map(x=>x.dedupe_key));
   const results=[];for(const key of keys)results.push({key,...await dispatch(scope,key)});return {status:'available',results};
  }
 };
}
// External scheduler calls this server-only entry point using the authorized scope directory.
// It does not claim that cron is installed, that a provider is configured, or that a person read the notice.
export async function runDuoScheduledTasks({service,delivery,listAccess,businessDate,slot}={}){
 if(typeof listAccess!=='function'||typeof service?.cycle!=='function'||typeof delivery?.enqueue!=='function'||typeof delivery?.drain!=='function')throw Error('SCHEDULER_CONFIGURATION');
 const accesses=await listAccess();if(!Array.isArray(accesses)||accesses.length>100)throw Error('SCOPE_LIMIT');
 const seen=new Set(),results=[];
 for(const a of accesses){if(!scopeOK(a?.scope))throw Error('SCOPE');const k=JSON.stringify(a.scope);if(seen.has(k))throw Error('DUPLICATE_SCOPE');seen.add(k);
  const cycle=await service.cycle(a,{businessDate,slot,enqueueNotice:delivery.enqueue});
  const handoff=cycle.status==='committed'||cycle.status==='review_required'?await delivery.drain(a.scope):null;
  results.push({scope:a.scope,cycle,handoff})
 }
 return results
}
