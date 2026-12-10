import {createBootikOrganizationProvisioner} from './bootik-transport.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {createClientProvisionHandler} from './handler.mjs';
const id='10000000-0000-4000-8000-000000000001',session='20000000-0000-4000-8000-000000000001',target='30000000-0000-4000-8000-000000000001',event='40000000-0000-4000-8000-000000000001';
const jwt=aal=>'fixture.'+Buffer.from(JSON.stringify({sub:id,session_id:session,aal})).toString('base64url')+'.fixture';
const body={app:'grillad',request_id:event,phone:'+237600000000',organization:'Fixture',site:'Fixture site',plan:'grillad_access_month',identity_note:'Fixture manual verification',identity_verified:true,customer_consent:true,password:'Fixture-password-123!'};
function setup({role='administrator',denyReserve=false,denyFinish=false}={}){const calls=[];const h=createClientProvisionHandler({url:'https://fixture.invalid',anon:'fixture-public',service:'fixture-service',fetcher:async(url,init)=>{const p=new URL(url).pathname;calls.push(p);if(p.endsWith('/user'))return Response.json({id,app_metadata:{app_code:'naxa-control'}});if(p.endsWith('/dashboard')||p.endsWith('/naxa_control_dashboard'))return Response.json({role});if(p.endsWith('/naxa_control_client_grillad_reserve'))return denyReserve?new Response(null,{status:403}):Response.json(true);if(p.endsWith('/admin/users')){assert.equal(init.headers.apikey,'fixture-service');return Response.json({id:target})}if(p.endsWith('/naxa_control_client_grillad_finish')){assert.equal(init.headers.apikey,'fixture-service');return denyFinish?new Response(null,{status:403}):Response.json({status:'billing_only',org:target})}throw Error('Unexpected');}});return{calls,invoke:(b=body,aal='aal2')=>h(new Request('https://fixture.invalid/test',{method:'POST',headers:{authorization:'Bearer '+jwt(aal)},body:JSON.stringify(b)}))}}
test('administrator creates new GrillaD identity only after reservation, returns billing-only without credentials',async()=>{const {calls,invoke}=setup();const r=await invoke();assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,status:'billing_only',organization_id:target,request_id:event});assert.equal(calls.length,5)});
test('denies weak authentication, other role, other solution, missing consent and existing identity reservation',async()=>{for(const [opts,b,aal] of [[{},body,'aal1'],[{role:'commercial'},body,'aal2'],[{}, {...body,app:'bootik'},'aal2'],[{}, {...body,customer_consent:false},'aal2'],[{denyReserve:true},body,'aal2']]){const {calls,invoke}=setup(opts);assert.equal((await invoke(b,aal)).status,403);assert.ok(!calls.some(p=>p.endsWith('/admin/users')))}});
test('native provisioning failure is not success and is not retried',async()=>{const {calls,invoke}=setup({denyFinish:true});assert.equal((await invoke()).status,403);assert.equal(calls.filter(p=>p.endsWith('/admin/users')).length,1)});

