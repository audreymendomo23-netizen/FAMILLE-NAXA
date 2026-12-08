import test from 'node:test';
import assert from 'node:assert/strict';
import {createGrilladV2HttpGateway} from './grillad-v2-http-gateway.mjs';
const trusted=Object.freeze({}),internal=Object.freeze({}),origin='https://grillad.pages.dev',ticket='a'.repeat(64);
const req=(body,opts={})=>new Request('https://fixture.invalid/activate',{method:'POST',headers:{origin,'content-type':'application/json',...opts.headers},body:JSON.stringify(body),...opts,headers:{origin,'content-type':'application/json',...opts.headers}});
function fixture(){
 const calls=[];let quota=true;
 const handle=createGrilladV2HttpGateway({origins:[origin],resolveTrustedContext:c=>c===trusted?internal:null,allowCompletion:async c=>c===internal&&quota,lifecycle:{
  begin:async x=>{calls.push(x);return {ok:true,identifier:x.identifier,ticket,expiresIn:300,internal:'redact'};},
  complete:async x=>{calls.push(x);return {ok:true,identifier:x.fields.identifier,secret:'redact'};}
 }});
 return {handle,calls,block:()=>quota=false};
}
test('only server-context scoped begin and complete; response allowlists',async()=>{
 const {handle,calls}=fixture(),b={action:'begin',identifier:'gr-mendomo',code:'012345'};
 const r=await handle(req(b),trusted);
 assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
 assert.deepEqual(await r.json(),{ok:true,identifier:'GR-MENDOMO',ticket,expiresIn:300});
 assert.deepEqual(calls[0],{identifier:'GR-MENDOMO',code:'012345',rateContext:internal});
 const fields={identifier:'GR-NEW',password:'motdepasse',confirmation:'motdepasse'};
 assert.deepEqual(await (await handle(req({action:'complete',ticket,fields}),trusted)).json(),{ok:true,identifier:'GR-NEW'});
 assert.deepEqual(calls[1],{ticket,fields});
});
test('no issuance endpoint, client context, extra fields, old password, cross-app alias or external origin',async()=>{
 const {handle,calls}=fixture(),b={action:'begin',identifier:'GR-MENDOMO',code:'012345'};
 for(const x of [{...b,rateContext:'forged'},{...b,identifier:'NS-MENDOMO'},{action:'issue',requestId:'x'},{action:'complete',ticket,fields:{identifier:'GR-NEW',password:'motdepasse',confirmation:'motdepasse',old_password:'012345'}}])assert.equal((await handle(req(x),trusted)).status,400);
 assert.equal((await handle(req(b,{headers:{origin:'https://evil.invalid'}}),trusted)).status,403);
 assert.equal((await handle(req(b,{headers:{'x-forwarded-for':'198.51.100.1'}}),{})).status,400);
 assert.equal(calls.length,0);
});
test('completion budget, body cap and malformed data fail closed',async()=>{
 const {handle,calls,block}=fixture();block();
 assert.equal((await handle(req({action:'complete',ticket,fields:{identifier:'GR-NEW',password:'motdepasse',confirmation:'motdepasse'}}),trusted)).status,400);
 assert.equal((await handle(req({action:'begin',identifier:'GR-MENDOMO',code:'0'.repeat(5000)}),trusted)).status,400);
 assert.equal((await handle(new Request('https://fixture.invalid',{method:'POST',headers:{'content-type':'application/json'},body:'{' }),trusted)).status,400);
 assert.equal(calls.length,0);
});
