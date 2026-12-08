import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {createGrilladActivationCandidate} from './native-adapter.mjs';
const user='10000000-0000-4000-8000-000000000001',provision='20000000-0000-4000-8000-000000000002',operation='30000000-0000-4000-8000-000000000003',session='40000000-0000-4000-8000-000000000004';
const identifier='GR-MENDOMO2';
async function fixture({badProof=false,badIdentity=false,collision=false,denyRate=false,writeLost=false}={}){
 const calls=[];let password,metadata,codeDigest,ticketDigest;
 const username='gr-'+provision.replaceAll('-','').slice(0,20);
 const bytes=await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode('grillad:internal:'+username));
 const email='grillad-'+Buffer.from(bytes).toString('hex').slice(0,48)+'@accounts.grillad.invalid';
 metadata={grillad_internal:true,grillad_username:username,control_client_request:provision,grillad_central_phone_hash:'a'.repeat(64),must_change_password:true};
 const native=()=>({id:user,email,email_confirmed_at:'fixture',app_metadata:{...metadata}});
 const provider={
  authorizeIssue:async()=>({user_id:user,identifier}),
  allowAttempt:async()=>!denyRate,passwordAllowed:async()=>true,
  getUser:async()=>({...native(),...(badIdentity?{id:operation}:{})}),
  context:async()=>({state:'rotating',attempt:operation}),
  change:async(id,p,m)=>{calls.push('change');assert.equal(id,user);password=p;metadata=m;if(writeLost)throw Error('uncertain response')},
  verifyAndClose:async(e,p)=>{calls.push('verifyAndClose');assert.equal(e,email);assert.equal(p,password);return badProof?null:native()},
  finish:async(u,pr,op)=>{calls.push('nativeFinish');assert.deepEqual([u,pr,op],[user,provision,operation]);return true}
 };
 const privateCall=async(name,args)=>{
  calls.push(name);
  switch(name){
   case 'activation_v2_issue':codeDigest=args.p_digest;assert.equal(args.p_user,user);return true;
   case 'activation_v2_exchange':if(args.p_code_digest!==codeDigest||!codeDigest)return false;codeDigest=null;ticketDigest=args.p_ticket_digest;return true;
   case 'activation_v2_reserve':if(collision)return {ok:false,error:'IDENTIFIER_UNAVAILABLE'};if(!ticketDigest||args.p_ticket!==ticketDigest)return null;ticketDigest=null;return {ok:true,user_id:user,provision_id:provision,operation,identifier:args.p_login};
   case 'activation_v2_finish':return true;
   case 'activation_v2_review':return true;
   default:throw Error('unexpected function');
  }
 };
 const api=createGrilladActivationCandidate({privateCall,provider,key:new Uint8Array(32).fill(7),crypto:webcrypto});
 return {api,calls};
}
const fields={identifier:'GR-NOUVEAU2',password:'motdepasse',confirmation:'motdepasse'};
async function begin(api){const issued=await api.issue({id:user,session},{});assert.equal(issued.ok,true);assert.match(issued.code,/^[0-9]{6}$/);const proof=await api.begin({identifier,code:issued.code},{});assert.equal(proof.ok,true);assert.equal(proof.expiresIn,300);return proof.ticket;}
test('reservation and native proof precede commit; replay denied',async()=>{
 const {api,calls}=await fixture();const ticket=await begin(api);
 assert.deepEqual(await api.complete({ticket,fields}),{ok:true,identifier:fields.identifier});
 assert.equal((await api.complete({ticket,fields})).ok,false);
 assert.deepEqual(calls.slice(0,7),['activation_v2_issue','activation_v2_exchange','activation_v2_reserve','change','verifyAndClose','nativeFinish','activation_v2_finish']);
});
test('unverified native proof requires review, not second write',async()=>{
 const {api,calls}=await fixture({badProof:true});const ticket=await begin(api);
 assert.equal((await api.complete({ticket,fields})).error,'ACTIVATION_REVIEW_REQUIRED');
 assert.equal(calls.filter(x=>x==='change').length,1);
 assert.ok(calls.includes('activation_v2_review'));assert.ok(!calls.includes('activation_v2_finish'));
});
test('mismatched native identity stops before write',async()=>{
 const {api,calls}=await fixture({badIdentity:true});const ticket=await begin(api);
 assert.equal((await api.complete({ticket,fields})).error,'ACTIVATION_REVIEW_REQUIRED');
 assert.ok(!calls.includes('change'));
});
test('collision does not change credentials',async()=>{
 const {api,calls}=await fixture({collision:true});const ticket=await begin(api);
 assert.equal((await api.complete({ticket,fields})).error,'IDENTIFIER_UNAVAILABLE');assert.ok(!calls.includes('change'));
});
test('rate limiter denies exchange before private store',async()=>{
 const {api,calls}=await fixture({denyRate:true});const issue=await api.issue({id:user,session},{});
 assert.equal((await api.begin({identifier,code:issue.code},{})).ok,false);assert.ok(!calls.includes('activation_v2_exchange'));
});
test('lost native write reply is reconciled by exact proof without duplicate write',async()=>{
 const {api,calls}=await fixture({writeLost:true});const ticket=await begin(api);
 assert.equal((await api.complete({ticket,fields})).ok,true);assert.equal(calls.filter(x=>x==='change').length,1);
});
