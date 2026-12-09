import test from 'node:test';import assert from 'node:assert/strict';import {createCommandHttp} from '../../src/operations/duo-command-http.mjs';
const command={appId:'naxa-hotel',commandId:'c',action:'room.transition',aggregateId:'r',expectedVersion:1,organizationId:'o',siteId:'s'},session={appId:'naxa-hotel',userId:'u',deviceId:'d'};
const create=(execute=async()=>({status:'committed',version:2}))=>createCommandHttp({appId:'naxa-hotel',authenticate:async token=>token==='synthetic'?session:null,execute,repository:{},handlers:{},clock:()=>100});
const req=(body=command,token='synthetic',method='POST')=>new Request('http://localhost/command',{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(method==='POST'?{body:JSON.stringify(body)}:{})});
test('bound ack',async()=>{const r=await create()(req());assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:'committed',command,actorId:'u',deviceId:'d',version:2})});
test('invalid token denied',async()=>assert.equal((await create()(req(command,'bad'))).status,401));
test('cross app denied',async()=>assert.equal((await create()(req({...command,appId:'campus237'}))).status,403));
test('oversized body rejected',async()=>assert.equal((await create()(req({...command,padding:'a'.repeat(5000)}))).status,413));
test('server error retry',async()=>assert.equal((await create(async()=>{throw Error('synthetic')})(req())).status,503));
test('method denied',async()=>assert.equal((await create()(req(command,'synthetic','GET'))).status,405));
test('conflict remains conflict',async()=>assert.equal((await create(async()=>({status:'conflict'}))(req())).status,409));
test('untrusted extra payload denied',async()=>assert.equal((await create()(req({...command,payload:{role:'manager'}}))).status,400));

test('wrong committed version is not acknowledged',async()=>assert.equal((await create(async()=>({status:'committed',version:3}))(req())).status,503));
