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
