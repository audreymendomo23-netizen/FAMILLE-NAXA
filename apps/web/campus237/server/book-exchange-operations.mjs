import {createSignedBookSourceImporter} from './book-exchange-signed-source.mjs';
import {createBookFamilyInbox} from './book-exchange-family-inbox.mjs';
import {createBookNoticeAuthorization} from './book-exchange-notice-authorization.mjs';
import {createBookNoticeWorker} from './book-exchange-notice-worker.mjs';
import {createBookNoticeScheduler} from './book-exchange-notice-scheduler.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
// Internal composition root; never exposed as a browser route or scheduled implicitly.
// Server pools are separately provisioned and must not be browser/service-role credentials.
export function createBookOperations({sourcePool,workerPool,inboxPool,resolveKey,schoolIds,enabled=false,clock=Date.now}={}){
 if(!Array.isArray(schoolIds)||schoolIds.length>20||!schoolIds.every(id)||new Set(schoolIds).size!==schoolIds.length)throw Error('OPERATIONS_SCOPE');
 const allow=new Set(schoolIds);
 const disabled={status:'disabled'};
 if(enabled!==true)return {importSource:async()=>disabled,tick:async()=>disabled};
 if(!schoolIds.length||![sourcePool,workerPool,inboxPool].every(p=>typeof p?.connect==='function')||typeof resolveKey!=='function')throw Error('OPERATIONS_CONFIGURATION');
 async function school(db,s){
  if(!allow.has(s))return null;
  const q=await db.query("SELECT l.organization_id::text AS organization_id FROM famille_core.locations l JOIN famille_core.organization_apps oa ON oa.organization_id=l.organization_id AND oa.status='active' JOIN famille_core.applications a ON a.id=oa.app_id AND a.code='campus237' AND a.status='active' WHERE l.id=$1 AND l.status='active' AND l.deleted_at IS NULL",[s]);
  return q.rows.length===1&&id(q.rows[0].organization_id)?q.rows[0].organization_id:null;
 }
 const importer=createSignedBookSourceImporter({pool:sourcePool,resolveKey,clock,authorizeSchool:async(db,{schoolId,sourceRef,organizationId})=>{
  const org=await school(db,schoolId);return org===organizationId?{verified:true,schoolId,sourceRef,organizationId:org,expiresAt:clock()+60000}:null;
 }});
 const authorizeSchool=async(db,s)=>!!await school(db,s);
 const inbox=createBookFamilyInbox({pool:inboxPool,authorizeRecipient:async(db,{schoolId,recipientId})=>{
  const organizationId=await school(db,schoolId);if(!organizationId)return null;
  await db.query('SET LOCAL ROLE campus_books_runtime');
  try{
   await db.query("SELECT set_config('campus.books.schools',$1,true)",[schoolId]);
   const q=await db.query("SELECT 1 FROM campus_books_candidate.parent_grants p JOIN campus_books_candidate.schools s USING(school_id) WHERE p.school_id=$1 AND p.actor_id=$2 AND s.organization_id=$3 AND p.active AND p.adult_verified AND p.expires_at>clock_timestamp()",[schoolId,recipientId,organizationId]);
   return q.rowCount===1?{verified:true,schoolId,recipientId,organizationId}:null;
  }finally{await db.query("SELECT set_config('campus.books.schools','',true)");await db.query('RESET ROLE')}
 }});
 const worker=createBookNoticeWorker({pool:workerPool,authorizeSchool,authorizeNotice:createBookNoticeAuthorization({clock}),transport:inbox.transport,verifyReceipt:inbox.verifyReceipt,clock});
 const scheduler=createBookNoticeScheduler({pool:workerPool,authorizeSchool,worker,clock});
 return {importSource:async input=>allow.has(input?.schoolId)?importer.import(input):{status:'rejected',reason:'OPERATIONS_SCOPE'},tick:async()=>scheduler.tick({schoolIds,limitPerSchool:20})};
}
