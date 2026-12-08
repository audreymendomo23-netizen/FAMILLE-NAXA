import test from 'node:test';
import assert from 'node:assert/strict';
import {handleBrowserSession} from '../session-bridge.mjs';
const ticket='a'.repeat(64);
const invoke=(action,body,fetcher,origin='https://fixture.invalid')=>handleBrowserSession(new Request('https://fixture.invalid/session/'+action,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,app_code:'loyable',...body})}),{endpoint:'https://auth.invalid/functions/v1/loyable-auth',publicKey:'fixture-public',fetcher});
test('activation code and ticket forwarded, provider secrets never reflected',async()=>{
 const r=await invoke('activation_begin',{identifier:'LY-FIXTURE',code:'012345'},async(u,o)=>{const b=JSON.parse(o.body);assert.equal(b.code,'012345');assert.equal(b.identifier,'LY-FIXTURE');return Response.json({ok:true,identifier:b.identifier,ticket,expiresIn:300,access_token:'must-not-leak'})});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,identifier:'LY-FIXTURE',ticket,expiresIn:300});assert.equal(r.headers.get('cache-control'),'no-store');assert.match(r.headers.get('set-cookie'),/HttpOnly/);
});
test('three fields only, no auth tokens returned',async()=>{
 const fields={identifier:'LY-PERSONAL',password:'abcdefgh',confirmation:'abcdefgh'};
 const r=await invoke('activation_complete',{ticket,fields},async(u,o)=>{assert.deepEqual(JSON.parse(o.body).fields,fields);return Response.json({ok:true,identifier:fields.identifier,refresh_token:'must-not-leak'})});
 assert.deepEqual(await r.json(),{ok:true,identifier:fields.identifier});
 const denied=await invoke('activation_complete',{ticket,fields:{...fields,old_password:'forbidden'}},async()=>assert.fail('extra field forwarded'));
 assert.equal(denied.status,400);
});
test('cross-origin and invalid code rejected before upstream',async()=>{
 const fail=async()=>assert.fail('invalid request forwarded');
 assert.equal((await invoke('activation_begin',{identifier:'LY-FIXTURE',code:'012345'},fail,'https://other.invalid')).status,403);
 assert.equal((await invoke('activation_begin',{identifier:'LY-FIXTURE',code:'123'},fail)).status,400);
});
