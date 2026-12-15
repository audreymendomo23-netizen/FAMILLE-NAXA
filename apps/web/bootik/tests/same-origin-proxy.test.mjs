import test from 'node:test';
import assert from 'node:assert/strict';
import {makeHandler} from '../public/_worker.js';
const base='https://bootik-fixture.invalid';
const upstream='https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/bootik-gateway';
const env={ASSETS:{fetch:()=>new Response('static')}};
const request=(route,body={app_id:'BOOTIK'},headers={})=>new Request(base+'/bootik-api/'+route,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
test('exact origin, no cookies or privileged headers forwarded',async()=>{
 let calls=0;
 const handler=makeHandler(async(url,opts)=>{calls++;assert.equal(url,upstream+'/login');assert.equal(opts.headers.Authorization,'Bearer '+'a'.repeat(64));assert.equal(Object.hasOwn(opts.headers,'Origin'),false);assert.equal(Object.hasOwn(opts.headers,'Cookie'),false);assert.equal(Object.hasOwn(opts.headers,'apikey'),false);assert.equal(opts.redirect,'manual');return Response.json({ok:true},{headers:{'Set-Cookie':'private=1'}})});
 const res=await handler(request('login',{app_id:'BOOTIK',identifier:'fixture',password:'synthetic'},{Authorization:'Bearer '+'a'.repeat(64),Cookie:'fixture=1',apikey:'not-forwarded'}),env);
 assert.equal(res.status,200);assert.equal(res.headers.get('set-cookie'),null);assert.equal(res.headers.get('cache-control'),'no-store');assert.equal(calls,1);
});
test('origin, unknown path, family route, invalid app and oversized body fail closed',async()=>{
 const handler=makeHandler(async()=>assert.fail('unexpected network'));
 for(const [req,status] of [[request('login',undefined,{Origin:'https://foreign.invalid'}),403],[request('family-provision'),404],[request('unknown'),404],[request('login',{app_id:'OTHER'}),400],[request('login',{app_id:'BOOTIK',data:'a'.repeat(20000)}),413],[request('login',undefined,{Authorization:'Bearer bad'}),401]])assert.equal((await handler(req,env)).status,status);
});
test('readiness requires exact RPC release marker and static fallback',async()=>{
 const handler=makeHandler(async(url)=>{assert.equal(url,upstream+'/healthz');return Response.json({status:'ready',transport:'fixed-rpc-v1'})});
 const r=await handler(new Request(base+'/bootik-api/healthz'),env);assert.equal(r.status,200);assert.equal(r.headers.get('x-bootik-proxy'),'fixed-rpc-v1');
 assert.equal(await (await handler(new Request(base+'/'),env)).text(),'static');
 const closed=makeHandler(async()=>Response.json({status:'configured'}));assert.equal((await closed(new Request(base+'/bootik-api/healthz'),env)).status,503);
});

test('Workers accepts the exact active gateway transport and rejects unknown versions',async()=>{
 for(const [transport,status] of [['fixed-rpc-v2-candidate',200],['fixed-rpc-v2-other',503]]){
  const handler=makeHandler(async()=>Response.json({status:'ready',transport}));
  const res=await handler(new Request('https://bootik.naxa-home.workers.dev/bootik-api/healthz'),env);
  assert.equal(res.status,status);
  if(status===200)assert.equal((await res.json()).transport,transport);
 }
});

test('both proxy paths refuse redirects without replay or a Location response',async()=>{
 const calls=[];
 const handler=makeHandler(async(url,opts)=>{calls.push([url,opts]);return Response.redirect('https://redirect.invalid/secret',307)});
 const health=await handler(new Request(base+'/bootik-api/healthz'),env);
 const login=await handler(request('login'),env);
 assert.equal(health.status,503);
 assert.equal(login.status,502);
 assert.equal(health.headers.get('location'),null);
 assert.equal(login.headers.get('location'),null);
 assert.deepEqual(calls.map(([url])=>url),[upstream+'/healthz',upstream+'/login']);
 for(const [,opts] of calls){assert.equal(opts.redirect,'manual');assert.equal(opts.headers['Cache-Control'],'no-cache, no-store');assert.equal(Object.hasOwn(opts,'cache'),false)}
});
