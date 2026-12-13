import test from 'node:test';import assert from 'node:assert/strict';
import {replayA1Allowed,replayPlatformAllowed} from './a1-policy.mjs';
const ctx={enabled:true,userId:'owner',ownerId:'owner',org:'org',siteA:'a',siteB:'b'};
const get={action:'organization_preference_get',org:'org',site:'a'};
const set={...get,action:'organization_preference_set',mode:'team',revision:1};
const ok=(body,extra={})=>replayA1Allowed({...ctx,...extra,body});
test('default closed; native protocol requires explicit A1 flag',()=>{assert.equal(replayPlatformAllowed('web',false),true);assert.equal(replayPlatformAllowed('android',false),false);assert.equal(replayPlatformAllowed('android',true),true);assert.equal(replayPlatformAllowed('other',true),false);assert.equal(ok(get,{enabled:false}),false)});
test('owner and exact fixture scopes only',()=>{assert.equal(ok(get),true);assert.equal(ok({...get,site:'b'}),true);assert.equal(ok(get,{userId:'seller'}),false);assert.equal(ok({...get,site:'c'}),false);assert.equal(ok({...get,org:'other'}),false);assert.equal(ok(get,{ownerId:''}),false)});
test('only strict A1 payloads; no other mutation',()=>{assert.equal(ok(set),true);for(const b of [{...set,revision:-1},{...set,revision:2147483648},{...set,revision:1.5},{...set,mode:'other'},{...set,extra:1},{...get,action:'mutate'},{...get,extra:1}])assert.equal(ok(b),false)});
