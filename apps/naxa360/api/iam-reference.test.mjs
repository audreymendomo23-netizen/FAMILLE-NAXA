import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createCalculationHandler} from './service.mjs';
import {createReferenceRepository} from './postgres-reference.mjs';
const sql=(q,role)=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',env:{...process.env,...(role?{PGUSER:role}:{})},stdio:['ignore','pipe','pipe']}).trim();
const a='n360_demo_a',peer='n360_demo_peer',reader='n360_demo_reader';
sql("insert into naxa360_ref.membership values ('A','n360_demo_a','read')");
sql("create role n360_demo_peer login password 'disposable-ci-only'; grant n360_reader,n360_calculator to n360_demo_peer; insert into naxa360_ref.membership values ('A','n360_demo_peer','read'),('A','n360_demo_peer','calculate'); insert into naxa360_ref.subject_grant values ('A','n360_demo_peer','peer','{\"organizationId\":\"org\"}','target','preview'),('A','n360_demo_peer','peer','{\"organizationId\":\"org\"}','target','record')");
let n=0;async function check(name,f){await f();n++;console.log('PASS',name)}
const denied=q=>assert.throws(()=>sql(q,peer),/row-level security|permission denied/i);
await check('direct login not superuser',()=>assert.equal(sql("select current_user||':'||rolsuper from pg_roles where rolname=current_user",a),a+':false'));
await check('direct role escalation denied',()=>assert.throws(()=>sql('set role postgres',a),/permission denied/i));
await check('own snapshots visible',()=>assert.equal(sql('select count(*) from naxa360_ref.calculation_snapshot',a),'2'));
await check('same tenant unrelated subject hidden',()=>assert.equal(sql('select count(*) from naxa360_ref.calculation_snapshot',peer),'0'));
await check('same tenant unrelated ledger hidden',()=>assert.equal(sql('select count(*) from naxa360_ref.request_ledger',peer),'0'));
await check('authorized preview reader sees subject history',()=>assert.equal(sql('select count(*) from naxa360_ref.calculation_snapshot',reader),'2'));
await check('foreign subject direct write denied',()=>denied("insert into naxa360_ref.calculation_snapshot(tenant_id,snapshot_id,policy_id,version,as_of,engine_version,input_facts,result,subject_id,scope,policy_type) values('A','forged','target',1,'2026-12-06','1','[]','{\"subjectId\":\"alice\",\"scope\":{\"organizationId\":\"org\"},\"calculation\":{\"tenantId\":\"A\",\"policy\":{\"type\":\"target\"}}}','alice','{\"organizationId\":\"org\"}','target')"));
await check('foreign snapshot ledger link denied',()=>{const id=sql("select snapshot_id from naxa360_ref.calculation_snapshot where tenant_id='A' limit 1");assert.match(id,/^[a-f0-9-]+$/);denied("insert into naxa360_ref.request_ledger(tenant_id,request_id,fingerprint,snapshot_id) values('A','forged','fake','"+id+"')")});
const at='2026-12-06T00:00:00.000Z';
const handle=createCalculationHandler({authenticate:async t=>t==='fixture-a'?{subject:'alice'}:null,repository:createReferenceRepository({roles:{alice:a}}),clock:()=>new Date(at)});
async function replay(){return handle(new Request('https://example.test/v1/tenants/A/calculations/record',{method:'POST',headers:{authorization:'Bearer fixture-a','content-type':'application/json'},body:JSON.stringify({type:'target',subjectId:'alice',scope:{organizationId:'org'},asOf:at,requestId:'r1'})}))}
await check('historical replay still authorized',async()=>assert.equal((await replay()).status,200));
await check('calculate permission revocation blocks replay',async()=>{sql("delete from naxa360_ref.membership where tenant_id='A' and db_login='n360_demo_a' and capability='calculate'");assert.equal((await replay()).status,403);assert.equal(sql('select count(*) from naxa360_ref.request_ledger',a),'0')});
await check('subject grant revocation hides history',()=>{sql("delete from naxa360_ref.subject_grant where tenant_id='A' and db_login='n360_demo_a'");assert.equal(sql('select count(*) from naxa360_ref.calculation_snapshot',a),'0')});
await check('history preserved for authorized reader',()=>assert.equal(sql('select count(*) from naxa360_ref.calculation_snapshot',reader),'2'));
console.log('NAXA360_IAM_PASS '+n);
