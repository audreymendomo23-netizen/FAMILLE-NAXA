import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const bundle=JSON.parse(readFileSync(new URL('./first-use-provider-v20.json',import.meta.url),'utf8'));
const dir=mkdtempSync(join(tmpdir(),'grillad-provider-'));
for(const f of bundle.files)writeFileSync(join(dir,f.name),f.content);
const {handle}=await import(pathToFileURL(join(dir,'handler.mjs')).href);
const origin='https://grillad.pages.dev',base='https://fixture.supabase.co';
const env={url:base,key:'fixture-public',service:'fixture-service',firstUseEnabled:true,origins:[origin]};
const requestId='20000000-0000-4000-8000-000000000001',uid='10000000-0000-4000-8000-000000000001';
const username='gr-'+requestId.replaceAll('-','').slice(0,20);
const alias='grillad-'+createHash('sha256').update('grillad:internal:'+username).digest('hex').slice(0,48)+'@accounts.grillad.invalid';
const oldPassword='FixtureTemp-12345!',newPassword='FixtureNew-67890!';
const body={action:'first_use',phone:username,password:oldPassword,new_password:newPassword};
const req=(payload=body,from=origin)=>new Request(base+'/functions/v1/grillad',{method:'POST',headers:{origin:from,'content-type':'application/json'},body:JSON.stringify(payload)});
const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{'content-type':'application/json'}});
test('privileged rotation RPCs use matching service key, native Auth proof remains public-key scoped',async()=>{
 let metadata={grillad_internal:true,grillad_username:username,control_client_request:requestId,must_change_password:true,grillad_central_phone_hash:'a'.repeat(64)};
 let state='pending',attempt=null,changed=false,closed=0;const seen=[];
 const res=await handle(req(),env,async(url,init)=>{
  const path=new URL(url).pathname;const headers=new Headers(init.headers);const payload=init.body?JSON.parse(init.body):null;seen.push(path);
  if(path.startsWith('/rest/v1/rpc/')){
   assert.equal(headers.get('apikey'),env.service);assert.equal(headers.get('authorization'),'Bearer '+env.service);
   if(path.endsWith('_auth_begin'))return json(true);
   if(path.endsWith('_first_use_context'))return json({state,attempt});
   if(path.endsWith('_first_use_begin')){assert.equal(state,'pending');attempt=payload.p_attempt;state='rotating';return json(true)}
   if(path.endsWith('_first_use_finish')){assert.equal(state,'rotating');assert.equal(payload.p_attempt,attempt);assert.equal(changed,true);assert.equal(closed,2);state='complete';return json(true)}
  }
  if(path==='/auth/v1/token'){
   assert.equal(headers.get('apikey'),env.key);assert.equal(headers.get('authorization'),'Bearer '+env.key);assert.equal(payload.email,alias);
   assert.equal(payload.password,changed?newPassword:oldPassword);
   return json({access_token:'fixture-token',user:{id:uid,email:alias,email_confirmed_at:'2026-12-06T00:00:00Z',app_metadata:metadata}});
  }
  if(path==='/auth/v1/logout'){assert.equal(headers.get('apikey'),env.key);assert.equal(headers.get('authorization'),'Bearer fixture-token');closed++;return new Response(null,{status:204})}
  if(path==='/auth/v1/admin/users/'+uid){assert.equal(headers.get('apikey'),env.service);assert.equal(headers.get('authorization'),'Bearer '+env.service);assert.equal(payload.password,newPassword);metadata=payload.app_metadata;assert.equal(metadata.must_change_password,false);changed=true;return json({id:uid})}
  throw Error('unexpected fixture route');
 });
 assert.equal(res.status,200);assert.deepEqual(await res.json(),{result:{state:'complete'}});assert.equal(state,'complete');assert.equal(closed,2);assert.equal(seen.filter(p=>p.includes('/admin/users/')).length,1);
});
test('invalid credentials never initiate a rotation or privileged password update',async()=>{
 const seen=[];
 const res=await handle(req(),env,async(url,init)=>{const path=new URL(url).pathname;seen.push(path);if(path.endsWith('_auth_begin')){assert.equal(new Headers(init.headers).get('apikey'),env.service);return json(true)}if(path==='/auth/v1/token')return json({},400);throw Error('unexpected fixture route')});
 assert.equal(res.status,401);assert.deepEqual(await res.json(),{error:'INVALID_CREDENTIALS'});assert.equal(seen.length,3);
});
test('invalid origin or input do not contact upstream',async()=>{
 let n=0;const fetcher=async()=>{n++;throw Error('unexpected')};
 assert.equal((await handle(req(body,'https://foreign.invalid'),env,fetcher)).status,403);
 assert.equal((await handle(req({...body,phone:'invalid'}),env,fetcher)).status,400);
 assert.equal(n,0);
});
test.after(()=>rmSync(dir,{recursive:true,force:true}));
