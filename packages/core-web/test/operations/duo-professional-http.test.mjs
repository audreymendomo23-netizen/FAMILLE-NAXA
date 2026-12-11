import test from 'node:test';import assert from 'node:assert/strict';
import {createProfessionalHttp} from '../../src/operations/duo-professional-http.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),origin='https://test.invalid',issuer=origin+'/auth/v1';
const scope={appId:'campus237',organizationId:id(1),siteId:id(2)},user=id(3),device=id(4),sessionId=id(5);
const command={id:id(6),schoolId:scope.siteId,studentId:id(7),yearId:id(8),claimId:id(9),expectedVersion:1};
const row={user_id:user,session_id:sessionId,app_code:'campus237',app_status:'active',organization_id:scope.organizationId,site_id:scope.siteId,device_id:device,device_status:'active',role_code:'accountant',expires_ms:null};
const claims={iss:issuer,aud:'authenticated',role:'authenticated',is_anonymous:false,sub:user,session_id:sessionId,exp:200};
const intent={status:'verified',command,actorId:user,deviceId:device,role:'accountant',expiresAt:200};
const make=(over={})=>createProfessionalHttp({appId:scope.appId,origin,issuer,clock:()=>100,authClient:{auth:{getClaims:async()=>({data:{claims}})}},readCredential:async()=>({token:'synthetic',organizationId:scope.organizationId,siteId:scope.siteId}),pool:{connect:async()=>({query:async()=>({rows:[row]}),release(){}})},businessPool:{connect:async()=>({query:async sql=>({rows:sql.startsWith('SELECT i.body')?[{body:intent}]:[]}),release(){}})},commandHandler:async()=>new Response('{}'),executeBusiness:async()=>({status:'committed'}),...over});
const get=()=>new Request(origin+'/api/duo/business');
const post=(body={id:command.id},o=origin)=>new Request(origin+'/api/duo/business',{method:'POST',headers:{origin:o,'content-type':'application/json'},body:JSON.stringify(body)});
test('business directory exposes reference only',async()=>{const r=await make()(get());assert.equal(r.status,200);assert.deepEqual(await r.json(),{references:[{id:command.id,siteId:scope.siteId,action:'school.payment'}]})});
test('authorized business operation dispatches original server command',async()=>{let seen;const r=await make({executeBusiness:async x=>{seen=x;return {status:'committed'}}})(post());assert.equal(r.status,200);assert.equal(seen.operation,'payment');assert.deepEqual(seen.command,command);assert.deepEqual(await r.json(),{status:'committed',id:command.id,actorId:user,deviceId:device})});
test('client supplied amount rejected',async()=>assert.equal((await make()(post({id:command.id,amount:1}))).status,400));
test('foreign origin denied',async()=>assert.equal((await make()(post({id:command.id},'https://foreign.invalid'))).status,403));
test('server review is not a success',async()=>assert.equal((await make({executeBusiness:async()=>({status:'review_required'})})(post())).status,422));
test('no authorized session no directory',async()=>assert.equal((await make({readCredential:async()=>null})(get())).status,401));

test('different command reference denied even if directory adapter returns a mismatched row',async()=>assert.equal((await make()(post({id:id(999)}))).status,422));

import {createConflictCenterHttp} from '../../src/operations/duo-workspace-conflicts.mjs';
test('hotel conflict center filters foreign and duplicate cases, acknowledges only a scoped reference and never confirms booking',async()=>{
 const scope={appId:'naxa-hotel',organizationId:id(1),siteId:id(2)},session={userId:user,deviceId:device,expiresAt:200},eligible=new Map([['hotel.conflicts.read',{roles:['manager']}],['hotel.conflicts.ack',{roles:['manager']}]]);
 const access={scope,session,eligible},base={...scope,state:'needs_replacement',acknowledged:false},rows=[{...base,id:id(20),guestName:'private'},{...base,id:id(21),siteId:id(99)},{...base,id:id(22)},{...base,id:id(22)}];let writes=0;
 const handle=createConflictCenterHttp({appId:scope.appId,origin,clock:()=>100,directory:{access:async()=>access},loadConflictCenter:async()=>rows,ackConflict:async({id:ref})=>{assert.equal(ref,id(20));writes++;return {status:'committed',acknowledged:true,reservationConfirmed:false}}});
 const url=origin+'/api/duo/conflicts',post=x=>new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(x)});
 assert.deepEqual(await (await handle(new Request(url))).json(),{siteId:scope.siteId,rows:[{id:id(20),state:'needs_replacement',acknowledged:false}],canAcknowledge:true});
 assert.equal((await handle(post({id:id(21)}))).status,422);
 assert.equal((await handle(post({id:id(20),role:'manager'}))).status,400);
 assert.equal((await handle(post({id:id(20)}))).status,200);assert.equal(writes,1);
 eligible.delete('hotel.conflicts.ack');assert.equal((await handle(post({id:id(20)}))).status,403);
 eligible.delete('hotel.conflicts.read');assert.equal((await handle(new Request(url))).status,401);
});
test('campus conflict center is read-only, strips sensitive fields and denies changed session',async()=>{
 const scope={appId:'campus237',organizationId:id(1),siteId:id(2)},access={scope,session:{userId:user,deviceId:device,expiresAt:200},eligible:new Map([['campus.conflicts.read',{roles:['admissions']} ]])};let calls=0,rotate=false;
 const handle=createConflictCenterHttp({appId:scope.appId,origin,clock:()=>100,directory:{access:async()=>{calls++;return rotate&&calls%2===0?{...access,session:{...access.session,userId:id(99)}}:access}},loadConflictCenter:async()=>[{...scope,id:id(30),state:'needs_new_proposal',acknowledged:false,studentName:'private'}]});
 const url=origin+'/api/duo/conflicts';assert.deepEqual(await (await handle(new Request(url))).json(),{siteId:scope.siteId,rows:[{id:id(30),state:'needs_new_proposal',acknowledged:false}],canAcknowledge:false});
 assert.equal((await handle(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({id:id(30)})}))).status,403);
 rotate=true;assert.equal((await handle(new Request(url))).status,401);
});