function nativeFixture({enabledApps=['naxa-services','bootik','zipple','grillad'],aal='aal2',passwordPolicy=null,role='administrator',failFinish=false,denyAfterCreate=false,identityV2Adapters={},requiredIdentityV2Apps=[]}={}){
 const calls=[];
 const h=createClientProvisionHandler({
  url:'https://fixture.invalid',anon:'public-fixture',service:'private-fixture',enabledApps,grilladAlias:true,identityV2Adapters,requiredIdentityV2Apps,
  bootikConfig:{origin:'https://bootik-fixture.invalid',token:'bootik-private-test-token-with-32-chars'},
  fetcher:async(url,init)=>{
   const {pathname,hostname}=new URL(url);
   const input=init.body?JSON.parse(init.body):null;
   calls.push({pathname,hostname,input});
   if(pathname==='/auth/v1/user')return Response.json({id,app_metadata:{app_code:'naxa-control'}});
   if(pathname.endsWith('_password_status'))return Response.json(passwordPolicy);
   if(pathname.endsWith('_dashboard'))return Response.json({role});
   if(pathname.endsWith('ns_control_promoter_reserve'))return Response.json({status:'reserved',created:true,auth_alias:'ns-'+event+'@example.invalid'});
   if(pathname.endsWith('ns_control_promoter_finish'))return Response.json(failFinish?{}:{
    status:'onboarding_required',created:true,login_id:'NS-400000000000',organization_id:target,
   });
   if(pathname.endsWith('ns_control_promoter_status'))return Response.json({status:'reserved'});
   if(pathname.endsWith('_native_client_reserve')||pathname.endsWith('_client_grillad_reserve'))return Response.json(true);
   if(pathname.endsWith('_native_client_status'))return denyAfterCreate?new Response(null,{status:403}):Response.json('reserved');
   if(pathname.endsWith('_native_client_finish'))return Response.json(!failFinish);
   if(pathname.endsWith('_client_grillad_finish'))return Response.json({status:'billing_only',org:target});
   if(pathname.endsWith('_client_grillad_status'))return Response.json('complete');
   if(pathname.endsWith('/admin/users')){
    assert.equal(init.headers.apikey,'private-fixture');
    assert.equal(typeof input.password,'string');
    return Response.json({id:target});
   }
   if(pathname.endsWith('zp_stage_owner'))return Response.json({state:'staged',request_id:event,login_id:'zp-'+event.replaceAll('-',''),organization_id:target,member_id:id,site_id:session});
   if(pathname==='/family-provision'){
    assert.equal(hostname,'bootik-fixture.invalid');
    assert.equal(init.headers.Authorization,'Bearer bootik-private-test-token-with-32-chars');
    assert.equal(init.redirect,'error');
    assert.equal(input.central_actor_id,id);
    assert.equal(input.central_user_id,target);
    return Response.json({app_id:'BOOTIK',state:'provisioned',fresh:true,
     organization_id:input.organization_id,site_id:input.site_id,member_id:target,
     identifier:input.identifier,temporary_password:'fixture-bootik-secret_12'});
   }
   assert.fail('Unexpected host or path: '+hostname+pathname);
  },
 });
 return {
  calls,
  invoke:input=>h(new Request('https://fixture.invalid/test',{method:'POST',
   headers:{authorization:'Bearer '+jwt(aal)},body:JSON.stringify(input)})),
 };
}

const requestFor=(app)=>({action:'create',app,request_id:event,identity_verified:true,customer_consent:true,
 owner:'Fixture Owner',organization:'Fixture Business',site:'Fixture Site',activity:'Retail',
 universe:'retailer',profile:'boutique'});

test('publishes only explicitly configured product capabilities, and denies AAL1 before product calls',async()=>{
 const configured=nativeFixture({enabledApps:['naxa-services','zipple','loyable']});
 assert.deepEqual((await (await configured.invoke({action:'capabilities'})).json()).applications.map(x=>x.code),['naxa-services','zipple']);
 assert.equal((await configured.invoke(requestFor('bootik'))).status,403);
 assert.equal(configured.calls.filter(x=>x.pathname.endsWith('/admin/users')).length,0);
 const weak=nativeFixture({aal:'aal1'});
 assert.equal((await weak.invoke(requestFor('naxa-services'))).status,403);
 assert.equal(weak.calls.length,2);
 assert.ok(weak.calls[1].pathname.endsWith('_password_status'));
 const granted=nativeFixture({aal:'aal1',passwordPolicy:{state:'legacy',mfa_required:false}});
 assert.equal((await granted.invoke({action:'capabilities'})).status,200);
 const unauthorized=nativeFixture({aal:'aal1',passwordPolicy:{state:'ready',mfa_required:false},role:'commercial'});
 assert.equal((await unauthorized.invoke({action:'capabilities'})).status,403);
 for(const policy of [{state:'temporary',mfa_required:false},{state:'ready',mfa_required:true}]){
  const denied=nativeFixture({aal:'aal1',passwordPolicy:policy});
  assert.equal((await denied.invoke(requestFor('naxa-services'))).status,403);
  assert.equal(denied.calls.length,2);
 }
});

