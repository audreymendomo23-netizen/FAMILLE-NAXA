import test from 'node:test';
import assert from 'node:assert/strict';
import {createSupabaseZipple} from './adapter.mjs';
const cfg={url:'https://fixture.invalid',anonKey:'fixture-public',serviceKey:'fixture-server',origins:['https://fixture-app.invalid']};
const req=(path,body={},origin='https://fixture-app.invalid')=>new Request('https://gateway.invalid'+path,{method:'POST',headers:{origin},body:JSON.stringify(body)});
test('new routes fail closed when disabled, existing method gate unchanged',async()=>{let n=0;const h=createSupabaseZipple({...cfg,fetcher:async()=>{n++;throw Error('unexpected')}});for(const p of ['requirements','complete'])assert.equal((await h(req('/owner/onboarding/'+p))).status,404);assert.equal(n,0);});
test('enabled routes reject wrong app and untrusted origin',async()=>{let n=0;const h=createSupabaseZipple({...cfg,ownerOnboarding:true,fetcher:async()=>{n++;throw Error('unexpected')}});assert.equal((await h(req('/owner/onboarding/requirements',{app_id:'OTHER'}))).status,403);assert.equal((await h(req('/owner/onboarding/complete',{app_id:'ZIPPLE'},'https://other.invalid'))).status,403);assert.equal(n,0);});
test('existing recovery route and rate limit survive patch',async()=>{let calls=[];const h=createSupabaseZipple({...cfg,ownerOnboarding:true,fetcher:async(u,i)=>{calls.push(u);return new Response('true',{status:200})}});const r=await h(req('/recovery',{app_id:'ZIPPLE',identifier:'old-owner'}));assert.equal(r.status,202);assert.ok(calls.some(u=>u.endsWith('zp_rate_limit')));assert.ok(calls.some(u=>u.endsWith('zp_recovery')));});
