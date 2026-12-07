import test from 'node:test';
import assert from 'node:assert/strict';
import {createPasswordPreviewRouter} from './handler.mjs';
const preview='https://123abc.naxa-control.pages.dev',stable='https://naxa-control.pages.dev';
let requests=0;
const config={url:'http://127.0.0.1:54321',anon:'fixture-anon',service:'fixture-service',fetcher:async()=>{requests++;throw Error('unexpected upstream request')}};
const call=(router,origin,method='OPTIONS')=>router(new Request('http://127.0.0.1/test',{method,headers:origin?{origin}:{},...(method==='POST'?{body:'{}'}:{})}));
test('default and invalid configuration keep existing stable route only',async()=>{
 for(const opts of [{},{enabled:false,origin:preview},{enabled:true,origin:stable},{enabled:true,origin:'https://work-naxa-control-staff-preview.naxa-control.pages.dev'}]){
  const router=createPasswordPreviewRouter(config,opts);
  assert.equal((await call(router,stable)).status,204);
  assert.equal((await call(router,preview)).status,403);
 }
});
test('exact preview is routed only when enabled; no authorization by Origin',async()=>{
 const router=createPasswordPreviewRouter(config,{enabled:true,origin:preview});
 const p=await call(router,preview);assert.equal(p.status,204);assert.equal(p.headers.get('access-control-allow-origin'),preview);
 assert.equal((await call(router,stable)).status,204);
 assert.equal((await call(router,'https://654321.naxa-control.pages.dev')).status,403);
 assert.equal((await call(router,preview,'POST')).status,403);
 assert.equal((await call(router,stable,'POST')).status,403);
 assert.equal(requests,0);
});