test('NAXA Services reserves before dedicated Auth creation, links native owner, and returns one-time secret',async()=>{
 const fixture=nativeFixture();
 const reply=await fixture.invoke(requestFor('naxa-services'));
 assert.equal(reply.status,200);
 const result=await reply.json();
 assert.equal(result.status,'onboarding_required');
 assert.equal(result.require_password_change,true);
 const createIndex=fixture.calls.findIndex(x=>x.pathname.endsWith('/admin/users'));
 assert.match(fixture.calls[createIndex-1].pathname,/ns_control_promoter_reserve$/);
 assert.match(fixture.calls[createIndex+1].pathname,/ns_control_promoter_finish$/);
 const auth=fixture.calls[createIndex].input;
 assert.equal(auth.email,'ns-'+event+'@example.invalid');
 assert.deepEqual(auth.app_metadata,{app_code:'naxa-services',control_naxa_services_request:event});
 assert.equal(result.temporary_password,auth.password);
 assert.deepEqual(await (await fixture.invoke({action:'status',app:'naxa-services',request_id:event})).json(),{ok:true,status:'reserved'});
});

test('BOOTIK emits only the native password and ZIPPLE emits only a staged result',async()=>{
 for(const [app,state,nativePath,marker] of [
  ['bootik','onboarding_required','/family-provision','bootik_provision_request'],
  ['zipple','staged','/rest/v1/rpc/zp_stage_owner','zipple_provision_request'],
 ]){
  const fixture=nativeFixture();
  const reply=await fixture.invoke(requestFor(app));
  assert.equal(reply.status,200);
  const result=await reply.json();
  const auth=fixture.calls.find(x=>x.pathname.endsWith('/admin/users'));
  assert.deepEqual(auth.input.app_metadata,{app_code:app,[marker]:event});
  assert.ok(fixture.calls.some(x=>x.pathname===nativePath));
  assert.equal(result.status,state);
  assert.equal(result.temporary_password===auth.input.password,app==='zipple');
 }
});

test('GrillaD alias never uses phone provider or exposes phone in Auth metadata',async()=>{
 const fixture=nativeFixture();
 const {password:operatorPassword,...request}=body;
 const rejected=await fixture.invoke({...body,action:'create'});
 assert.equal(rejected.status,403);
 assert.equal(fixture.calls.some(x=>x.pathname.endsWith('/admin/users')),false);
 const reply=await fixture.invoke({...request,action:'create'});
 assert.equal(reply.status,200);
 const result=await reply.json();
 const auth=fixture.calls.find(x=>x.pathname.endsWith('/admin/users')).input;
 assert.equal(result.status,'billing_only');
 assert.deepEqual(Object.keys(auth.app_metadata).sort(),['control_client_request','grillad_central_phone_hash','grillad_internal','grillad_username','must_change_password']);
 assert.match(auth.email,/^grillad-[a-f0-9]{48}@accounts\.grillad\.invalid$/);
 assert.equal(auth.app_metadata.grillad_username,result.login_id);
 assert.equal(auth.app_metadata.must_change_password,true);
 assert.equal(result.require_password_change,true);
 assert.equal(auth.phone,undefined);
 assert.match(result.temporary_password,/^[0-9a-f]{48}Aa9!$/);
 assert.equal(result.temporary_password,auth.password);
 assert.notEqual(result.temporary_password,operatorPassword);
 const replay=await fixture.invoke({app:'grillad',action:'status',request_id:event});
 assert.equal(replay.status,200);
 assert.deepEqual(await replay.json(),{ok:true,status:'complete'});
 assert.equal(fixture.calls.filter(x=>x.pathname.endsWith('/admin/users')).length,1);
});

test('native linkage failure or revoked session never emits the password or retries',async()=>{
 const failed=nativeFixture({failFinish:true});
 const result=await failed.invoke(requestFor('naxa-services'));
 assert.equal(result.status,403);
 assert.equal((await result.json()).temporary_password,undefined);
 assert.equal(failed.calls.filter(x=>x.pathname.endsWith('/admin/users')).length,1);
 const revoked=nativeFixture({denyAfterCreate:true});
 assert.equal((await revoked.invoke(requestFor('zipple'))).status,403);
 assert.ok(!revoked.calls.some(x=>x.pathname.endsWith('zp_stage_owner')));
});


