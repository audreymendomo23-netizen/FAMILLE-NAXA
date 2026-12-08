import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,createHmac,randomUUID} from 'node:crypto';
import {createProductV2IssueAdapter} from './product-v2-issue-adapter.mjs';
const actor={id:randomUUID(),session:randomUUID()},requestId=randomUUID(),centralUserId=randomUUID(),organizationId=randomUUID(),nativeAccountId=randomUUID();
const key=new Uint8Array(32).fill(41);
const fixtures=[
 ['bootik','bk-'+requestId.replaceAll('-',''),'BK-MENDOMO','onboarding_required','BK-'+ 'A'.repeat(32)],
 ['zipple','zp-'+requestId.replaceAll('-',''),'ZP-MENDOMO','staged','ZP-'+ 'A'.repeat(32)],
 ['naxa-services','NS-123456ABCDEF','NS-MENDOMO','onboarding_required','NS-ABCDEF123456']
];
for(const [app,nativeLogin,identifier,status,reserved] of fixtures){
 const request={requestId,familyName:'Méndomo',native:{userId:centralUserId,organizationId,nativeLogin}};
 const pending={app,status,activation_state:'pending',central_user_id:centralUserId,provision_id:requestId,organization_id:organizationId,native_login:nativeLogin,native_account_id:nativeAccountId,identifier};
 test(app+' uses common HMAC with independently bound native account',async()=>{
  let bound;
  const api=createProductV2IssueAdapter({app,key,crypto:webcrypto,transport:{
   prepare:async c=>{assert.deepEqual(c,{app,actor:actor.id,session:actor.session,requestId,centralUserId,organizationId,nativeLogin,stem:'MENDOMO'});return pending;},
   issueBound:async c=>{bound=c;return true;}
  }});
  const result=await api.issue(actor,request);
  assert.equal(result.ok,true);assert.equal(result.identifier,identifier);assert.match(result.code,/^[0-9]{6}$/);assert.equal(result.expiresIn,600);
  const digest=createHmac('sha256',key).update(JSON.stringify(['activation-code-v2',app,identifier,result.code])).digest('hex');
  assert.deepEqual(bound,{app,actor:actor.id,session:actor.session,requestId,centralUserId,organizationId,nativeLogin,nativeAccountId,identifier,digest});
  assert.notEqual(bound.nativeAccountId,bound.centralUserId);
 });
 test(app+' refuses substitution, legacy namespaces and unconfirmed writes',async()=>{
  for(const p of [null,{...pending,app:'grillad'},{...pending,status:'complete'},{...pending,activation_state:'complete'},{...pending,central_user_id:randomUUID()},{...pending,provision_id:randomUUID()},{...pending,organization_id:randomUUID()},{...pending,native_login:'wrong'},{...pending,native_account_id:'invalid'},{...pending,identifier:reserved},{...pending,identifier:'GR-OTHER'}]){
   let writes=0;const api=createProductV2IssueAdapter({app,key,crypto:webcrypto,transport:{prepare:async()=>p,issueBound:async()=>{writes++;return true;}}});
   assert.equal((await api.issue(actor,request)).ok,false);assert.equal(writes,0);
  }
  let reads=0;const api=createProductV2IssueAdapter({app,key,crypto:webcrypto,transport:{prepare:async()=>{reads++;return pending;},issueBound:async()=>false}});
  assert.equal((await api.issue(actor,{...request,native:{...request.native,nativeLogin:'wrong'}})).ok,false);assert.equal(reads,0);
  assert.equal((await api.issue(actor,request)).ok,false);
 });
}
test('unqualified app and incomplete transport fail at configuration',()=>{
 assert.throws(()=>createProductV2IssueAdapter({app:'grillad',key,transport:{prepare(){},issueBound(){}}}));
 assert.throws(()=>createProductV2IssueAdapter({app:'bootik',key,transport:{prepare(){}}}));
});
