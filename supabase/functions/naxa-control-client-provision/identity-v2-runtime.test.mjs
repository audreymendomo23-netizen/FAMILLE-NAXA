import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,webcrypto} from 'node:crypto';
import {configureGrilladV2Issuer} from './identity-v2-runtime.mjs';
test('disabled by default and incomplete configuration fails closed',()=>{
 assert.deepEqual(configureGrilladV2Issuer({enabled:false}),{});
 assert.throws(()=>configureGrilladV2Issuer({enabled:true,keyHex:'x',query:async()=>[]}));
 assert.throws(()=>configureGrilladV2Issuer({enabled:true,keyHex:'a'.repeat(64)}));
});
test('production adapter sends only fixed SQL and parameterized native scope',async()=>{
 const actor={id:randomUUID(),session:randomUUID()},requestId=randomUUID(),userId=randomUUID(),organizationId=randomUUID(),nativeLogin='gr-'+requestId.replaceAll('-','').slice(0,20);
 const calls=[];
 const apps=configureGrilladV2Issuer({enabled:true,keyHex:'a'.repeat(64),crypto:webcrypto,query:async(sql,args)=>{
  calls.push({sql,args});
  assert.equal(args.length,7);assert.match(sql,/\$1::uuid/);assert.equal(sql.includes(userId),false);
  if(sql.includes('gr_v2_prepare_scoped'))return [{value:{user_id:userId,provision_id:requestId,organization_id:organizationId,native_login:nativeLogin,identifier:'GR-MENDOMO'}}];
  assert.match(sql,/gr_v2_issue_scoped/);assert.match(args[6],/^[a-f0-9]{64}$/);return [{value:true}];
 }});
 const issued=await apps.grillad.issue(actor,{requestId,familyName:'Méndomo',native:{userId,organizationId,nativeLogin}});
 assert.equal(issued.ok,true);assert.equal(issued.identifier,'GR-MENDOMO');assert.match(issued.code,/^[0-9]{6}$/);
 assert.equal(calls.length,2);
 assert.deepEqual(calls[0].args,[actor.id,actor.session,requestId,userId,organizationId,nativeLogin,'MENDOMO']);
 assert.deepEqual(calls[1].args.slice(0,6),[actor.id,actor.session,requestId,userId,organizationId,'GR-MENDOMO']);
});