test('professional task dashboard denies foreign and inconsistent source, projects aggregate counts only',async()=>{
 const metrics={total:2,open:1,assigned:0,inProgress:1,completed:0,overdue:1,privateAmount:999};
 const lead={...row,role_code:'director'},req=new Request(origin+'/api/duo/tasks');
 const pool={connect:async()=>({query:async()=>({rows:[lead]}),release(){}})};
 const handle=make({pool,loadTaskDashboard:async()=>({status:'available',scope,metrics,tasks:[{studentName:'private'}]})});
 assert.deepEqual(await (await handle(req)).json(),{siteId:scope.siteId,metrics:{total:2,open:1,assigned:0,inProgress:1,completed:0,overdue:1}});
 assert.equal((await make({pool,loadTaskDashboard:async()=>({status:'available',scope:{...scope,siteId:id(99)},metrics})})(req)).status,503);
 assert.equal((await make({pool,loadTaskDashboard:async()=>({status:'available',scope,metrics:{...metrics,completed:9}})})(req)).status,503);
 assert.equal((await make({loadTaskDashboard:async()=>({status:'available',scope,metrics})})(req)).status,401);
});

import {openDuoTaskLab,createDuoTaskActionsLab} from '../../src/operations/duo-workspace-task-lab.mjs';
for(const [appId,appCode,kind,leadRole,staffRole] of [['naxa-hotel','naxa_hotel','cleaning','manager','housekeeping'],['campus237','campus237','lesson_recovery','director','teacher']]){
 test(appId+' task action host: verified assignment, start, completion, foreign references, stale version and revocation',async()=>{
  const scoped={...scope,appId},staffId=id(61),leadId=user,taskId=id(62),sourceId=id(63),proofId=id(64),foreignId=id(65);let role=leadRole,actorId=leadId,active=true,proved=false;
  const lab=openDuoTaskLab({filename:':memory:',clock:()=>100,resolveSource:(s,ref)=>({...scoped,id:ref,verified:true,state:'requires_action',kind,dueAt:200}),resolveStaff:(s,ref)=>({...scoped,id:ref,verified:true,active,role:staffRole,...(ref===staffId?{}:{siteId:id(99)})}),resolveCompletion:(s,ref)=>({...scoped,id:ref,verified:proved,taskId,sourceId,state:'completed',...(ref===proofId?{}:{siteId:id(99)})})});
  try{
   assert.equal(lab.ingest({scope:scoped,actor:{...scoped,id:leadId,role:leadRole,verified:true},sourceId,taskId}).status,'committed');
   const taskActions=createDuoTaskActionsLab(lab,{clock:()=>100,listStaff:()=>[staffId,foreignId],listEvidence:()=>[proofId,foreignId]});
   const handle=make({appId,authClient:{auth:{getClaims:async()=>({data:{claims:{...claims,sub:actorId}}})}},pool:{connect:async()=>({query:async()=>({rows:[{...row,user_id:actorId,app_code:appCode,role_code:role}]}),release(){}})},taskActions});
   const url=origin+'/api/duo/task-actions',get=()=>handle(new Request(url)),post=(cmd,o=origin)=>handle(new Request(url,{method:'POST',headers:{origin:o,'content-type':'application/json'},body:JSON.stringify(cmd)}));
   const cmd={taskId,eventId:id(66),expectedVersion:0,action:'assign',referenceId:staffId};
   const data=await (await get()).json();assert.deepEqual(data.rows[0].options,[{action:'assign',referenceId:staffId}]);assert.equal(JSON.stringify(data).includes(foreignId),false);
   assert.equal((await post({...cmd,actorId:leadId})).status,400);assert.equal((await post(cmd,'https://foreign.invalid')).status,403);assert.equal((await post({...cmd,referenceId:foreignId})).status,422);
   assert.equal((await post(cmd)).status,200);assert.equal((await post(cmd)).status,422);
   role=staffRole;actorId=staffId;const start={taskId,eventId:id(67),action:'start',expectedVersion:1};
   active=false;assert.equal((await get()).status,503);assert.equal((await post(start)).status,503);active=true;
   assert.deepEqual((await (await get()).json()).rows[0].options,[{action:'start'}]);assert.equal((await post(start)).status,200);
   const complete={taskId,eventId:id(68),action:'complete',expectedVersion:2,referenceId:proofId};assert.equal((await post(complete)).status,422);proved=true;
   assert.deepEqual((await (await get()).json()).rows[0].options,[{action:'complete',referenceId:proofId}]);const done=await post(complete);assert.equal(done.status,200);assert.equal((await done.json()).state,'completed');assert.deepEqual((await (await get()).json()).rows,[]);
  }finally{lab.close()}
 });
}

