const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const number=x=>Number.isSafeInteger(x)&&x>=0;
const domains={'naxa-hotel':['maintenance','booking_conflict','cash_review'],campus237:['admission_conflict','library_return','administrative_followup']};
const same=(s,x)=>['appId','organizationId','siteId'].every(k=>s[k]===x?.[k]);
const valid=s=>Object.hasOwn(domains,s?.appId)&&uuid(s.organizationId)&&uuid(s.siteId);
const key=s=>[s.appId,s.organizationId,s.siteId];
const table='duo_episode_candidate.events',where='app_id=$1 AND organization_id=$2 AND site_id=$3';
const setScope=(db,s)=>db.query("SELECT set_config('duo.episode.app',$1,true),set_config('duo.episode.org',$2,true),set_config('duo.episode.site',$3,true)",key(s));
// Project only the fields the task engine requires. No guest, pupil or financial amount.
function project(domain,r,closed,dueAt){
 if(!r||typeof r!=='object'||typeof closed!=='boolean'||!number(dueAt))throw Error('EPISODE_RECORD');
 switch(domain){
 case 'maintenance':
  if(closed?r.status!=='repaired':r.status!=='out_of_service')throw Error('MAINTENANCE_STATE');
  return {status:r.status};
 case 'booking_conflict':
  if(closed?!(r.state==='confirmed'&&r.confirmed===true||r.state==='cancelled'&&r.confirmed===false):!(r.state==='needs_replacement'&&r.confirmed===false))throw Error('BOOKING_STATE');
  return {state:r.state,confirmed:r.confirmed};
 case 'cash_review':
  if(closed?!(r.state==='resolved'&&r.reviewRequired===false):!(r.state==='open'&&r.reviewRequired===true&&r.registerVerified===true))throw Error('CASH_STATE');
  return {state:r.state,reviewRequired:r.reviewRequired};
 case 'admission_conflict':
  if(typeof r.needsNewProposal!=='boolean'||typeof r.confirmed!=='boolean'||(closed?r.needsNewProposal:!r.needsNewProposal||r.confirmed))throw Error('ADMISSION_STATE');
  return {needsNewProposal:r.needsNewProposal,confirmed:r.confirmed};
 case 'library_return':
  if(!uuid(r.loanId)||(closed?r.status!=='returned':r.status!=='on_loan')||r.dueAt!==dueAt)throw Error('LIBRARY_STATE');
  return {status:r.status,loanId:r.loanId,dueAt};
 case 'administrative_followup':
  if(closed?!(r.state==='resolved'&&r.requiresFollowup===false):!(r.state==='returned'&&r.requiresFollowup===true))throw Error('ADMIN_STATE');
  return {state:r.state,requiresFollowup:r.requiresFollowup};
 default:throw Error('DOMAIN');
 }
}
const equal=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k]);
// Must be called inside the same server-owned transaction as the originating domain commit.
// readCommittedEvent MUST resolve the actual persisted event and its aggregate using db, not a client payload.
// No HTTP handler or standalone "verified" publication is exposed by this module.
export function createDuoEpisodeWriter({readCommittedEvent}={}){
 if(typeof readCommittedEvent!=='function')throw Error('DOMAIN_COMMIT_READER_REQUIRED');
 return async(db,{scope:s,domain,eventId}={})=>{
  if(!valid(s)||!domains[s.appId].includes(domain)||!uuid(eventId))throw Error('EPISODE_SCOPE');
  const e=await readCommittedEvent(db,{scope:s,domain,eventId});
  if(!same(s,e)||e.domain!==domain||e.eventId!==eventId||e.committed!==true||e.verified!==true||!uuid(e.episodeId)||!uuid(e.aggregateId)||!number(e.sourceVersion)||!number(e.dueAt)||typeof e.closed!=='boolean')throw Error('DOMAIN_EVENT_REQUIRED');
  const record=project(domain,e.record,e.closed,e.dueAt);
  if(domain==='library_return'&&record.loanId!==e.episodeId)throw Error('LOAN_EPISODE');
  await setScope(db,s);
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['duo-episode:'+JSON.stringify([...key(s),e.episodeId])]);
  const prior=(await db.query('SELECT *,source_version::text AS v,due_at::text AS due FROM '+table+' WHERE '+where+' AND episode_id=$4 ORDER BY source_version DESC LIMIT 1',[...key(s),e.episodeId])).rows[0];
  if(prior){
   if(prior.domain!==domain||prior.aggregate_id!==e.aggregateId||Number(prior.due)!==e.dueAt)throw Error('EPISODE_COLLISION');
   if(Number(prior.v)===e.sourceVersion){if(prior.event_id===eventId&&prior.closed===e.closed&&equal(prior.record,record))return {status:'projected',replayed:true};throw Error('VERSION_COLLISION')}
   if(Number(prior.v)>e.sourceVersion||prior.closed)throw Error('EPISODE_STALE_OR_CLOSED');
  }else if(e.closed)throw Error('OPEN_EPISODE_REQUIRED');
  await db.query('INSERT INTO '+table+'(app_id,organization_id,site_id,episode_id,event_id,domain,source_version,aggregate_id,closed,due_at,record) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)',[...key(s),e.episodeId,eventId,domain,e.sourceVersion,e.aggregateId,e.closed,e.dueAt,JSON.stringify(record)]);
  return {status:'projected',replayed:false};
 };
}
export function createDuoEpisodeReaders(){
 return Object.fromEntries(Object.entries(domains).map(([app,types])=>[app,Object.fromEntries(types.map(domain=>[domain,async(db,{scope:s,id}={})=>{
  if(!valid(s)||s.appId!==app||!uuid(id))return null;
  await setScope(db,s);
  const r=(await db.query('SELECT *,source_version::text AS v,due_at::text AS due FROM '+table+' WHERE '+where+' AND episode_id=$4 AND domain=$5 ORDER BY source_version DESC LIMIT 1',[...key(s),id,domain])).rows[0];
  if(!r)return null;
  const sourceVersion=Number(r.v),dueAt=Number(r.due),record=project(domain,{...r.record,...(domain==='cash_review'&&!r.closed?{registerVerified:true}:{})},r.closed,dueAt);
  if(!number(sourceVersion)||!uuid(r.aggregate_id)||!uuid(r.event_id))throw Error('EPISODE_INTEGRITY');
  return {...s,id,domain,sourceVersion,record,closed:r.closed,dueAt,committed:true,verified:true};
 }]))]));
}
