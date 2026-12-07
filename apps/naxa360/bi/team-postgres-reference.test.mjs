import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readTeamPerformanceReference} from './team-postgres-reference.mjs';
const sql=(q,role='postgres')=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',env:{...process.env,PGUSER:role},stdio:['ignore','pipe','pipe']}).trim();
sql("create role n360_team_a login password 'disposable-ci-only'; grant n360_projection to n360_team_a; insert into naxa360_ref.membership values('A','n360_team_a','read'); insert into naxa360_ref.subject_grant values ('A','n360_team_a','regional','{\"unitId\":\"regional\",\"productId\":\"P\"}','target','preview'),('A','n360_team_a','alice','{\"productId\":\"P\"}','target','preview'),('A','n360_team_a','bob','{\"productId\":\"P\"}','target','preview')");
sql("insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload,authored_by) values ('A','team-target',1,'target','{\"unitId\":\"regional\",\"productId\":\"P\"}',20,'[2026-01-01,2027-01-01)','{\"target\":4,\"direction\":\"higher\"}','fixture_author'); insert into naxa360_ref.publication(tenant_id,policy_id,version) values('A','team-target',1)");
const nodes=[{tenantId:'A',id:'director',parentId:null},{tenantId:'A',id:'regional',parentId:'director'},{tenantId:'A',id:'team',parentId:'regional'}],assignments=[{tenantId:'A',unitId:'team',commercialId:'alice'},{tenantId:'A',unitId:'regional',commercialId:'bob'}];
sql("insert into naxa360_ref.team_cohort values ('A','regional','P','2026-12-03',1,'"+JSON.stringify(nodes)+"','"+JSON.stringify(assignments)+"','XAF','2026-11-01','2026-12-01','2026-12-05','net_count')");
const run=(o={})=>readTeamPerformanceReference({role:'n360_team_a',tenantId:'A',rootId:'regional',productId:'P',asOf:'2026-12-03T00:00:00.000Z',...o});
let n=0;async function check(label,f){await f();n++;console.log('PASS',label)}
await check('consolidate real PostgreSQL projection',async()=>{const r=await run();assert.equal(r.netCount,'2');assert.equal(r.netMinor,'5000');assert.equal(r.calculation.result.achievementBps,'5000');assert.deepEqual(r.members,['alice','bob']);assert.equal(r.eventRefs.length,4)});
await check('one transaction and published policy',async()=>{const r=await run();assert.equal(r.consistency,'REPEATABLE_READ');assert.equal(r.cohortVersion,1);assert.equal(r.calculation.policyId,'team-target')});
await check('other tenant denied',async()=>assert.equal((await run({tenantId:'B'})).status,'FORBIDDEN_OR_UNCONFIGURED'));
await check('other root denied',async()=>assert.equal((await run({rootId:'director'})).status,'FORBIDDEN_OR_UNCONFIGURED'));
await check('member permission revoked prevents entire aggregate',async()=>{sql("delete from naxa360_ref.subject_grant where db_login='n360_team_a' and subject_id='bob'");assert.deepEqual(await run(),{status:'FORBIDDEN'});sql("insert into naxa360_ref.subject_grant values('A','n360_team_a','bob','{\"productId\":\"P\"}','target','preview')")});
await check('missing coverage not zero',async()=>{sql("delete from naxa360_ref.projection_coverage where coverage_id='after'");assert.equal((await run()).status,'DATA_UNAVAILABLE');sql("insert into naxa360_ref.projection_coverage values('A','P','XAF','2026-11-01','2026-12-01','2026-12-03','2026-12-05','after')")});
await check('worker cannot modify cohort',()=>assert.throws(()=>sql("update naxa360_ref.team_cohort set version=2",'n360_team_a'),/permission denied/));
await check('read only no calculation record',()=>assert.equal(sql('select count(*) from naxa360_ref.calculation_snapshot'),'0'));
console.log('NAXA360_TEAM_POSTGRES_PASS '+n);
