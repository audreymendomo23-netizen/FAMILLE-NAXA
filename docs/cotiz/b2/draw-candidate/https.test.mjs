import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:https';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {startMobile} from './server.mjs';
test('DRAW HTTPS certificate, host, origin and request boundary (local synthetic CA)',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'draw-https-'));
 let listener;
 try{
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=draw.example.invalid','-addext','subjectAltName=DNS:draw.example.invalid','-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem')],{stdio:'ignore'});
  const key=await readFile(join(dir,'key.pem')),cert=await readFile(join(dir,'cert.pem')),origin='https://draw.example.invalid';
  let calls=0;
  const adapter={list:async token=>{assert.equal(token,'fixture-token');calls++;return {cycles:[]}}};
  await assert.rejects(startMobile(adapter,{tls:{origin:'http://draw.example.invalid',key,cert,port:0}}));
  await assert.rejects(startMobile(adapter,{tls:{origin,key,cert,port:0},fixtureBeacon:{}}));
  listener=await startMobile(adapter,{tls:{origin,key,cert,port:0}});
  const call=({host='draw.example.invalid',source=origin,ca=cert,method='POST',path='/api/list'}={})=>new Promise((resolve,reject)=>{
   const req=request({hostname:'127.0.0.1',servername:'draw.example.invalid',port:listener.port,ca,rejectUnauthorized:true,method,path,headers:{Host:host,Origin:source,'Content-Type':'application/json',Authorization:'Bearer fixture-token'}},res=>{let body='';res.on('data',c=>body+=c);res.on('end',()=>resolve({code:res.statusCode,headers:res.headers,body}))});req.on('error',reject);req.end(method==='POST'?'{}':undefined);
  });
  const ok=await call();assert.equal(ok.code,200);assert.equal(ok.headers['strict-transport-security'],'max-age=31536000');assert.equal(ok.headers['cache-control'],'no-store');
  assert.equal((await call({host:'wrong.example.invalid'})).code,403);assert.equal((await call({source:'https://wrong.example.invalid'})).code,403);
  await assert.rejects(call({ca:null})); // platform trust must reject a synthetic certificate
  const page=await call({method:'GET',path:'/'});assert.equal(page.code,200);assert.match(page.headers['content-security-policy'],/frame-ancestors 'none'/);
  assert.equal(calls,1);console.log('COTIZ_DRAW_HTTPS_HOST_ORIGIN_CERTIFICATE_FIXTURE_PASS');
 }finally{if(listener)await listener.close();await rm(dir,{recursive:true,force:true})}
});
