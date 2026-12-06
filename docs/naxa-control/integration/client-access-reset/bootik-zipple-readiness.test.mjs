import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const b=JSON.parse(readFileSync(new URL('./bootik-zipple-readiness-candidates.json',import.meta.url),'utf8'));
const dir=mkdtempSync(join(tmpdir(),'native-readiness-'));
for(const name of ['bootik','zipple','control']){
 mkdirSync(join(dir,name));
 for(const f of b[name].files)writeFileSync(join(dir,name,f.name),f.content);
}
const {createEdgeHandler}=await import(pathToFileURL(join(dir,'bootik','edge-handler.mjs')).href);
const {createBootikService}=await import(pathToFileURL(join(dir,'bootik','service.mjs')).href);
const {createZippleOwnerOnboarding}=await import(pathToFileURL(join(dir,'zipple','owner-onboarding.mjs')).href);
const {createClientProvisionHandler}=await import(pathToFileURL(join(dir,'control','handler.mjs')).href);
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json'}});
const actor='10000000-0000-4000-8000-000000000001',sid='20000000-0000-4000-8000-000000000001',event='30000000-0000-4000-8000-000000000001';
const jwt='fixture.'+Buffer.from(JSON.stringify({sub:actor,session_id:sid,aal:'aal2'})).toString('base64url')+'.fixture';
const base='https://fixture.supabase.co',bootikOrigin='https://bootik.fixture.invalid',token='FixtureOnlyNotAProductionToken12345';
const docs=[{kind:'privacy',version:'fixture-v1',title:'Fixture privacy',content:'Synthetic fixture only'},{kind:'terms',version:'fixture-v1',title:'Fixture terms',content:'Synthetic fixture only'}];
test('Bootik closed and browser-origin readiness never reach native service',async()=>{
 let called=0;const getService=async()=>{called++;throw Error('unexpected')};
 const req=(origin)=>new Request('https://fixture.invalid/functions/v1/bootik-gateway/family-readiness',{method:'POST',headers:{authorization:'Bearer '+token,...(origin?{origin}:{}),'content-type':'application/json'},body:JSON.stringify({app_id:'BOOTIK'})});
 assert.equal((await createEdgeHandler({enabled:false,getService})(req())).status,503);
 assert.equal((await createEdgeHandler({enabled:true,origin:bootikOrigin,getService})(req(bootikOrigin))).status,403);
 assert.equal(called,0);
});
test('central preflight excludes blocked products and denies creation before reserving or creating Auth users',async()=>{
 const seen=[];
 const fetcher=async(url,init)=>{
  const u=new URL(url),path=u.pathname,body=init.body?JSON.parse(init.body):null;seen.push(path);
  if(path==='/auth/v1/user')return json({id:actor,app_metadata:{app_code:'naxa-control'}});
  if(path.endsWith('/naxa_control_dashboard'))return json({role:'administrator'});
  if(path.endsWith('/zp_owner_documents'))return json(null);
  if(path==='/family-readiness'){assert.equal(init.headers.Authorization,'Bearer '+token);return json({status:'closed'},503)}
  throw Error('unexpected fixture route '+path);
 };
 const handler=createClientProvisionHandler({url:base,anon:'fixture-public',service:'fixture-service',fetcher,enabledApps:['grillad','bootik','zipple'],grilladAlias:true,bootikConfig:{origin:bootikOrigin,token}});
 const req=body=>new Request(base+'/functions/v1/naxa-control-client-provision',{method:'POST',headers:{authorization:'Bearer '+jwt,origin:'https://naxa-control.pages.dev'},body:JSON.stringify(body)});
 const caps=await (await handler(req({action:'capabilities'}))).json();
 assert.deepEqual(caps.applications.map(x=>x.code),['grillad']);assert.deepEqual(caps.blocked_applications.map(x=>x.code).sort(),['bootik','zipple']);
 for(const app of ['bootik','zipple']){
  const res=await handler(req({action:'create',app,request_id:event,identity_verified:true,customer_consent:true,organization:'Fixture',site:'Site',owner:'Fixture Owner',activity:'Commerce',universe:'retailer',profile:'boutique'}));
  assert.equal(res.status,503);assert.equal((await res.json()).error,'NATIVE_NOT_READY');
 }
 assert.ok(seen.every(path=>!path.includes('native_client_reserve')&&!path.includes('admin/users')));
});
test('Zipple new staged password policy rejects short or missing classes before rotation, preserves legacy reconciliation',async()=>{
 const account='40000000-0000-4000-8000-000000000001',attempt='50000000-0000-4000-8000-000000000001',login='zp-'+event.replaceAll('-',''),alias=login+'@example.invalid';
 let writes=0,rotations=0,state='staged',password='FixtureTemp-12345!',metadata={app_code:'zipple',zipple_provision_request:event};
 const api=createZippleOwnerOnboarding({
  rpc:async(name)=>{if(name==='zp_owner_onboarding_identity')return {request_id:event,auth_user_id:account,auth_alias:alias,state,rotation_attempt:state==='staged'?null:attempt};if(name==='zp_owner_documents')return docs;if(name==='zp_begin_owner_rotation'){rotations++;state='rotating';return true}if(name==='zp_complete_owner_onboarding'){state='complete';return true}throw Error('unexpected')},
  rateLimit:async()=>{},verifyPassword:async(email,p)=>p===password?{id:account,email:alias,email_confirmed_at:'fixture',app_metadata:metadata}:null,
  rotatePassword:async(id,p,m)=>{writes++;password=p;metadata=m},newAttempt:()=>attempt
 });
 const input={identifier:login,currentPassword:password,locale:'fr',acceptances:{privacy:'fixture-v1',terms:'fixture-v1'}};
 for(const v of ['Naxa202','naxa2027','NAXA2027','NaxaTest'])assert.equal((await api.complete({...input,newPassword:v})).state,'invalid_password');
 assert.equal(writes,0);assert.equal(rotations,0);
 assert.equal((await api.complete({...input,newPassword:'Naxa2027'})).state,'complete');assert.equal(writes,1);assert.equal(rotations,1);
});

