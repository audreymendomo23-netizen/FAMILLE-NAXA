import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createGrilladV2NativeRotation} from './grillad-v2-native-rotation.mjs';
const operation='10000000-0000-4000-8000-000000000001',user_id='20000000-0000-4000-8000-000000000001',provision_id='30000000-0000-4000-8000-000000000001',identifier='GR-FIXTURE';
const native_login='gr-'+provision_id.replaceAll('-','').slice(0,20);
const auth_alias='grillad-'+createHash('sha256').update('grillad:internal:'+native_login).digest('hex').slice(0,48)+'@accounts.grillad.invalid';
const reserved={operation,user_id,provision_id,identifier};
function fixture(mode){
 const calls=[];
 let u={id:user_id,email:auth_alias,email_confirmed_at:'fixture',is_anonymous:false,app_metadata:{grillad_internal:true,grillad_username:native_login,control_client_request:provision_id,grillad_central_phone_hash:'a'.repeat(64),must_change_password:true,existing:true}};
 const store={rotationContext:async()=>({...reserved,native_login,auth_alias,...(mode==='wrong-context'?{user_id:operation}:{})})};
 const provider={
  read:async id=>{calls.push('read');assert.equal(id,user_id);return u},
  change:async(id,pw,meta)=>{calls.push('change');assert.equal(id,user_id);assert.equal(pw,'abcdefgh');assert.equal(meta.existing,true);u={...u,app_metadata:meta}},
  verifyAndRevoke:async(email,pw)=>{calls.push('proof');assert.equal(email,auth_alias);assert.equal(pw,'abcdefgh');if(mode==='revocation-error')throw Error('fixture');return mode==='wrong-proof'?{...u,id:operation}:u}
 };
 return {calls,adapter:createGrilladV2NativeRotation({store,provider,passwordAllowed:async()=>true})};
}
test('native V2 exact identity and provider proof',async()=>{const f=fixture();assert.deepEqual(await f.adapter.rotateAndVerify(reserved,'abcdefgh'),{verified:true,operation});assert.deepEqual(f.calls,['read','change','proof'])});
test('wrong context is rejected before Auth access',async()=>{const f=fixture('wrong-context');await assert.rejects(()=>f.adapter.rotateAndVerify(reserved,'abcdefgh'));assert.deepEqual(f.calls,[])});
test('proof mismatch or revocation error cannot finalize',async()=>{for(const m of ['wrong-proof','revocation-error']){const f=fixture(m);await assert.rejects(()=>f.adapter.rotateAndVerify(reserved,'abcdefgh'));assert.deepEqual(f.calls,['read','change','proof'])}});
