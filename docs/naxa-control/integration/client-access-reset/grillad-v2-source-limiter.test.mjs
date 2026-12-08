import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile,execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID,randomBytes,createHmac,webcrypto} from 'node:crypto';
import {createGrilladV2SourceLimiter} from './grillad-v2-source-limiter.mjs';
const run=promisify(execFile);
const args=['-X','-qAt','-v','ON_ERROR_STOP=1'];
function local(){assert.equal(process.env.PGHOST,'localhost');assert.equal(process.env.PGDATABASE,'alias_contract');}
function take({app,digest}){local();assert.equal(app,'grillad');assert.match(digest,/^[a-f0-9]{64}$/);return run('psql',[...args,'-c',"select naxa_control_private.activation_v2_take_source('grillad','"+digest+"');"]).then(x=>x.stdout.trim()==='t');}
function sql(s){local();return execFileSync('psql',[...args,'-c',s],{encoding:'utf8'}).trim();}
test('persistent source quota is atomic under concurrent requests and independent of login',async()=>{
 const key=randomBytes(32),source=randomUUID(),context=Object.freeze({});
 const allowed=createGrilladV2SourceLimiter({transport:{takeSource:take},key,crypto:webcrypto,resolveTrustedSource:c=>c===context?source:null});
 assert.equal(await allowed({},'GR-A'),false);
 const results=await Promise.all(Array.from({length:32},(_,i)=>allowed(context,'GR-FIXTURE'+i)));
 assert.equal(results.filter(Boolean).length,20);
 assert.equal(await allowed(context,'GR-OTHER'),false);
 const digest=createHmac('sha256',key).update(JSON.stringify(['activation-source-v2','grillad',source])).digest('hex');
 assert.equal(sql("select attempts from naxa_control_private.activation_v2_source_budget where source_digest='"+digest+"';"),'20');
 assert.equal(sql("select naxa_control_private.activation_v2_take_source('bootik','"+digest+"');"),'f');
 sql("update naxa_control_private.activation_v2_source_budget set window_until=clock_timestamp()-interval '1 second' where source_digest='"+digest+"';");
 assert.equal(await allowed(context,'GR-OTHER'),true);
 assert.equal(sql("select attempts from naxa_control_private.activation_v2_source_budget where source_digest='"+digest+"';"),'1');
 sql("update naxa_control_private.activation_v2_source_budget set window_until=clock_timestamp()-interval '2 days' where source_digest='"+digest+"';");
 assert.equal(sql("select naxa_control_private.activation_v2_prune_source();"),'1');
 assert.equal(sql("select has_function_privilege('service_role','naxa_control_private.activation_v2_take_source(text,text)','execute') or has_table_privilege('anon','naxa_control_private.activation_v2_source_budget','select');"),'f');
});
test('untrusted source or unavailable storage fails closed',async()=>{
 const allow=createGrilladV2SourceLimiter({transport:{takeSource:async()=>{throw Error('unavailable');}},key:randomBytes(32),crypto:webcrypto,resolveTrustedSource:()=> 'test-source'});
 assert.equal(await allow({}),false);
});