test('Zipple receipt and completion follow successful native credential proof and logout; refusal leaves reservation for review',async()=>{
 const account='40000000-0000-4000-8000-000000000001',org='50000000-0000-4000-8000-000000000001',member='60000000-0000-4000-8000-000000000001',site='70000000-0000-4000-8000-000000000001',login='zp-'+event.replaceAll('-','');
 for(const fail of ['proof','logout','none']){
  let seen=[],password;
  const fetcher=async(url,init)=>{
   const path=new URL(url).pathname,p=init.body?JSON.parse(init.body):null;
   if(path==='/auth/v1/user')return json({id:actor,app_metadata:{app_code:'naxa-control'}});
   if(path.endsWith('/naxa_control_dashboard'))return json({role:'administrator'});
   if(path.endsWith('/zp_owner_documents'))return json(docs);
   if(path.endsWith('/naxa_control_native_client_reserve')){seen.push('reserve');return json(true)}
   if(path==='/auth/v1/admin/users'){seen.push('create');password=p.password;return json({id:account})}
   if(path.endsWith('/naxa_control_native_client_status'))return json('reserved');
   if(path.endsWith('/zp_stage_owner')){seen.push('stage');return json({state:'staged',request_id:event,login_id:login,organization_id:org,member_id:member,site_id:site})}
   if(path==='/auth/v1/token'){seen.push('proof');assert.equal(p.email,login+'@example.invalid');assert.equal(p.password,password);return fail==='proof'?json({},400):json({access_token:'fixture',user:{id:account,email:login+'@example.invalid',email_confirmed_at:'fixture',app_metadata:{app_code:'zipple',zipple_provision_request:event}}})}
   if(path==='/auth/v1/logout'){seen.push('logout');return fail==='logout'?json({},503):new Response(null,{status:204})}
   if(path.endsWith('/naxa_control_native_client_finish')){seen.push('finish');return json(true)}
   throw Error('unexpected '+path)
  };
  const handler=createClientProvisionHandler({url:base,anon:'fixture-public',service:'fixture-service',fetcher,enabledApps:['zipple']});
  const req=new Request(base+'/functions/v1/naxa-control-client-provision',{method:'POST',headers:{authorization:'Bearer '+jwt,origin:'https://naxa-control.pages.dev'},body:JSON.stringify({action:'create',app:'zipple',request_id:event,identity_verified:true,customer_consent:true,organization:'Fixture',site:'Site'})});
  const res=await handler(req),out=await res.json();
  if(fail==='none'){assert.equal(res.status,200);assert.equal(out.temporary_password,password);assert.deepEqual(seen,['reserve','create','stage','proof','logout','finish'])}
  else{assert.notEqual(res.status,200);assert.equal(out.temporary_password,undefined);assert.ok(!seen.includes('finish'))}
 }
});

test.after(()=>rmSync(dir,{recursive:true,force:true}));
