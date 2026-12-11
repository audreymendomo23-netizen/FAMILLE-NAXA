const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store, private','x-content-type-options':'nosniff'}});
const scopeKeys=['appId','organizationId','siteId'];
const kinds={'naxa-hotel':['cleaning','maintenance','booking_conflict','cash_review'],campus237:['lesson_recovery','admission_conflict','library_return','administrative_followup']};
const states=['open','assigned','in_progress'];
const matches=(x,y)=>scopeKeys.every(k=>x?.[k]===y?.[k]);
const validOption=(o,state)=>o?.action==='assign'&&['open','assigned'].includes(state)&&uuid(o.referenceId)||o?.action==='start'&&state==='assigned'&&o.referenceId===undefined||o?.action==='complete'&&state==='in_progress'&&uuid(o.referenceId);
async function body(req){
 const reader=req.body?.getReader();if(!reader)return null;let n=0,parts=[];
 for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>512){await reader.cancel();return null}parts.push(value)}
 const bytes=new Uint8Array(n);let i=0;for(const p of parts){bytes.set(p,i);i+=p.length}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{return null}
}
// Optional task port; production implementations must authorize and persist transactionally.
export function createDuoTaskActionsHttp({appId,origin,directory,taskActions,clock=Date.now}={}){
 const permission=appId==='naxa-hotel'?'hotel.tasks.read':'campus.tasks.read';
 const allowed=a=>a?.scope.appId===appId&&a.session.expiresAt>clock()&&a.eligible.has(permission);
 const same=(a,b)=>allowed(a)&&allowed(b)&&matches(a.scope,b.scope)&&a.session.userId===b.session.userId&&a.session.deviceId===b.session.deviceId&&JSON.stringify([...a.eligible.get(permission).roles].sort())===JSON.stringify([...b.eligible.get(permission).roles].sort());
 function project(result,a){
  if(result?.status!=='available'||!matches(result.scope,a.scope)||!Array.isArray(result.rows)||result.rows.length>200)throw Error('SOURCE');
  const ids=new Set();return result.rows.map(t=>{
   if(!uuid(t?.id)||ids.has(t.id)||!kinds[appId].includes(t.kind)||!states.includes(t.state)||!Number.isSafeInteger(t.version)||t.version<0||!Number.isSafeInteger(t.dueAt)||t.dueAt<0||!Array.isArray(t.options)||t.options.length>200||!t.options.every(o=>validOption(o,t.state)))throw Error('ROW');
   ids.add(t.id);const options=t.options.map(o=>o.action==='start'?{action:o.action}:{action:o.action,referenceId:o.referenceId});
   if(new Set(options.map(o=>JSON.stringify(o))).size!==options.length)throw Error('DUPLICATE');
   return {id:t.id,kind:t.kind,state:t.state,version:t.version,dueAt:t.dueAt,options};
  })
 }
 return async req=>{
  const u=new URL(req.url);
  if(u.origin!==new URL(origin).origin||u.protocol!=='https:'||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')&&req.headers.get('origin')!==u.origin)return json({status:'denied'},403);
  if(req.method!=='GET'&&(req.method!=='POST'||req.headers.get('origin')!==u.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json'))return json({status:'denied'},403);
  const query=[...u.searchParams.keys()],paged=query.length>0;
  if(paged&&(req.method!=='GET'||query.some(k=>!['limit','cursor'].includes(k))||new Set(query).size!==query.length||!u.searchParams.has('limit')||!/^\d{1,3}$/.test(u.searchParams.get('limit'))))return json({status:'invalid'},400);
  const page=paged?{limit:Number(u.searchParams.get('limit')),cursor:u.searchParams.get('cursor')}:null;
  if(page&&(page.limit<1||page.limit>100||page.cursor!==null&&!uuid(page.cursor)))return json({status:'invalid'},400);
  try{
   const a=await directory.access(req);if(!allowed(a))return json({status:'session_required'},401);
   const native=req.headers.get('x-duo-native')==='1';
   if(native&&(req.headers.get('x-duo-actor')!==a.session.userId||req.headers.get('x-duo-device')!==a.session.deviceId||req.headers.get('x-duo-organization')!==a.scope.organizationId||req.headers.get('x-duo-site')!==a.scope.siteId))return json({status:'session_required'},401);
   if(typeof taskActions?.list!=='function'||typeof taskActions?.execute!=='function')return json({status:'unavailable'},503);
   let cmd;
   if(req.method==='POST'){
    cmd=await body(req);const keys=cmd&&typeof cmd==='object'&&!Array.isArray(cmd)?Object.keys(cmd).sort().join(','):'';
    if(!cmd||!uuid(cmd.taskId)||!uuid(cmd.eventId)||!Number.isSafeInteger(cmd.expectedVersion)||cmd.expectedVersion<0||!['assign','start','complete'].includes(cmd.action)||keys!==(cmd.action==='start'?'action,eventId,expectedVersion,taskId':'action,eventId,expectedVersion,referenceId,taskId')||(cmd.action!=='start'&&!uuid(cmd.referenceId)))return json({status:'invalid'},400);
   }
   if(page&&typeof taskActions.listPage!=='function')return json({status:'unavailable'},503);
   const selectedPage=page??(!cmd&&typeof taskActions.listPage==='function'?{limit:50,cursor:null}:null);
   const result=cmd&&typeof taskActions.getActionRow==='function'?await taskActions.getActionRow(a,cmd.taskId):selectedPage?await taskActions.listPage(a,selectedPage):await taskActions.list(a),current=await directory.access(req);if(!same(a,current))return json({status:'session_required'},401);
   const rows=project(result,current);
   const binding=native?{appId:current.scope.appId,organizationId:current.scope.organizationId,actorId:current.session.userId,deviceId:current.session.deviceId}:{};
   if(!cmd){if(selectedPage&&result.nextCursor!==null&&!uuid(result.nextCursor))return json({status:'unavailable'},503);return json({siteId:current.scope.siteId,rows,...binding,...(selectedPage?{nextCursor:result.nextCursor}:{})})}
   const t=rows.find(x=>x.id===cmd.taskId&&x.version===cmd.expectedVersion&&x.options.some(o=>o.action===cmd.action&&o.referenceId===cmd.referenceId));
   if(!t)return json({status:'review_required'},422);
   const r=await taskActions.execute(current,cmd),after=await directory.access(req);
   if(!same(current,after))return json({status:'session_required'},401);
   const next=cmd.action==='assign'?'assigned':cmd.action==='start'?'in_progress':'completed';
   if(r?.status!=='committed'||r.task?.id!==cmd.taskId||r.task?.kind!==t.kind||r.task?.state!==next||r.task?.version!==cmd.expectedVersion+1)return json({status:'review_required'},422);
   return json({status:'committed',taskId:cmd.taskId,eventId:cmd.eventId,actorId:after.session.userId,deviceId:after.session.deviceId,siteId:after.scope.siteId,state:next,version:r.task.version,...binding});
  }catch{return json({status:'unavailable'},503)}
 }
}
