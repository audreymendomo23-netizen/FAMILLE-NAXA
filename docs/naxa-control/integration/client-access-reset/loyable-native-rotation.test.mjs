import test from 'node:test';
import assert from 'node:assert/strict';
import {createLoyableNativeRotation} from './loyable-native-rotation.mjs';
const operation='10000000-0000-4000-8000-000000000001',account_id='20000000-0000-4000-8000-000000000001',auth_user_id='30000000-0000-4000-8000-000000000001',identifier='LY-FIXTURE',auth_alias='ly-'+account_id+'@example.invalid';
const reserved={operation,account_id,identifier},ctx={...reserved,auth_user_id,auth_alias};
function fixture({badContext=false,badProof=false,failedLogout=false,rejectedPassword=false}={}){
 const calls=[];
 const api=createLoyableNativeRotation({store:{rotationContext:async(o,a)=>{assert.equal(o,operation);assert.equal(a,account_id);return badContext?{...ctx,account_id:auth_user_id}:ctx}},url:'https://fixture.invalid',anon:'public-fixture',service:'service-fixture',passwordAllowed:async()=>!rejectedPassword,fetcher:async(url,options)=>{
  const u=new URL(url);calls.push({path:u.pathname,method:options.method});
  if(u.pathname.endsWith('/admin/users/'+auth_user_id)){
   assert.equal(options.headers.apikey,'service-fixture');
   if(options.method==='GET')return Response.json({id:auth_user_id,email:auth_alias,app_metadata:{provider:'email',existing:true}});
   const b=JSON.parse(options.body);assert.equal(b.password,'fixture-password');assert.deepEqual(b.app_metadata,{provider:'email',existing:true,loyable_v2_operation:operation});
   return Response.json({id:auth_user_id,app_metadata:b.app_metadata});
  }
  assert.equal(options.headers.apikey,'public-fixture');
  if(u.pathname==='/auth/v1/token'){assert.equal(JSON.parse(options.body).email,auth_alias);return Response.json({user:{id:badProof?account_id:auth_user_id},access_token:'proof-fixture'})}
  if(u.pathname==='/auth/v1/logout'){assert.equal(u.searchParams.get('scope'),'global');assert.equal(options.headers.authorization,'Bearer proof-fixture');return new Response(null,{status:failedLogout?403:204})}
  throw Error('Unexpected path');
 }});
 return {api,calls};
}
test('exact native identity, password proof and global signout before completion',async()=>{const {api,calls}=fixture();assert.deepEqual(await api.rotateAndVerify(reserved,'fixture-password'),{verified:true,operation});assert.deepEqual(calls.map(x=>x.method),['GET','PUT','POST','POST']);});
test('invalid binding and rejected password do not contact provider',async()=>{for(const options of [{badContext:true},{rejectedPassword:true}]){const {api,calls}=fixture(options);await assert.rejects(()=>api.rotateAndVerify(reserved,'fixture-password'));assert.equal(calls.length,0);}});
test('mismatched native identity or failed global revocation never returns success',async()=>{for(const options of [{badProof:true},{failedLogout:true}]){const {api}=fixture(options);await assert.rejects(()=>api.rotateAndVerify(reserved,'fixture-password'));}});
