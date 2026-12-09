import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {runWorkflowReference} from './workflow-worker-reference.mjs';
const sql=(q,role='postgres')=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',env:{...process.env,PGUSER:role},stdio:['ignore','pipe','pipe']}).trim();
const at='2026-12-06T00:10:00.000Z';
sql("create role n360_work_config_a login password 'disposable-ci-only'; grant n360_workflow_config to n360_work_config_a; insert into naxa360_ref.membership values('A','n360_work_config_a','read')");
sql("insert into naxa360_ref.workflow_context(tenant_id,customer_id,product_id,customer,policies,rules,max_source_age_days,max_attempts,retry_delay_seconds) select tenant_id,'c3',product_id,jsonb_set(jsonb_set(jsonb_set(jsonb_set(customer,'{customerId}','\"c3\"'),'{relationship}','{\"referenceId\":\"act1\",\"at\":\"2026-10-01T00:00:00.000Z\"}'),'{paused}','false'),'{closed}','false'),policies,rules,10,max_attempts,retry_delay_seconds from naxa360_ref.workflow_context where customer_id='c2'");
const rule={tenantId:'A',ruleId:'new-internal',version:1,productId:'P',status:'published',validFrom:'2026-01-01T00:00:00.000Z',validTo:null,state:'dormant',delayDays:0,channel:'internal',recipient:'owner'};
const activation={workspaceId:'W',policyId:'config',version:1,actorId:'alice',rules:[rule],maxSourceAgeDays:10};
const run=(over={})=>runWorkflowReference({role:'n360_work_config_a',tenantId:'A',customerId:'c3',productId:'P',asOf:at,activation,...over});
let n=0;async function check(name,f){await f();n++;console.log('PASS',name)}
await check('activation and canonical outbox reconcile',async()=>{assert.equal((await run()).status,'OK');assert.equal(sql("select count(*) from naxa360_ref.workflow_outbox where customer_id='c3' and status='pending'"),'1');assert.equal(sql("select count(*) from naxa360_ref.workflow_attempt a join naxa360_ref.workflow_outbox o using(tenant_id,job_key) where o.customer_id='c3'"),'0')});
await check('same activation is idempotent',async()=>assert.equal((await run()).mutations,0));
await check('another workspace cannot take over rule',()=>assert.rejects(()=>run({activation:{...activation,workspaceId:'OTHER'}}),/WORKFLOW_BINDING_CONFLICT/));
await check('same version cannot mutate configuration',()=>assert.rejects(()=>run({activation:{...activation,maxSourceAgeDays:11}}),/WORKFLOW_BINDING_CONFLICT/));
await check('ordinary worker cannot activate',()=>assert.rejects(()=>run({role:'n360_work_a'}),/INVALID_WORKFLOW_ACTIVATION/));
await check('ordinary worker uses canonical lifecycle after activation',async()=>{const r=await run({role:'n360_work_a',activation:null,publishedPolicies:false});assert.equal(r.status,'OK');assert.equal(r.mutations,0);assert.equal(sql("select job->>'policyId' from naxa360_ref.workflow_outbox where customer_id='c3'"),'life-db')});
await check('pause cancels staged reminder on next reconciliation',async()=>{sql("update naxa360_ref.workflow_context set customer=jsonb_set(customer,'{paused}','true') where customer_id='c3'");const r=await run({role:'n360_work_a',activation:null});assert.equal(r.status,'SUPPRESSED');assert.equal(sql("select status from naxa360_ref.workflow_outbox where customer_id='c3'"),'cancelled')});
console.log('NAXA360_WORKFLOW_ACTIVATION_PASS '+n);
