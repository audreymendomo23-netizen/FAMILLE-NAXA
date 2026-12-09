import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readCollectivePace} from '../business/collective-pace-reference.mjs';
import {simulateAllocation,evaluateCascade} from './objective-cascade.mjs';
import {createCascadeHandler} from './cascade-postgres-reference.mjs';
import {signedFixture} from '../api/signed-session-fixture.mjs';
const sql=(q,role='postgres')=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',env:{...process.env,PGUSER:role},stdio:['ignore','pipe','pipe']}).trim();
const asOf='2026-12-03T00:00:00.000Z',clock=()=>new Date('2026-12-06T00:00:00.000Z');
sql("update naxa360_ref.identity_session set active=true where session_id='s-a'; insert into naxa360_ref.subject_grant values ('A','n360_team_a','director','{\"unitId\":\"director\",\"productId\":\"P\"}','target','preview'),('A','n360_team_a','team','{\"unitId\":\"team\",\"productId\":\"P\"}','target','preview'),('A','n360_team_a','alice','{\"assignmentId\":\"alice\",\"productId\":\"P\"}','target','preview'),('A','n360_team_a','bob','{\"assignmentId\":\"bob\",\"productId\":\"P\"}','target','preview')");
sql("insert into naxa360_ref.team_cohort select tenant_id,'director',product_id,as_of,version,nodes,assignments,currency,period_start,period_end,known_at,metric from naxa360_ref.team_cohort where root_id='regional'");
const additions=[['director-target','unitId','director',4,21],['team-target-child','unitId','team',2,22],['alice-personal','assignmentId','alice',2,23],['bob-personal','assignmentId','bob',2,24]];
for(const [name,key,value,target,priority] of additions)sql("insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload,authored_by) values('A','"+name+"',1,'target','"+JSON.stringify({[key]:value,productId:'P'})+"',"+priority+",'[2026-01-01,2027-01-01)','{\"target\":"+target+",\"direction\":\"higher\"}','fixture_author')");
for(const [name] of additions)sql("insert into naxa360_ref.publication(tenant_id,policy_id,version) values('A','"+name+"',1)");
const {token,authenticate}=signedFixture({subject:'alice',sessionId:'s-a',clock});
const handler=createCascadeHandler({authenticate,roleFor:async p=>p.subject==='alice'?'n360_team_a':null,clock});
const run=async({tenant='A',root='director',jwt=token(),at=asOf}={})=>{const r=await handler(new Request('https://reference.test/v1/tenants/'+tenant+'/performance/cascade/'+root+'/P?asOf='+encodeURIComponent(at),{headers:{authorization:'Bearer '+jwt}}));return {code:r.status,...await r.json()}};
let n=0;async function check(name,f){await f();n++;console.log('PASS',name)}
await check('exact configurable proportional split',()=>assert.deepEqual(simulateAllocation({target:100000000,weights:[{id:'a',weight:60},{id:'b',weight:40}]}),[{id:'a',target:60000000},{id:'b',target:40000000}]));
await check('integer remainders deterministic',()=>assert.deepEqual(simulateAllocation({target:1,weights:[{id:'b',weight:1},{id:'a',weight:1}]}),[{id:'a',target:1},{id:'b',target:0}]));
await check('zero weights and duplicated ids rejected',()=>{assert.throws(()=>simulateAllocation({target:10,weights:[{id:'a',weight:0}]}),/INVALID_WEIGHTS/);assert.throws(()=>simulateAllocation({target:10,weights:[{id:'a',weight:1},{id:'a',weight:2}]}),/INVALID_ALLOCATION/)});
const result=await run();
const row=(r,kind,id)=>r.rows.find(x=>x.kind===kind&&x.id===id);
await check('signed four level cascade real SQL',()=>{assert.equal(result.code,200);assert.equal(result.status,'OK');assert.equal(result.rows.length,5);assert.equal(row(result,'unit','director').actual,'2');assert.equal(row(result,'unit','director').calculation.result.achievementBps,'5000');assert.equal(row(result,'personal','alice').parentId,'team')});
await check('manager own result separated from team',()=>{assert.equal(row(result,'personal','bob').actual,'1');assert.equal(row(result,'unit','regional').actual,'2');assert.equal(row(result,'unit','team').actual,'1');assert.equal(row(result,'personal','bob').target,'2')});
await check('cohort and exact published policies retained',()=>{assert.equal(result.consistency,'REPEATABLE_READ');assert.equal(result.cohortVersion,1);assert.equal(row(result,'personal','alice').calculation.policyId,'alice-personal');assert.equal(row(result,'unit','director').eventRefs.length,4)});
await check('cross tenant denied',async()=>assert.equal((await run({tenant:'B'})).code,403));
await check('forged token denied',async()=>assert.equal((await run({jwt:token({},true)})).code,401));
await check('missing cohort denied',async()=>assert.equal((await run({root:'other'})).code,403));
await check('future date rejected',async()=>assert.equal((await run({at:'2026-12-07T00:00:00.000Z'})).code,400));
await check('missing member detail permission denies aggregate',async()=>{sql("delete from naxa360_ref.subject_grant where db_login='n360_team_a' and subject_id='bob' and scope ? 'assignmentId'");const r=await run();assert.equal(r.code,403);assert.equal(r.rows,undefined);sql("insert into naxa360_ref.subject_grant values('A','n360_team_a','bob','{\"assignmentId\":\"bob\",\"productId\":\"P\"}','target','preview')")});
await check('missing coverage explicit',async()=>{sql("delete from naxa360_ref.projection_coverage where coverage_id='after'");const r=await run();assert.equal(r.status,'DATA_UNAVAILABLE');assert.equal(r.rows,undefined);sql("insert into naxa360_ref.projection_coverage values('A','P','XAF','2026-11-01','2026-12-01','2026-12-03','2026-12-05','after')")});
const common={tenantId:'A',rootId:'director',nodes:[{tenantId:'A',id:'director',parentId:null},{tenantId:'A',id:'regional',parentId:'director'},{tenantId:'A',id:'team',parentId:'regional'}],assignments:[{tenantId:'A',unitId:'team',commercialId:'alice'},{tenantId:'A',unitId:'regional',commercialId:'bob'}],cohort:{productId:'P',currency:'XAF',periodStart:'2026-11-01T00:00:00.000Z',periodEnd:'2026-12-01T00:00:00.000Z',asOf,knownAt:'2026-12-05T00:00:00.000Z'},metric:'net_count',policies:result.rows.map(r=>r.calculation.policy),grants:[...result.rows.map(r=>({subjectId:r.id,scope:r.calculation.policy.scope})),{subjectId:'alice',scope:{productId:'P'}},{subjectId:'bob',scope:{productId:'P'}}],project:async()=>{throw Error('MUST_NOT_READ_INVALID_PLAN')}};
await check('underallocation of one unit explicit',async()=>{const r=await evaluateCascade({...common,policies:common.policies.map(p=>p.policyId==='director-target'?{...p,payload:{...p.payload,target:5}}:p)});assert.deepEqual(r,{status:'ALLOCATION_MISMATCH',discrepancies:[{unitId:'director',target:'5',allocated:'4',difference:'1'}]})});
await check('overallocation of one unit explicit',async()=>{const r=await evaluateCascade({...common,policies:common.policies.map(p=>p.policyId==='director-target'?{...p,payload:{...p.payload,target:3}}:p)});assert.equal(r.discrepancies[0].difference,'-1')});
await check('no product fallback for missing individual policy',async()=>assert.equal((await evaluateCascade({...common,policies:common.policies.filter(p=>p.policyId!=='alice-personal')})).status,'CONFIGURATION_REQUIRED'));
await check('mid period policy change fails closed',async()=>assert.equal((await evaluateCascade({...common,policies:common.policies.map(p=>p.policyId==='alice-personal'?{...p,validFrom:'2026-11-15T00:00:00.000Z'}:p)})).status,'CONFIGURATION_REQUIRED'));
await check('nonadditive direction refused',async()=>assert.equal((await evaluateCascade({...common,policies:common.policies.map(p=>p.policyId==='alice-personal'?{...p,payload:{...p.payload,direction:'lower'}}:p)})).status,'CONFIGURATION_REQUIRED'));
await check('duplicate assignment fails closed',async()=>assert.rejects(()=>evaluateCascade({...common,assignments:[...common.assignments,common.assignments[0]]}),/INVALID_ASSIGNMENT/));
await check('no payroll or snapshot mutation',()=>assert.equal(sql('select count(*) from naxa360_ref.calculation_snapshot'),'0'));
await check('revoked session denied',async()=>{sql("update naxa360_ref.identity_session set active=false where session_id='s-a'");assert.equal((await run()).code,401);sql("update naxa360_ref.identity_session set active=true where session_id='s-a'")});
await check('collective pace reads one authorized attested partial cohort with stable horizon',async()=>{
 const at='2026-12-01T00:00:00.000Z',start='2026-11-01',end='2026-12-31',days=Array.from({length:60},(_,i)=>({date:new Date(Date.parse(start)+86400000*i).toISOString().slice(0,10),working:true}));
 const context={tenantId:'A',actorId:'alice',now:clock().toISOString(),capabilities:['director']};
 const config={profile:'director',rootId:'director',productId:'P',metric:'net_count',currency:'XAF',start,end,days,alertBelowBps:10000};
 // The previously qualified cohort uses period_end 1 Dec, but knowledge on 5 Dec.
 // Provision a second explicit as-of cohort with the matching "before" coverage.
 sql("insert into naxa360_ref.team_cohort select tenant_id,root_id,product_id,'2026-12-01',version,nodes,assignments,currency,period_start,period_end,'2026-12-01',metric from naxa360_ref.team_cohort where tenant_id='A' and root_id='director' and product_id='P' and as_of='2026-12-03' on conflict do nothing");
 const args={ctx:context,configuration:config,calendarId:'collective',calendarVersion:1,asOf:at,knownAt:at,read:async({rootId,asOf})=>run({root:rootId,at:asOf})};
 const r=await readCollectivePace(args);assert.equal(r.status,'OK');assert.equal(r.actual,'3');assert.equal(r.target,'4');assert.equal(r.coverageId,'before');assert.deepEqual(r.linearForecast,{numerator:'180',denominator:'30'});assert.equal(r.confidence,'NOT_ESTIMATED');assert.equal(Object.hasOwn(r,'rows'),false);
 assert.equal((await readCollectivePace({...args,knownAt:'2026-12-02T00:00:00.000Z'})).reason,'COHORT_MISMATCH');
 await assert.rejects(()=>readCollectivePace({...args,ctx:{...context,capabilities:['commercial']}}),/FORBIDDEN/);
 assert.equal((await readCollectivePace({...args,read:async q=>{const v=await args.read(q);v.rows[0].calculation.policy.validTo='2026-12-02T00:00:00.000Z';return v}})).reason,'HORIZON_NOT_COVERED');
 sql("delete from naxa360_ref.subject_grant where db_login='n360_team_a' and subject_id='bob' and scope ? 'assignmentId'");try{assert.equal((await readCollectivePace(args)).status,'FORBIDDEN')}finally{sql("insert into naxa360_ref.subject_grant values('A','n360_team_a','bob','{\"assignmentId\":\"bob\",\"productId\":\"P\"}','target','preview')")}
});
console.log('NAXA360_OBJECTIVE_CASCADE_PASS '+n);
