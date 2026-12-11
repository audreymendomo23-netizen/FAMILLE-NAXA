// Server-only, transaction-scoped dependency loader. Queries are constrained by the
// already verified school scope and by the action's actual domain dependencies.
// The qualified synchronous domain engine still checks every authorization and transition.
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const prefix='SELECT school_id,kind,record_id,recipient,digest,body FROM campus_books_candidate.ledger WHERE ';
export const targetedBookActions=new Set(['publish','withdraw','propose','transition','subscribe','unsubscribe','sendMessage','conversation','reportExchange','reviewExchangeReport','stagePhoto','photosForOffer','photoContent','removePhoto','reviewPhoto','moderationPhotoContent','mine','alerts','moderationQueue','networkHoldQueue','reviewNetworkHold','meeting','planMeeting','offerModeration','reportOffer','offerReviewQueue','reviewOfferReport','appealOffer','reviewOfferAppeal','appealExchangeReport','exchangeAppealQueue','reviewExchangeAppeal']);
export async function loadBookDependencies(db,{action,args,schoolId:s,actorId:u,allowed}){
 const result=new Map(),scope=new Set(allowed);
 const add=rows=>{for(const x of rows){if(!scope.has(x.school_id))throw Error('DEPENDENCY_SCOPE');result.set(JSON.stringify([x.school_id,x.kind,x.record_id,x.recipient]),x)}if(result.size>50000)throw Error('DEPENDENCY_LIMIT');return rows};
 const query=async(where,params,limit=50001)=>{const q=await db.query(prefix+where+' LIMIT '+limit,params);if(q.rows.length===limit&&limit===50001)throw Error('DEPENDENCY_LIMIT');return add(q.rows)};
 const exact=async(k,kind,ref)=>{if(!scope.has(k)||!uuid(ref))return null;const r=(await query('school_id=$1 AND kind=$2 AND record_id=$3',[k,kind,ref]))[0];return r?JSON.parse(r.body):null};
 const related=async(k,kind,field,ref)=>{if(!scope.has(k)||!uuid(ref))return [];if(!['exchangeId','offerId'].includes(field))throw Error('DEPENDENCY_FIELD');return query("school_id=$1 AND kind=$2 AND body::jsonb->>'"+field+"'=$3",[k,kind,ref])};
 const offersFor=async(x,k)=>{if(!x||!Array.isArray(x.offerIds)||x.offerIds.length>2)return;for(let i=0;i<x.offerIds.length;i++)await exact(x.offerSchools?.[i]??k,'offers',x.offerIds[i])};
 const watchesFor=async(year)=>{if(uuid(year))await query("school_id=ANY($1::uuid[]) AND kind='watches' AND body::jsonb->>'yearId'=$2 AND body::jsonb->>'active'='true'",[allowed,year])};
 const matchNotices=async(k,offerId)=>{if(scope.has(k)&&uuid(offerId))await query("school_id=ANY($1::uuid[]) AND kind='notices' AND body::jsonb->>'offerSchoolId'=$2 AND body::jsonb->>'offerId'=$3",[allowed,k,offerId])};
 const k=args.exchangeSchoolId??s,photoSchool=args.offerSchoolId??s;
 switch(action){
 case 'publish':await exact(s,'offers',args.offer?.id);await watchesFor(args.offer?.yearId);break;
 case 'withdraw':await exact(s,'offers',args.offerId);break;
 case 'propose':await exact(s,'exchanges',args.exchangeId);await exact(s,'offers',args.ownOfferId);await exact(args.targetSchoolId??s,'offers',args.otherOfferId);break;
 case 'transition':{
  const x=await exact(k,'exchanges',args.exchangeId);await exact(k,'events',args.event?.id);await related(k,'reports','exchangeId',args.exchangeId);await offersFor(x,k);
  if(x&&args.event?.action==='cancel'){for(let i=0;i<x.offerIds.length;i++){const t=x.offerSchools?.[i]??k,o=await exact(t,'offers',x.offerIds[i]);if(o){await watchesFor(o.yearId);await matchNotices(t,o.id)}}}
  break;
 }
 case 'subscribe':await exact(s,'watches',args.watch?.id);if(uuid(args.watch?.yearId))await query("school_id=ANY($1::uuid[]) AND kind='offers' AND body::jsonb->>'yearId'=$2 AND body::jsonb->>'state'='published'",[args.watch.network===true?allowed:[s],args.watch.yearId]);break;
 case 'unsubscribe':await exact(s,'watches',args.watchId);if(uuid(args.watchId))await query("school_id=$1 AND kind='notices' AND recipient=$2 AND body::jsonb->>'watchId'=$3",[s,u,args.watchId]);break;
 case 'sendMessage':case 'conversation':case 'reportExchange':
  await exact(k,'exchanges',args.exchangeId);await related(k,'reports','exchangeId',args.exchangeId);await related(k,'messages','exchangeId',args.exchangeId);
  if(action==='sendMessage')await exact(k,'messages',args.messageId);
  if(action==='reportExchange'){await exact(k,'reports',args.reportId);await exact(k,'messages',args.messageId)}break;
 case 'appealExchangeReport':await exact(k,'exchanges',args.exchangeId);await exact(k,'reports',args.reportId);await exact(k,'events',args.eventId);break;
 case 'exchangeAppealQueue':{const list=await query("school_id=$1 AND kind='reports' AND body::jsonb->'appeal'->>'state'='pending'",[s]);for(const row of list)await exact(s,'exchanges',JSON.parse(row.body).exchangeId);break}
 case 'reviewExchangeAppeal':{const v=await exact(s,'reports',args.reportId);if(v)await exact(s,'exchanges',v.exchangeId);break}
 case 'reviewExchangeReport':{const v=await exact(s,'reports',args.reportId);if(v)await exact(s,'exchanges',v.exchangeId);break}
 case 'stagePhoto':await exact(s,'offers',args.offerId);await exact(s,'photos',args.photoId);await related(s,'photos','offerId',args.offerId);break;
 case 'photosForOffer':case 'photoContent':await exact(photoSchool,'offers',args.offerId);await related(photoSchool,'photos','offerId',args.offerId);break;
 case 'removePhoto':case 'reviewPhoto':case 'moderationPhotoContent':{const p=await exact(s,'photos',args.photoId);if(p&&action==='reviewPhoto')await exact(s,'offers',p.offerId);break}
 case 'mine':{
  if(args.section!==undefined||args.pageSize!==undefined||args.cursor!==undefined){
   if(!['offers','exchanges','watches'].includes(args.section)||!Number.isSafeInteger(args.pageSize)||args.pageSize<1||args.pageSize>50||args.cursor!==undefined&&(!args.cursor||!uuid(args.cursor.schoolId)||!uuid(args.cursor.id)||!(args.section==='exchanges'?allowed:[s]).includes(args.cursor.schoolId)))break;
   const section=args.section,scopes=section==='exchanges'?allowed:[s],start=args.cursor?.schoolId??scopes[0],after=args.cursor?.id??'';
   const criteria=section==='offers'?"body::jsonb->>'ownerId'=$2":section==='watches'?"body::jsonb->>'actorId'=$2 AND body::jsonb->>'active'='true'":"((body::jsonb->>'proposer'=$2 AND coalesce(body::jsonb->>'proposerSchool',school_id::text)=$3 AND coalesce(body::jsonb->>'recipientSchool',school_id::text)=ANY($1::uuid[]::text[])) OR (body::jsonb->>'recipient'=$2 AND coalesce(body::jsonb->>'recipientSchool',school_id::text)=$3 AND coalesce(body::jsonb->>'proposerSchool',school_id::text)=ANY($1::uuid[]::text[])))";
   const where="school_id=ANY($1::uuid[]) AND kind=$6 AND $3::text IS NOT NULL AND ("+criteria+") AND (school_id,record_id COLLATE \"C\")>($4::uuid,$5::text COLLATE \"C\") ORDER BY school_id,record_id COLLATE \"C\"";
   await query(where,[scopes,u,s,start,after,section],args.pageSize+1);break;
  }
  await query("school_id=$1 AND kind='offers' AND body::jsonb->>'ownerId'=$2",[s,u]);
  await query("school_id=$1 AND kind='watches' AND body::jsonb->>'actorId'=$2 AND body::jsonb->>'active'='true'",[s,u]);
  await query("school_id=ANY($1::uuid[]) AND kind='exchanges' AND ((body::jsonb->>'proposer'=$2 AND coalesce(body::jsonb->>'proposerSchool',school_id::text)=$3) OR (body::jsonb->>'recipient'=$2 AND coalesce(body::jsonb->>'recipientSchool',school_id::text)=$3))",[allowed,u,s]);break;}
 case 'alerts':{
  const rows=await query("school_id=$1 AND kind='notices' AND recipient=$2 ORDER BY record_id",[s,u],500);
  for(const row of rows){const n=JSON.parse(row.body);if(n.watchId){await exact(s,'watches',n.watchId);await exact(n.offerSchoolId,'offers',n.offerId)}}break;
 }
 case 'meeting':case 'planMeeting':
  await exact(k,'exchanges',args.exchangeId);await related(k,'reports','exchangeId',args.exchangeId);if(action==='planMeeting')await exact(k,'events',args.eventId);break;
 case 'offerModeration':case 'appealOffer':case 'reportOffer':
  await exact(s,'offers',args.offerId);if(action==='appealOffer')await exact(s,'events',args.eventId);
  if(action==='reportOffer'){await exact(s,'reports',args.reportId);await related(s,'reports','offerId',args.offerId);await query("school_id=$1 AND kind='reports' AND body::jsonb ? 'offerId' AND body::jsonb->>'actorId'=$2 AND (body::jsonb->>'at')::bigint>floor(extract(epoch from clock_timestamp()-interval '1 day')*1000)",[s,u])}break;
 case 'offerReviewQueue':{
  const list=await query("school_id=$1 AND kind='reports' AND body::jsonb ? 'offerId' AND body::jsonb->>'state'='pending'",[s]);
  for(const row of list)await exact(s,'offers',JSON.parse(row.body).offerId);
  await query("school_id=$1 AND kind='offers' AND body::jsonb->>'state'='suspended' AND body::jsonb->'moderation'->>'appeal'='pending'",[s]);break;
 }
 case 'reviewOfferReport':{const v=await exact(s,'reports',args.reportId);if(v)await exact(s,'offers',v.offerId);break}
 case 'reviewOfferAppeal':{const o=await exact(s,'offers',args.offerId);if(o&&args.outcome==='restored'){await watchesFor(o.yearId);await matchNotices(s,o.id)}break}
 case 'networkHoldQueue':
  await query("school_id=$1 AND kind='exchanges' AND body::jsonb->>'state' IN ('proposed','accepted')",[s]);
  await query("school_id=$1 AND kind='offers' AND body::jsonb->>'state'='reserved'",[s]);break;
 case 'reviewNetworkHold':
  if(['offers','exchanges'].includes(args.kind))await exact(s,args.kind,args.referenceId);
  await exact(s,'events',args.eventId);break;
 case 'moderationQueue':{
  const reports=await query("school_id=$1 AND kind='reports' AND body::jsonb ? 'exchangeId' AND body::jsonb->>'state'='pending' ORDER BY record_id",[s]);
  for(const row of reports){const v=JSON.parse(row.body);await exact(s,'exchanges',v.exchangeId);await exact(s,'messages',v.messageId)}
  await query("school_id=$1 AND kind='photos' AND body::jsonb->>'state'='pending' AND body::jsonb->>'ownerId'<>$2 ORDER BY record_id",[s,u]);break;
 }
 default:throw Error('DEPENDENCY_ACTION');
 }
 return [...result.values()];
}
