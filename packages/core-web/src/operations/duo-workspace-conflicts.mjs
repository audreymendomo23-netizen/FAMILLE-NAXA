const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store, private','x-content-type-options':'nosniff'}});
const same=(a,b)=>!!a&&!!b&&['appId','organizationId','siteId'].every(k=>a.scope[k]===b.scope[k])&&a.session.userId===b.session.userId&&a.session.deviceId===b.session.deviceId;
// Host-supplied sources must enforce exact actor/site scope and revalidate any write at transaction time.
export function createConflictCenterHttp({appId,origin,directory,loadConflictCenter,ackConflict,clock=Date.now}={}){
 const read=appId==='naxa-hotel'?'hotel.conflicts.read':'campus.conflicts.read',ack='hotel.conflicts.ack';
 const allowed=a=>a?.scope.appId===appId&&a.session.expiresAt>clock()&&a.eligible.has(read);
 const project=(rows,a)=>{
  if(!Array.isArray(rows)||rows.length>200)throw Error('ROWS');
  const counts=new Map();for(const x of rows)counts.set(x?.id,(counts.get(x?.id)??0)+1);
  return rows.filter(x=>uuid(x?.id)&&counts.get(x.id)===1&&x.appId===appId&&x.organizationId===a.scope.organizationId&&x.siteId===a.scope.siteId&&['needs_replacement','needs_new_proposal'].includes(x.state)&&x.state===(appId==='naxa-hotel'?'needs_replacement':'needs_new_proposal')&&typeof x.acknowledged==='boolean').map(({id,state,acknowledged})=>({id,state,acknowledged}));
 };
 return async req=>{
  const u=new URL(req.url);
  if(u.origin!==new URL(origin).origin||u.protocol!=='https:'||u.search||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')&&req.headers.get('origin')!==u.origin)return json({status:'denied'},403);
  if(req.method!=='GET'&&(req.method!=='POST'||appId!=='naxa-hotel'||req.headers.get('origin')!==u.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json'))return json({status:'denied'},403);
  try{
   const a=await directory.access(req);if(!allowed(a))return json({status:'session_required'},401);
   if(typeof loadConflictCenter!=='function')return json({status:'unavailable'},503);
   let id;
   if(req.method==='POST'){
    if(!a.eligible.has(ack)||typeof ackConflict!=='function')return json({status:'denied'},403);
    const reader=req.body?.getReader();if(!reader)return json({status:'invalid'},400);
    let size=0,parts=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>128){await reader.cancel();return json({status:'invalid'},413)}parts.push(value)}
    const bytes=new Uint8Array(size);let off=0;for(const p of parts){bytes.set(p,off);off+=p.length}
    let body;try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{return json({status:'invalid'},400)}
    if(!body||Object.keys(body).join(',')!=='id'||!uuid(body.id))return json({status:'invalid'},400);id=body.id;
   }
   const rows=await loadConflictCenter(a);
   const current=await directory.access(req);if(!same(a,current)||!allowed(current))return json({status:'session_required'},401);
   const visible=project(rows,current);
   if(req.method==='GET')return json({siteId:current.scope.siteId,rows:visible,canAcknowledge:appId==='naxa-hotel'&&current.eligible.has(ack)&&typeof ackConflict==='function'});
   if(!current.eligible.has(ack)||visible.filter(x=>x.id===id).length!==1)return json({status:'review_required'},422);
   const result=await ackConflict({access:current,id});
   if(result?.status!=='committed'||result.acknowledged!==true||result.reservationConfirmed!==false)return json({status:'review_required'},422);
   const after=await directory.access(req);if(!same(current,after)||!allowed(after)||!after.eligible.has(ack))return json({status:'session_required'},401);
   return json({status:'acknowledged',id,actorId:after.session.userId,deviceId:after.session.deviceId,siteId:after.scope.siteId,reservationConfirmed:false});
  }catch{return json({status:'unavailable'},503)}
 };
}
// Explicit synthetic lab adapters. Production providers must use real authorized repositories.
export function createHotelConflictLabSource(lab,{clock=Date.now}={}){
 const scope=a=>({organizationId:a.scope.organizationId,siteId:a.scope.siteId,actor:{id:a.session.userId,organizationId:a.scope.organizationId,siteId:a.scope.siteId,verified:true,role:'manager'}});
 const permitted=(a,p)=>a?.scope.appId==='naxa-hotel'&&a.session.expiresAt>clock()&&a.eligible.get(p)?.roles.includes('manager');
 return {loadConflictCenter(a){if(!permitted(a,'hotel.conflicts.read'))throw Error('SCOPE');const x=lab.managerInbox(scope(a));if(x.status!=='available')throw Error('SCOPE');return x.alerts.filter(v=>v.bookingState==='needs_replacement').map(v=>({appId:'naxa-hotel',organizationId:a.scope.organizationId,siteId:a.scope.siteId,id:v.id,state:'needs_replacement',acknowledged:v.acknowledged===1}))},
 ackConflict({access:a,id}){if(!permitted(a,'hotel.conflicts.ack'))throw Error('SCOPE');return lab.acknowledgeConflict({...scope(a),bookingId:id,at:clock()})}};
}
export function createCampusConflictLabSource(lab,{clock=Date.now}={}){
 return {loadConflictCenter(a){const role=a?.eligible.get('campus.conflicts.read')?.roles.find(x=>['director','admissions'].includes(x));if(a?.scope.appId!=='campus237'||!role||a.session.expiresAt<=clock())throw Error('SCOPE');const x=lab.visitReview({schoolId:a.scope.siteId,actor:{id:a.session.userId,schoolId:a.scope.siteId,verified:true,role}});if(x.status!=='available')throw Error('SCOPE');return x.visits.filter(v=>v.needsNewProposal).map(v=>({appId:'campus237',organizationId:a.scope.organizationId,siteId:a.scope.siteId,id:v.id,state:'needs_new_proposal',acknowledged:false}))}};
}
