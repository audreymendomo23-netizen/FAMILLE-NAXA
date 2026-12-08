import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../handler.mjs';
const id='12345678-1234-1234-1234-123456789abc',ticket='a'.repeat(64);
const env={url:'https://test.supabase.co',key:'public-test-key',service:'server-only-fixture',origins:['https://grillad.test']};
const req=body=>new Request('https://test.supabase.co/functions/v1/grillad',{method:'POST',headers:{Origin:'https://grillad.test'},body:JSON.stringify(body)});
const never=()=>{throw Error('unexpected upstream')};
const begin={action:'identity_v2_begin',identifier:'GR-MENDOMO2',code:'000042',installation:id};
const complete={action:'identity_v2_complete',ticket,fields:{identifier:'GR-MENDOMO3',password:'motdepasse',confirmation:'motdepasse'}};
test('gateway never advertises or accepts V2 when durable service not ready',async()=>{
 for(const config of [env,{...env,identityV2Service:{ready:async()=>false,begin:never,complete:never}}]){
  const r=await handle(req({action:'identity_v2_capability'}),config,never);assert.deepEqual(await r.json(),{result:{enabled:false}});
  assert.equal((await handle(req(begin),config,never)).status,503);
  assert.equal((await handle(req(complete),config,never)).status,503);
 }
});
test('ready service receives only expected proof and setup fields, no old code or identity override',async()=>{
 let calls=0;
 const service={ready:async()=>true,begin:async(f,c)=>{calls++;assert.deepEqual(f,{identifier:'GR-MENDOMO2',code:'000042'});assert.equal(c.installation,id);return {ok:true,identifier:f.identifier,ticket,expiresIn:300}},complete:async(r)=>{calls++;assert.deepEqual(r,{ticket,fields:complete.fields});return {ok:true,identifier:r.fields.identifier}}};
 const config={...env,identityV2Service:service};
 const cap=await handle(req({action:'identity_v2_capability'}),config,never);assert.deepEqual(await cap.json(),{result:{enabled:true}});
 const a=await handle(req(begin),config,never);assert.equal(a.status,200);assert.equal(a.headers.get('cache-control'),'no-store');assert.equal((await a.json()).result.ticket,ticket);
 const c=await handle(req(complete),config,never);assert.equal(c.status,200);assert.equal((await c.json()).result.identifier,'GR-MENDOMO3');
 for(const input of [{...begin,user_id:id},{...complete,fields:{...complete.fields,code:'000042'}},{...complete,ticket:'x'}])assert.equal((await handle(req(input),config,never)).status,400);
 assert.equal(calls,2);
});
