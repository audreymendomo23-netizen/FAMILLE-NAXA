import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {signedFixture} from '../api/signed-session-fixture.mjs';
import {createCollectHandler} from './collect-http.mjs';
const sql=q=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const clock=()=>new Date('2026-12-06T00:00:00.000Z'),{token,authenticate}=signedFixture({subject:'bob',sessionId:'s-b',clock});
sql("update naxa360_ref.collect_device set active=true where tenant_id='B' and actor_id='bob'");
const handler=createCollectHandler({authenticate,roleFor:async p=>p.tenantId==='B'&&p.actorId==='bob'?'n360_collect_b':null,clock});
const e={tenantId:'B',actorId:'bob',deviceId:'phone',appId:'naxa360',schemaVersion:1,eventId:'signed-e1',deviceSequence:200,formId:'report',formVersion:1,productId:'P',occurredAt:'2026-12-05T00:00:00.000Z',payload:{kind:'visit',note:'signed fixture'}};
const run=async({jwt=token(),tenant='B',event=e}={})=>{const r=await handler(new Request('https://reference.test/v1/tenants/'+tenant+'/collect/events',{method:'POST',headers:{authorization:'Bearer '+jwt,'content-type':'application/json'},body:JSON.stringify(event)}));return {code:r.status,...await r.json()}};
let n=0;async function check(label,f){await f();n++;console.log('PASS',label)}
await check('signed session creates declaration via existing HTTP',async()=>assert.equal((await run()).code,201));
await check('signed replay idempotent',async()=>assert.equal((await run()).replayed,true));
await check('forged token rejected',async()=>assert.equal((await run({jwt:token({},true)})).code,401));
await check('foreign tenant denied',async()=>assert.equal((await run({tenant:'A'})).code,403));
await check('device claim cannot replace directory binding',async()=>assert.equal((await run({jwt:token({deviceId:'wrong'}),event:{...e,deviceId:'wrong'}})).code,403));
await check('revoked session stops replay',async()=>{sql("update naxa360_ref.identity_session set active=false where session_id='s-b'");assert.equal((await run()).code,401)});
await check('one immutable declaration',()=>assert.equal(sql("select count(*) from naxa360_ref.collect_submission where event_id='signed-e1' and event_type='activity.declared'"),'1'));
console.log('NAXA360_SIGNED_COLLECT_PASS '+n);
