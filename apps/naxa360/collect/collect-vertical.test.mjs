import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createCollectQueue,createSessionKey} from './collect-queue.mjs';
import {ingestCollectReference} from './collect-reference.mjs';
// Reuse B2.1 fixture and B2.2 queue; no new server or database.
const db=new Map(),store={async get(k){return structuredClone(db.get(k))},async list(p){return [...db.values()].filter(x=>x.key.startsWith(p)).map(x=>structuredClone(x))},async cas(k,e,n){if((db.get(k)?.rev??null)!==e)return false;db.set(k,structuredClone(n));return true}};
const principal={tenantId:'B',actorId:'bob',deviceId:'phone'},scope={...principal,sessionId:'integration'},key=await createSessionKey(webcrypto);
let clock=1000;
const queue=()=>createCollectQueue({store,scope,key,crypto:webcrypto,clock:()=>clock,leaseMs:100,retryMs:50});
const q=queue(),asOf='2026-12-06T00:00:00.000Z';
const event={...principal,appId:'naxa360',schemaVersion:1,eventId:'vertical-e2',deviceSequence:2,formId:'report',formVersion:1,productId:'P',occurredAt:'2026-12-05T00:00:00.000Z',payload:{kind:'visit',note:'vertical synthetic'}};
const send=e=>ingestCollectReference({role:'n360_collect_b',principal,event:e,asOf});
const sql=q=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
let n=0;async function check(name,f){await f();n++;console.log('PASS',name)}
await check('offline capture persists encrypted',async()=>{assert.equal((await q.enqueue(event)).status,'QUEUED');assert.equal((await queue().list())[0].state,'queued')});
await check('server commit before lost response',async()=>{const r=await q.syncOne(async e=>{const x=await send(e);assert.equal(x.status,'ACKNOWLEDGED');throw Error('lost-response')});assert.equal(r.status,'queued');assert.equal(sql("select count(*) from naxa360_ref.collect_submission where tenant_id='B' and event_id='vertical-e2'"),'1')});
await check('reopen replay gets original acknowledgement',async()=>{clock+=50;const r=await queue().syncOne(async e=>{const x=await send(e);assert.equal(x.replayed,true);return x});assert.equal(r.status,'acknowledged');assert.equal(sql("select count(*) from naxa360_ref.collect_submission where tenant_id='B' and event_id='vertical-e2'"),'1')});
await check('form version conflict preserved locally',async()=>{await q.enqueue({...event,eventId:'vertical-e3',deviceSequence:3,formVersion:2});assert.equal((await q.syncOne(send)).status,'conflict');assert.equal((await q.list()).find(x=>x.event.eventId==='vertical-e3').reason,'FORM_VERSION_UNAVAILABLE')});
await check('revoked device rejects queued submission',async()=>{await q.enqueue({...event,eventId:'vertical-e4',deviceSequence:4});sql("update naxa360_ref.collect_device set active=false where tenant_id='B'");assert.equal((await q.syncOne(send)).status,'rejected');assert.equal(sql("select count(*) from naxa360_ref.collect_submission where tenant_id='B' and event_id='vertical-e4'"),'0')});
await check('no confirmed financial event generated',()=>assert.equal(sql("select count(*) from naxa360_ref.collect_submission where event_type<>'activity.declared'"),'0'));
console.log('NAXA360_COLLECT_VERTICAL_PASS '+n);
