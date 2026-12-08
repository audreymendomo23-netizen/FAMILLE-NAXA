import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,createHmac} from 'node:crypto';
import {createGrilladV2IssueAdapter} from './grillad-v2-issue-adapter.mjs';
const actor={id:'10000000-0000-4000-8000-000000000001',session:'20000000-0000-4000-8000-000000000001'};
const requestId='30000000-0000-4000-8000-000000000001',userId='40000000-0000-4000-8000-000000000001',organizationId='50000000-0000-4000-8000-000000000001';
const nativeLogin='gr-'+requestId.replaceAll('-','').slice(0,20);
const request={requestId,familyName:'Méndomo',native:{userId,organizationId,nativeLogin}};
const key=new Uint8Array(32).fill(7);
const pending={identifier:'GR-MENDOMO2',user_id:userId,provision_id:requestId,organization_id:organizationId,native_login:nativeLogin};
test('central issuance reuses common HMAC engine and exact native binding',async()=>{
 let bound;
 const adapter=createGrilladV2IssueAdapter({key,crypto:webcrypto,transport:{
  async prepare(ctx){assert.deepEqual(ctx,{actor:actor.id,session:actor.session,requestId,userId,organizationId,nativeLogin,stem:'MENDOMO'});return pending;},
  async issueBound(ctx){bound=ctx;return true;}
 }});
 const result=await adapter.issue(actor,request);
 assert.equal(result.ok,true);assert.equal(result.identifier,pending.identifier);assert.match(result.code,/^[0-9]{6}$/);assert.equal(result.expiresIn,600);
 const digest=createHmac('sha256',key).update(JSON.stringify(['activation-code-v2','grillad',pending.identifier,result.code])).digest('hex');
 assert.deepEqual(bound,{actor:actor.id,session:actor.session,requestId,userId,organizationId,identifier:pending.identifier,digest});
 assert.equal(adapter.begin,undefined);assert.equal(adapter.complete,undefined);
});
test('no code for invalid or mismatched context, denied database or foreign alias',async()=>{
 for(const altered of [{...pending,user_id:actor.id},{...pending,provision_id:actor.id},{...pending,organization_id:actor.id},{...pending,native_login:'wrong'},{...pending,identifier:'BK-MENDOMO'},{...pending,identifier:'GR-'+ 'A'.repeat(20)},null]){
  let calls=0;
  const adapter=createGrilladV2IssueAdapter({key,crypto:webcrypto,transport:{prepare:async()=>altered,issueBound:async()=>{calls++;return true;}}});
  assert.deepEqual(await adapter.issue(actor,request),{ok:false,error:'ACTIVATION_DENIED'});assert.equal(calls,0);
 }
 let calls=0;
 const adapter=createGrilladV2IssueAdapter({key,crypto:webcrypto,transport:{prepare:async()=>{calls++;return pending;},issueBound:async()=>false}});
 assert.equal((await adapter.issue(actor,{...request,native:{...request.native,nativeLogin:'wrong'}})).ok,false);assert.equal(calls,0);
 assert.deepEqual(await adapter.issue(actor,request),{ok:false,error:'ACTIVATION_DENIED'});
});