test('BOOTIK transport accepts only the exact family Edge prefix and keeps native bearer and receipts',async()=>{
 const input={event_id:event,central_actor_id:id,central_user_id:target,organization_id:target,site_id:session,activity_id:session,universe:'retailer',profile:'boutique',organization_name:'Fixture org',site_name:'Fixture site',activity_name:'Fixture activity',display_name:'Fixture owner',identifier:'bootik-fixture'};
 const token='fixture-transport-token-'.repeat(2);
 for(const origin of ['https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/bootik-gateway','https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/bootik-gateway/']){
  let calls=0;const invoke=createBootikOrganizationProvisioner({origin,token,fetcher:async(url,init)=>{calls++;assert.equal(url.href,'https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/bootik-gateway/family-provision');assert.equal(init.headers.Authorization,'Bearer '+token);assert.equal(init.redirect,'error');return Response.json({app_id:'BOOTIK',state:'provisioned',fresh:true,organization_id:target,site_id:session,member_id:target,identifier:input.identifier,temporary_password:'a'.repeat(24)})}});assert.equal((await invoke(input)).require_password_change,true);assert.equal(calls,1);
 }
 for(const origin of ['https://other.supabase.co/functions/v1/bootik-gateway','https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/grillad','https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/bootik-gateway?x=1'])assert.throws(()=>createBootikOrganizationProvisioner({origin,token}),/NOT_CONFIGURED/);
});

test('V2 native provision seam binds app-specific adapter only after success; never returns internal credential',async()=>{
 for(const [app,prefix] of [['bootik','BK'],['zipple','ZP'],['naxa-services','NS'],['grillad','GR']]){
  const {password,...grilladBody}=body;
  const input={...(app==='grillad'?{...grilladBody,action:'create'}:requestFor(app)),identity_version:2,family_name:'Fixture'};
  let fixture;
  fixture=nativeFixture({identityV2Adapters:{[app]:{issue:async(actor,request)=>{
   assert.deepEqual(actor,{id,session});assert.equal(request.requestId,event);assert.equal(request.familyName,'Fixture');assert.equal(request.native.userId,target);assert.ok(!('temporary_password' in request.native));assert.ok(fixture.calls.at(-1).pathname.endsWith('_finish'));
   return {ok:true,identifier:prefix+'-FIXTURE',code:'012345',expiresIn:600};
  }}}});
  const response=await fixture.invoke(input);
  assert.equal(response.status,200);const out=await response.json();assert.equal(out.identity_version,2);assert.equal(out.login_id,prefix+'-FIXTURE');assert.equal(out.activation_code,'012345');assert.ok(!('temporary_password' in out));
  const disabled=nativeFixture();assert.equal((await disabled.invoke(input)).status,403);assert.ok(!disabled.calls.some(x=>x.pathname.endsWith('/admin/users')));
 }
});
test('uncertain V2 issuance never returns native password',async()=>{
 const f=nativeFixture({identityV2Adapters:{zipple:{issue:async()=>{throw Error('uncertain')}}}});
 const response=await f.invoke({...requestFor('zipple'),identity_version:2,family_name:'Fixture'});
 assert.equal(response.status,403);assert.ok(!('temporary_password' in await response.json()));
});

test('explicit V2 policy blocks legacy fallback and missing issuer before reservation',async()=>{const f=nativeFixture({requiredIdentityV2Apps:['grillad']});const caps=await (await f.invoke({action:'capabilities'})).json();assert.ok(!caps.applications.some(x=>x.code==='grillad'));for(const input of [requestFor('grillad'),{...requestFor('grillad'),identity_version:2,family_name:'Fixture'}]){const r=await f.invoke(input);assert.equal(r.status,503);assert.equal((await r.json()).error,'IDENTITY_V2_REQUIRED');}assert.ok(f.calls.every(x=>!x.pathname.includes('reserve')&&!x.pathname.includes('/admin/users')));const ready=nativeFixture({requiredIdentityV2Apps:['grillad'],identityV2Adapters:{grillad:{issue:async()=>{throw Error('not called')}}}});assert.equal((await ready.invoke(requestFor('grillad'))).status,503);assert.ok(ready.calls.every(x=>!x.pathname.includes('reserve')&&!x.pathname.includes('/admin/users')));});
