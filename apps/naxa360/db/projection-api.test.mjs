import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createReferenceRepository} from '../api/postgres-reference.mjs';
import {createCalculationHandler} from '../api/service.mjs';
const sql=(q,role='postgres')=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',env:{...process.env,PGUSER:role},stdio:['ignore','pipe','pipe']}).trim();
const handle=createCalculationHandler({authenticate:async x=>x==='a'?{subject:'alice'}:x==='b'?{subject:'bob'}:null,repository:createReferenceRepository({roles:{alice:'n360_demo_a',bob:'n360_demo_b'},projectedFacts:true}),clock:()=>new Date('2026-12-06T00:00:00.000Z')});
const body={type:'target',scope:{productId:'P'},subjectId:'alice',asOf:'2026-12-03T00:00:00.000Z'};
async function req({data=body,mode='preview',tenant='A',token='a'}={}){const r=await handle(new Request('https://example.test/v1/tenants/'+tenant+'/calculations/'+mode,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(data)}));return {code:r.status,...await r.json()};}
let n=0;async function check(name,f){await f();n++;console.log('PASS',name);}
await check('HTTP target derives net confirmed sales',async()=>assert.equal((await req()).calculation.achievementBps,'5000'));
await check('HTTP commission derives net amount',async()=>assert.equal((await req({data:{...body,type:'commission'}})).calculation.amountMinor,'100'));
await check('missing binding never falls back to legacy reference_fact',async()=>assert.equal((await req({data:{...body,scope:{organizationId:'org'},asOf:'2026-12-06T00:00:00.000Z'}})).status,'DATA_UNAVAILABLE'));
await check('client cannot select metric or period',async()=>assert.equal((await req({data:{...body,metric:'net_minor'}})).code,400));
await check('other subject denied',async()=>assert.equal((await req({data:{...body,subjectId:'bob'}})).code,403));
await check('other tenant denied',async()=>assert.equal((await req({tenant:'B'})).code,403));
let saved;
await check('projected calculation persisted',async()=>{saved=await req({mode:'record',data:{...body,requestId:'proj-1'}});assert.equal(saved.code,201);assert.equal(sql("select result->'calculation'->'result'->>'achievementBps' from naxa360_ref.calculation_snapshot"),'5000');});
await check('coverage and event references bound to snapshot',()=>{const x=JSON.parse(sql('select input_facts from naxa360_ref.calculation_snapshot'));assert.equal(x.length,4);assert.match(x[0],/^coverage:[a-f0-9]{64}$/);assert.ok(x.slice(1).every(v=>/^event:[a-f0-9]{64}$/.test(v)));});
await check('commission recorded with policy version',async()=>{const x=await req({mode:'record',data:{...body,type:'commission',requestId:'proj-2'}});assert.equal(x.code,201);assert.equal(sql("select result->'calculation'->'result'->>'amountMinor' from naxa360_ref.calculation_snapshot where policy_id='project-commission'"),'100');});
await check('binding not writable by calculator',()=>assert.throws(()=>sql('update naxa360_ref.projection_binding set metric=\'net_minor\'','n360_demo_a'),/permission denied/));
await check('historical replay after coverage removed',async()=>{sql("delete from naxa360_ref.projection_coverage where coverage_id='after'");assert.equal((await req()).status,'DATA_UNAVAILABLE');assert.equal((await req({mode:'record',data:{...body,requestId:'proj-1'}})).snapshotId,saved.snapshotId);});
await check('historical snapshots retained',()=>assert.equal(sql('select count(*) from naxa360_ref.calculation_snapshot'),'2'));
console.log('NAXA360_PROJECTED_API_PASS '+n);
