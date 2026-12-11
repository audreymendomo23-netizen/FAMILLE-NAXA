const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const kinds={'naxa-hotel':['cleaning','maintenance','booking_conflict','cash_review'],campus237:['lesson_recovery','admission_conflict','library_return','administrative_followup']};
const roles={'naxa-hotel':['manager','housekeeping','governor','maintenance','accountant'],campus237:['director','academic_supervisor','teacher','admissions','librarian']};
const schema='duo_tasks_candidate.',where='app_id=$1 AND organization_id=$2 AND site_id=$3';
const deny=reason=>({status:'rejected',reason});
const same=(s,x)=>['appId','organizationId','siteId'].every(k=>s[k]===x?.[k]);
// Trusted backend only. The reader must lock and resolve the authoritative business record in this transaction.
// No HTTP route accepts raw reference bodies or a caller's "verified" flag.
export function createDuoTaskReferenceProvider({pool,readVerifiedReference}={}){
 if(typeof pool?.connect!=='function'||typeof readVerifiedReference!=='function')throw Error('REFERENCE_CONFIGURATION');
 return {async publish({scope:s,kind,id}={}){
  if(!Object.hasOwn(kinds,s?.appId)||!uuid(s.organizationId)||!uuid(s.siteId)||!uuid(id)||!['source','staff','evidence'].includes(kind))return deny('SCOPE');
  const k=[s.appId,s.organizationId,s.siteId],db=await pool.connect();let begun=false;
  try{
   await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');begun=true;
   const r=await readVerifiedReference(db,{scope:s,kind,id});
   if(!same(s,r)||r.id!==id||r.verified!==true||!Number.isSafeInteger(r.sourceVersion)||r.sourceVersion<0){await db.query('ROLLBACK');begun=false;return deny('REFERENCE')}
   const base={...s,id,verified:true,sourceVersion:r.sourceVersion};let body;
   if(kind==='source'&&kinds[s.appId].includes(r.kind)&&['requires_action','withdrawn'].includes(r.state)&&Number.isSafeInteger(r.dueAt)&&r.dueAt>=0)body={...base,kind:r.kind,state:r.state,dueAt:r.dueAt};
   if(kind==='staff'&&roles[s.appId].includes(r.role)&&typeof r.active==='boolean')body={...base,role:r.role,active:r.active};
   if(kind==='evidence'&&uuid(r.taskId)&&uuid(r.sourceId)&&['completed','withdrawn'].includes(r.state))body={...base,taskId:r.taskId,sourceId:r.sourceId,state:r.state};
   if(!body){await db.query('ROLLBACK');begun=false;return deny('REFERENCE')}
   await db.query('SET LOCAL ROLE duo_tasks_source_writer');
   await db.query("SELECT set_config('duo.tasks.app',$1,true),set_config('duo.tasks.org',$2,true),set_config('duo.tasks.site',$3,true)",k);
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['duo-tasks:'+JSON.stringify(k)]);
   const prior=(await db.query('SELECT body FROM '+schema+'references WHERE '+where+' AND kind=$4 AND id=$5',[...k,kind,id])).rows[0]?.body;
   if(prior&&(!Number.isSafeInteger(prior.sourceVersion)||prior.sourceVersion>body.sourceVersion)){await db.query('ROLLBACK');begun=false;return deny('STALE')}
   if(prior?.sourceVersion===body.sourceVersion){
    const equal=Object.keys(body).length===Object.keys(prior).length&&Object.keys(body).every(k=>body[k]===prior[k]);
    await db.query('ROLLBACK');begun=false;return equal?{status:'committed',replayed:true}:deny('COLLISION');
   }
   await db.query('INSERT INTO '+schema+'references(app_id,organization_id,site_id,kind,id,body) VALUES($1,$2,$3,$4,$5,$6::jsonb) ON CONFLICT(app_id,organization_id,site_id,kind,id) DO UPDATE SET body=EXCLUDED.body',[...k,kind,id,JSON.stringify(body)]);
   await db.query('COMMIT');begun=false;return {status:'committed'};
  }catch(e){if(begun)await db.query('ROLLBACK');throw e}finally{db.release()}
 }};
}
// Explicit domain adapters: repositories return committed, scoped records and configured deadlines.
// The source version is the authoritative revision, not a client timestamp.
export function createDuoVerifiedBusinessReader({readHotel,readCampus,readStaff,readEvidence}={}){
 return async(db,request)=>{
  const {scope,kind,id}=request;
  const read=kind==='staff'?readStaff:kind==='evidence'?readEvidence:scope.appId==='naxa-hotel'?readHotel:readCampus;
  if(typeof read!=='function')return null;
  const r=await read(db,request);
  if(!same(scope,r)||r.id!==id||r.committed!==true||r.verified!==true)return null;
  return r;
 };
}