test('native task access is explicit opt-in and requires verified actor device organization and site',async()=>{
 const lead={...row,role_code:'director'},pool={connect:async()=>({query:async()=>({rows:[lead]}),release(){}})};
 const taskActions={list:async()=>({status:'available',scope,rows:[]}),execute:async()=>{throw Error('UNEXPECTED')}};
 const headers={origin,'authorization':'Bearer '+ 'a'.repeat(32),'x-duo-native':'1','x-duo-organization':scope.organizationId,'x-duo-site':scope.siteId,'x-duo-actor':user,'x-duo-device':device};
 const get=(h=headers)=>new Request(origin+'/api/duo/task-actions',{headers:h});
 assert.equal((await make({pool,taskActions})(get())).status,401);
 const handle=make({pool,taskActions,allowNativeTaskActions:true});
 assert.equal((await handle(get({...headers,'x-duo-device':id(99)}))).status,401);
 assert.equal((await handle(get({...headers,'x-duo-actor':id(99)}))).status,401);
 assert.equal((await handle(get({...headers,authorization:'invalid'}))).status,401);
 const result=await handle(get());assert.equal(result.status,200);
 assert.deepEqual(await result.json(),{siteId:scope.siteId,rows:[],appId:scope.appId,organizationId:scope.organizationId,actorId:user,deviceId:device});
});

test('native identity bootstrap derives actor and device from verified session only',async()=>{
 const lead={...row,role_code:'director'},pool={connect:async()=>({query:async()=>({rows:[lead]}),release(){}})};
 const taskActions={list:async()=>({status:'available',scope,rows:[]}),execute:async()=>{throw Error('UNEXPECTED')}};
 const headers={origin,'authorization':'Bearer '+'a'.repeat(32),'x-duo-native':'1','x-duo-organization':scope.organizationId,'x-duo-site':scope.siteId};
 const get=(h=headers)=>new Request(origin+'/api/duo/native-task-session',{headers:h});
 assert.equal((await make({pool,taskActions})(get())).status,403);
 const handle=make({pool,taskActions,allowNativeTaskActions:true});
 assert.equal((await handle(get({...headers,authorization:'invalid'}))).status,401);
 const r=await handle(get({...headers,'x-duo-actor':id(99),'x-duo-device':id(99)}));assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{appId:scope.appId,organizationId:scope.organizationId,siteId:scope.siteId,actorId:user,deviceId:device,permissions:['campus.tasks.read'],expiresAt:200000});
});
test('task gateway pages only bounded scoped queries and targets a single mutation',async()=>{
 const lead={...row,role_code:'director'},pool={connect:async()=>({query:async()=>({rows:[lead]}),release(){}})};
 const taskId=id(80),staffId=id(81),eventId=id(82);const t={id:taskId,kind:'lesson_recovery',state:'open',version:0,dueAt:200,options:[{action:'assign',referenceId:staffId}]};let pages=0,targets=0;
 const taskActions={list:async()=>{throw Error('UNBOUNDED')},listPage:async(a,p)=>{pages++;assert.equal(p.limit,20);return {status:'available',scope,rows:[t],nextCursor:taskId}},getActionRow:async(a,ref)=>{targets++;assert.equal(ref,taskId);return {status:'available',scope,rows:[t]}},execute:async()=>({status:'committed',task:{...t,state:'assigned',version:1}})};
 const handle=make({pool,taskActions}),url=origin+'/api/duo/task-actions';
 assert.equal((await handle(new Request(url+'?limit=101'))).status,400);assert.equal((await handle(new Request(url+'?limit=20&limit=20'))).status,400);
 const p=await handle(new Request(url+'?limit=20'));assert.equal(p.status,200);assert.equal((await p.json()).nextCursor,taskId);assert.equal(pages,1);
 const r=await handle(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({taskId,eventId,expectedVersion:0,action:'assign',referenceId:staffId})}));assert.equal(r.status,200);assert.equal(targets,1);
});
