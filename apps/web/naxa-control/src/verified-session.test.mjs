import test from 'node:test';
import assert from 'node:assert/strict';
import {SESSION_MS,saveVerifiedSession,readVerifiedSession,clearVerifiedSession,validateVerifiedSession} from './verified-session.mjs';
const now=1700000000000;
const jwt=(expiry=now+3600000)=>'e30.'+Buffer.from(JSON.stringify({exp:Math.floor(expiry/1000)})).toString('base64url')+'.signature';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),m}};
const rec=(changes={})=>({token:jwt(),mode:'staff',kind:'workspace',scope:'scope-a',deadline:now+SESSION_MS,...changes});
test('reload restores same token and absolute deadline, not another nine minutes',()=>{
 const s=storage();assert.equal(saveVerifiedSession(s,rec(),now),true);const r=readVerifiedSession(s,'staff',now+120000);assert.equal(r.expiresAt,now+SESSION_MS);
 assert.equal(saveVerifiedSession(s,{...r,deadline:r.expiresAt},now+120000),true);
 assert.equal(readVerifiedSession(s,'staff',now+SESSION_MS),null);
});
test('JWT expiration caps session and malformed tokens cannot persist',()=>{
 const s=storage();assert.equal(saveVerifiedSession(s,rec({token:jwt(now+60000)}),now),true);assert.equal(readVerifiedSession(s,'staff',now).expiresAt,now+60000);
 assert.equal(saveVerifiedSession(s,rec({token:'invalid'}),now),false);assert.equal(s.m.size,0);
});
test('route change, explicit logout and unfinished enrollment fail closed',()=>{
 const s=storage();saveVerifiedSession(s,rec(),now);assert.equal(readVerifiedSession(s,'clients',now),null);
 saveVerifiedSession(s,rec(),now);clearVerifiedSession(s);assert.equal(readVerifiedSession(s,'staff',now),null);
 for(const kind of ['mfa','password','login'])assert.equal(saveVerifiedSession(s,rec({kind}),now),false);
});
test('storage unavailable is nonfatal and no refresh token or password is stored',()=>{
 const s=storage();saveVerifiedSession(s,rec({refresh_token:'secret',password:'secret'}),now);
 assert.deepEqual(Object.keys(JSON.parse([...s.m.values()][0])).sort(),['expiresAt','kind','mode','scope','token']);
 const denied={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}};
 assert.equal(readVerifiedSession(denied,'staff',now),null);assert.equal(saveVerifiedSession(denied,rec(),now),false);
});
test('restoration validates live authorization and exact scope before rendering',async()=>{
 const r={...rec(),expiresAt:now+SESSION_MS},d={scope:'scope-a'};let calls=0;
 const options={api:{sessionAllowed:async()=>true,dashboard:async()=>{calls++;return d}},loyableOnly:false,scopeOf:x=>x.scope,now:()=>now};
 assert.equal(await validateVerifiedSession(r,options),d);assert.equal(calls,1);
 await assert.rejects(validateVerifiedSession(r,{...options,api:{sessionAllowed:async()=>false,dashboard:async()=>assert.fail()}}),/ACCESS_DENIED/);
 await assert.rejects(validateVerifiedSession(r,{...options,scopeOf:()=> 'other'}),/ACCESS_DENIED/);
 await assert.rejects(validateVerifiedSession(r,{...options,now:()=>r.expiresAt}),/SESSION_EXPIRED/);
 await assert.rejects(validateVerifiedSession(r,{...options,loyableOnly:true}),/ACCESS_DENIED/);
});
test('LOYABLE limited session never becomes full dashboard access',async()=>{
 const r={...rec({kind:'loyable-provision',scope:'loyable-only'}),expiresAt:now+SESSION_MS};
 const options={api:{loyablePasswordAllowed:async()=>true,dashboard:async()=>assert.fail()},loyableOnly:true,scopeOf:()=>assert.fail(),now:()=>now};
 assert.equal(await validateVerifiedSession(r,options),null);
 await assert.rejects(validateVerifiedSession(r,{...options,loyableOnly:false}),/ACCESS_DENIED/);
 await assert.rejects(validateVerifiedSession(r,{...options,api:{loyablePasswordAllowed:async()=>false}}),/ACCESS_DENIED/);
});
