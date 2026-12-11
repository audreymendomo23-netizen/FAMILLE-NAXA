import {createDuoEpisodeReaders} from './duo-task-episode-postgres.mjs';
import {createDuoTaskReferenceProvider} from './duo-task-reference-provider.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const same=(s,x)=>['appId','organizationId','siteId'].every(k=>s[k]===x?.[k]);
const rules={
 'naxa-hotel':{
  cleaning:r=>r.status==='vacant_dirty',
  maintenance:r=>r.status==='out_of_service',
  booking_conflict:r=>r.state==='needs_replacement'&&r.confirmed===false,
  cash_review:r=>r.state==='open'&&r.reviewRequired===true
 },
 campus237:{
  lesson_recovery:r=>['not_delivered','partially_delivered','absence_confirmed'].includes(r.state)&&Number.isSafeInteger(r.remainingMinutes)&&r.remainingMinutes>0,
  admission_conflict:r=>r.needsNewProposal===true&&r.confirmed===false,
  library_return:r=>r.status==='on_loan'&&uuid(r.loanId)&&Number.isSafeInteger(r.dueAt),
  administrative_followup:r=>r.state==='returned'&&r.requiresFollowup===true
 }
};
const validScope=s=>Object.hasOwn(rules,s?.appId)&&uuid(s.organizationId)&&uuid(s.siteId);
// Each named reader is an authoritative, server-owned repository port, not a browser event.
// A source ref identifies one business episode, never a recycled room or loan identifier.
export function createDuoDomainSourceReader({readers,readStaff,readEvidence,deadline}={}){
 if(!readers||typeof deadline!=='function')throw Error('SOURCE_CONFIGURATION');
 return async(db,{scope,kind,id}={})=>{
  if(!validScope(scope)||!uuid(id))return null;
  if(kind!=='source'){
   const read=kind==='staff'?readStaff:kind==='evidence'?readEvidence:null;
   if(typeof read!=='function')return null;
   const r=await read(db,{scope,kind,id});return same(scope,r)&&r.id===id&&r.verified===true&&r.committed===true?r:null
  }
  const candidates=[];
  for(const [domain,isOpen] of Object.entries(rules[scope.appId])){
   const read=readers[scope.appId]?.[domain];if(typeof read!=='function')continue;
   const r=await read(db,{scope,id,domain});
   if(!r)continue;
   if(!same(scope,r)||r.id!==id||r.domain!==domain||r.committed!==true||r.verified!==true||!Number.isSafeInteger(r.sourceVersion)||r.sourceVersion<0||!r.record||typeof r.record!=='object')throw Error('SOURCE_SCOPE');
   const open=isOpen(r.record),closed=r.closed===true;if(open===closed)throw Error('SOURCE_STATE');
   const dueAt=domain==='library_return'?r.record.dueAt:r.dueAt!==undefined?r.dueAt:await deadline({scope,domain,id,record:r.record});
   if(!Number.isSafeInteger(dueAt)||dueAt<0)throw Error('DEADLINE_CONFIGURATION');
   candidates.push({...scope,id,kind:domain,verified:true,committed:true,sourceVersion:r.sourceVersion,state:open?'requires_action':'withdrawn',dueAt});
  }
  if(candidates.length>1)throw Error('SOURCE_COLLISION');
  return candidates[0]??null
 };
}
// Concrete bridges to the existing authoritative candidate repositories.
// The same SQL transaction reads the committed episode and locks the aggregate.
// These two bridges can be enabled only when both existing repository schemas/grants are available.
export function createDuoCommittedCoreReaders(){
 const scoped=(scope,id,domain,sourceVersion,record,closed)=>({...scope,id,domain,sourceVersion,record,closed,verified:true,committed:true});
 return {
 'naxa-hotel':{async cleaning(db,{scope,id}){
  const k=[scope.appId,scope.organizationId,scope.siteId,id];
  await db.query("SELECT set_config('duo.business.app',$1,true),set_config('duo.business.org',$2,true),set_config('duo.business.site',$3,true)",k.slice(0,3));
  const c=(await db.query("SELECT body FROM duo_business_candidate.commits WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND command_id=$4 AND operation='reception' FOR SHARE",k)).rows[0]?.body;
  if(!c||c.command?.action!=='checkout'||c.command.id!==id||c.command.organizationId!==scope.organizationId||c.command.siteId!==scope.siteId||!uuid(c.command.roomId)||!Number.isSafeInteger(c.roomVersion))return null;
  const row=(await db.query("SELECT body,version::text AS version FROM duo_business_candidate.records WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND kind='room' AND id=$4 FOR SHARE",[...k.slice(0,3),c.command.roomId])).rows[0];
  const r=row?.body,v=Number(row?.version);
  if(!r||r.id!==c.command.roomId||r.organizationId!==scope.organizationId||r.siteId!==scope.siteId||r.version!==v||!Number.isSafeInteger(v)||v<c.roomVersion)return null;
  // A subsequent checkout must have its own committed command ref.
  const open=v===c.roomVersion&&r.status==='vacant_dirty';
  return scoped(scope,id,'cleaning',v,{...r,status:open?'vacant_dirty':'closed'},!open)
 }},
 campus237:{async lesson_recovery(db,{scope,id}){
  const k=[scope.appId,scope.organizationId,scope.siteId,id];
  const c=(await db.query("SELECT aggregate_id::text AS aggregate_id,committed_version::text AS version FROM duo_command_candidate.committed_commands WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND command_id=$4 AND action='teacher.transition' FOR SHARE",k)).rows[0];
  if(!c||!uuid(c.aggregate_id))return null;
  const row=(await db.query("SELECT body,version::text AS version FROM duo_command_candidate.aggregate_versions WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND aggregate_id=$4 FOR SHARE",[...k.slice(0,3),c.aggregate_id])).rows[0];
  const r=row?.body,v=Number(row?.version),cv=Number(c.version),data=r?.data;
  if(!r||!same(scope,r)||r.id!==c.aggregate_id||r.kind!=='lesson'||r.version!==v||data?.version!==v||data.id!==r.id||data.schoolId!==scope.siteId||!Number.isSafeInteger(v)||!Number.isSafeInteger(cv)||v<cv)return null;
  // Only a currently cancelled lesson with recorded missing minutes is actionable.
  // The separate recovery ledger may be injected as a stronger reader.
  if(v!==cv||data.state!=='not_delivered'||!Number.isSafeInteger(data.durationMinutes)||data.durationMinutes<=0)return null;
  return scoped(scope,id,'lesson_recovery',v,{...data,remainingMinutes:data.durationMinutes},false)
 }}
 };
}
export function createDuoOperationalTaskProvider({pool,readers={},enableEpisodeProjection=false,readStaff,readEvidence,deadline}={}){
 const core=createDuoCommittedCoreReaders(),episodes=enableEpisodeProjection?createDuoEpisodeReaders():{};
 const merged=Object.fromEntries(Object.keys(rules).map(app=>[app,{...core[app],...episodes[app],...readers[app]}]));
 return createDuoTaskReferenceProvider({pool,readVerifiedReference:createDuoDomainSourceReader({readers:merged,readStaff,readEvidence,deadline})});
}
