import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {runWorkflowReference} from './workflow-worker-reference.mjs';
const sql=q=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const at='2026-12-06T00:10:00.000Z';
const run=(over={})=>runWorkflowReference({role:'n360_work_a',tenantId:'A',customerId:'c2',productId:'P',asOf:at,publishedPolicies:true,...over});
sql("insert into naxa360_ref.workflow_context(tenant_id,customer_id,product_id,customer,policies,rules,max_source_age_days,max_attempts,retry_delay_seconds) select tenant_id,'c2',product_id,jsonb_set(jsonb_set(customer,'{customerId}','\"c2\"'),'{relationship}','{\"referenceId\":\"act1\",\"at\":\"2026-10-01T00:00:00.000Z\"}'),policies,rules,max_source_age_days,max_attempts,retry_delay_seconds from naxa360_ref.workflow_context where customer_id='c1'");
let n=0;async function check(name,f){await f();n++;console.log('PASS',name)}
await check('no published policy never uses fixture fallback',async()=>assert.equal((await run()).status,'CONFIGURATION_REQUIRED'));
sql("insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload,authored_by) values ('A','life-db',1,'lifecycle','{\"productId\":\"P\"}',1,'[2026-01-01,2026-12-07)','{\"dormantAfter\":30,\"inactiveAfter\":90,\"unit\":\"elapsed_days\",\"reference\":\"last_significant_activity\"}','fixture_author'),('A','life-db',2,'lifecycle','{\"productId\":\"P\"}',1,'[2026-12-07,2027-01-01)','{\"dormantAfter\":90,\"inactiveAfter\":120,\"unit\":\"elapsed_days\",\"reference\":\"last_significant_activity\"}','fixture_author')");
await check('draft SQL policy cannot trigger',async()=>assert.equal((await run()).status,'CONFIGURATION_REQUIRED'));
sql("insert into naxa360_ref.publication(tenant_id,policy_id,version) values('A','life-db',1),('A','life-db',2)");
await check('published policy plans notification',async()=>{const r=await run();assert.equal(r.status,'OK');assert.equal(r.mutations,1);assert.equal(sql("select job->>'policyId' from naxa360_ref.workflow_outbox where customer_id='c2'"),'life-db')});
await check('published policy version persisted',()=>assert.equal(sql("select job->>'policyVersion' from naxa360_ref.workflow_outbox where customer_id='c2'"),'1'));
await check('version transition cancels previous pending',async()=>{const r=await run({asOf:'2026-12-07T00:10:00.000Z',outcome:'delivered'});assert.equal(r.executed,null);assert.equal(sql("select status from naxa360_ref.workflow_outbox where customer_id='c2'"),'cancelled')});
await check('foreign tenant no access',async()=>assert.equal((await run({role:'n360_work_b'})).status,'FORBIDDEN_OR_MISSING'));
console.log('NAXA360_WORKFLOW_PUBLISHED_PASS '+n);
