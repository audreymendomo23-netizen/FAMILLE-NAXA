// Server-only candidate. Never grant this pool to a browser or mobile client.
// Context loaders must read verified sources inside the same transaction and lock
// grant/source state; production ownership contracts and credentials are not installed.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const id=v=>typeof v==='string'&&v.length>0&&v.length<=128;
export function createPartnerPostgres({pool,scope,loadContext,loadActiveKey,lockVerifiedContext}={}){
 if(typeof pool?.connect!=='function'||!uuid(scope?.organizationId)||!uuid(scope?.siteId)||
 !(scope.sourceApp==='naxa-security'&&['naxa-hotel','campus237'].includes(scope.targetApp)||['zipple','naxa-services'].includes(scope.sourceApp)&&scope.targetApp==='naxa-hotel'))throw Error('PARTNER_CONFIG');
 const k=[scope.sourceApp,scope.targetApp,scope.organizationId,scope.siteId],schema='duo_partner_candidate.';
 const match=e=>e&&e.sourceApp===k[0]&&e.targetApp===k[1]&&e.organizationId===k[2]&&e.siteId===k[3]&&id(e.id);
 const where='source_app=$1 AND target_app=$2 AND organization_id=$3 AND site_id=$4';
 return {async transaction(run){
  const db=await pool.connect();let begun=false,released=false,active=false;
  const check=e=>{if(!active||!match(e))throw Error('PARTNER_SCOPE')};
  try{
   await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');begun=true;active=true;
   await db.query("SELECT set_config('duo.partner.source',$1,true),set_config('duo.partner.target',$2,true),set_config('duo.partner.org',$3,true),set_config('duo.partner.site',$4,true)",k);
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[JSON.stringify(k)]);
   const tx={
    loadContext:async(e,key)=>{check(e);return typeof loadContext==='function'?loadContext(db,e,key):null},
    find:async e=>{check(e);return (await db.query('SELECT digest,reference FROM '+schema+'inbox WHERE '+where+' AND event_id=$5',[...k,e.id])).rows[0]},
    findReference:async(e,r)=>{check(e);return (await db.query('SELECT 1 FROM '+schema+'inbox WHERE '+where+' AND kind=$5 AND reference=$6',[...k,r.kind,r.reference])).rowCount>0},
    append:async(e,d,r)=>{check(e);await db.query('INSERT INTO '+schema+'inbox(source_app,target_app,organization_id,site_id,event_id,digest,reference,kind,body) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)',[...k,e.id,d,r.reference,r.kind,JSON.stringify(r.candidate)]);return {reference:r.reference}},
    loadActiveKey:async key=>{if(!active||typeof loadActiveKey!=='function')return null;const r=await loadActiveKey(db,key);return r&&r.sourceApp===k[0]&&r.targetApp===k[1]&&r.organizationId===k[2]&&r.siteId===k[3]?r:null},
    lockVerifiedContext:async(e,key)=>{check(e);if(typeof lockVerifiedContext!=='function')return null;const r=await lockVerifiedContext(db,e,key);if(!r)return null;const q=await db.query('SELECT event_id FROM '+schema+'security_review WHERE target_app=$1 AND organization_id=$2 AND site_id=$3 AND event_id=$4',[...k.slice(1),e.id]);return {...r,priorRefs:[...(r.priorRefs??[]),...q.rows.map(x=>x.event_id)]}},
    appendUniqueReview:async d=>{check({sourceApp:'naxa-security',targetApp:d.appId,organizationId:d.organizationId,siteId:d.siteId,id:d.sourceRef});await db.query('INSERT INTO '+schema+'security_review(target_app,organization_id,site_id,event_id,body) VALUES($1,$2,$3,$4,$5::jsonb)',[...k.slice(1),d.sourceRef,JSON.stringify(d)]);return {sourceRef:d.sourceRef}}
   };
   const result=await run(tx);active=false;await db.query('COMMIT');begun=false;return result;
  }catch(e){active=false;if(begun)try{await db.query('ROLLBACK')}catch{released=true;db.release(e)}throw e}finally{if(!released)db.release()}
 }};
}
