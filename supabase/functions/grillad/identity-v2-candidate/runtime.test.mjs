import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {createGrilladIdentityRuntime,makeActivationAttemptGuard,passwordNotCompromised} from './runtime.mjs';
const url='https://fixture.supabase.co',key='public-fixture',service='server-fixture',id='12345678-1234-1234-1234-123456789abc';
const cfg={url,key,service,hmacHex:'a'.repeat(64),enabled:true,crypto:webcrypto,allowAttempt:async()=>true,passwordAllowed:async()=>true};
test('runtime stays unavailable without enablement, independent key or guards',async()=>{
 for(const bad of [{enabled:false},{hmacHex:''},{allowAttempt:undefined},{passwordAllowed:undefined}])assert.equal(createGrilladIdentityRuntime({...cfg,...bad}),null);
 const v=createGrilladIdentityRuntime({...cfg,fetcher:async()=>new Response('{}',{status:404})});assert.equal(await v.ready(),false);
});
test('runtime probes only service-protected readiness and never exposes server key',async()=>{
 const v=createGrilladIdentityRuntime({...cfg,fetcher:async(u,i)=>{assert.equal(u,url+'/rest/v1/rpc/grillad_activation_v2_ready');assert.equal(i.headers.Authorization,'Bearer '+service);return Response.json(true)}});
 assert.equal(await v.ready(),true);
});
test('password screening sends only five hash characters, refuses compromised and malformed data',async()=>{
 const password='fixture password only';
 const h=Buffer.from(await webcrypto.subtle.digest('SHA-1',new TextEncoder().encode(password))).toString('hex').toUpperCase();
 const run=body=>passwordNotCompromised(password,{crypto:webcrypto,fetcher:async(u,i)=>{assert.equal(u,'https://api.pwnedpasswords.com/range/'+h.slice(0,5));assert.equal(i.headers['Add-Padding'],'true');assert.equal(i.body,undefined);return new Response(body)}});
 assert.equal(await run(h.slice(5)+':12'),false);
 assert.equal(await run(h.slice(5)+':0'),true);
 assert.equal(await run('bad'),false);
 assert.equal(await passwordNotCompromised(password,{crypto:webcrypto,fetcher:async()=>{throw Error('offline')}}),false);
});
test('attempt guard requires trusted network and checks three independent durable keys',async()=>{
 const seen=[];
 const guard=makeActivationAttemptGuard({url,service,crypto:webcrypto,fetcher:async(u,i)=>{assert.equal(u,url+'/rest/v1/rpc/grillad_auth_begin');assert.equal(i.headers.Authorization,'Bearer '+service);const b=JSON.parse(i.body);assert.equal(b.p_recovery,false);assert.match(b.p_hash,/^[a-f0-9]{64}$/);seen.push(b.p_hash);return Response.json(true)}});
 assert.equal(await guard({installation:id},'GR-MENDOMO2'),false);
 assert.equal(await guard({installation:id,trustedNetworkKey:'192.0.2.1'},'GR-MENDOMO2'),true);
 assert.equal(new Set(seen).size,3);
});
