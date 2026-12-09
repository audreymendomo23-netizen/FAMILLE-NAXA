// B8.3 bounded server tick; a process supervisor must invoke it periodically.
// Only activated contexts, durable cadence and locked recheck; never performs delivery.
import {connect} from '../api/postgres-reference.mjs';
import {runWorkflowReference} from './workflow-worker-reference.mjs';
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const t=v=>lit(v)+'::timestamptz';
const bounded=v=>v&&Number.isSafeInteger(v.maxAttempts)&&v.maxAttempts>=1&&v.maxAttempts<=20&&Number.isSafeInteger(v.baseDelaySeconds)&&v.baseDelaySeconds>=1&&v.baseDelaySeconds<=86400&&Number.isSafeInteger(v.maxDelaySeconds)&&v.maxDelaySeconds>=v.baseDelaySeconds&&v.maxDelaySeconds<=604800;
async function recordFailure({role,tenantId,customerId,productId,asOf,retry}){
 const db=connect(role),where='tenant_id='+lit(tenantId)+' and customer_id='+lit(customerId)+' and product_id='+lit(productId);
 try{
  await db.query("set statement_timeout='10s'");await db.query("set lock_timeout='10s'");await db.query('begin');
  const locked=await db.json("select coalesce((select to_json(true) from naxa360_ref.workflow_context where "+where+" for update),'false'::json)");
  if(!locked){await db.query('rollback');return 'FORBIDDEN_OR_MISSING'}
  const due=await db.json("select coalesce((select to_json(next_run_at<="+t(asOf)+") from naxa360_ref.workflow_schedule where "+where+"),'true'::json)");
  const old=await db.json("select coalesce((select to_jsonb(r) from naxa360_ref.workflow_reconcile_retry r where "+where+"),'null'::jsonb)");
  // A competing success or recorded attempt at this logical tick wins.
  if(!due||old&&(old.quarantined||Date.parse(old.next_retry_at)>Date.parse(asOf))){await db.query('commit');return 'ALREADY_HANDLED'}
  const failures=(old?.failures??0)+1,quarantined=failures>=retry.maxAttempts,delay=Math.min(retry.maxDelaySeconds,retry.baseDelaySeconds*2**(failures-1));
  const next=new Date(Date.parse(asOf)+delay*1000).toISOString();
  await db.query("insert into naxa360_ref.workflow_reconcile_retry values("+[tenantId,customerId,productId].map(lit).concat(failures,t(asOf),t(next),quarantined?'true':'false').join(',')+") on conflict(tenant_id,customer_id,product_id) do update set failures=excluded.failures,last_failed_at=excluded.last_failed_at,next_retry_at=excluded.next_retry_at,quarantined=excluded.quarantined");
  await db.query("insert into naxa360_ref.workflow_reconcile_incident values("+[tenantId,customerId,productId].map(lit).concat(t(asOf),lit(quarantined?'QUARANTINED':'FAILED'),failures).join(',')+") on conflict do nothing");
  await db.query('commit');return quarantined?'QUARANTINED':'RETRY_SCHEDULED';
 }finally{db.close()}
}
export async function resumeWorkflowReconciliation({role,tenantId,customerId,productId,asOf}){
 if(!/^n360_work_config_[a-z0-9_]+$/.test(role)||![tenantId,customerId,productId].every(id)||typeof asOf!=='string'||!Number.isFinite(Date.parse(asOf))||new Date(asOf).toISOString()!==asOf)throw Error('INVALID_SCHEDULE');
 const db=connect(role),where='tenant_id='+lit(tenantId)+' and customer_id='+lit(customerId)+' and product_id='+lit(productId);
 try{await db.query("set statement_timeout='10s'");await db.query("set lock_timeout='10s'");await db.query('begin');
  const locked=await db.json("select coalesce((select to_json(true) from naxa360_ref.workflow_context where "+where+" for update),'false'::json)");
  if(!locked){await db.query('rollback');return {status:'FORBIDDEN_OR_MISSING'}}
  const cleared=await db.json("with deleted as (delete from naxa360_ref.workflow_reconcile_retry where "+where+" and quarantined and last_failed_at<="+t(asOf)+" returning failures) select coalesce((select to_json(failures) from deleted),'null'::json)");
  if(cleared!==null)await db.query("insert into naxa360_ref.workflow_reconcile_incident values("+[tenantId,customerId,productId].map(lit).concat(t(asOf),"'RESUMED'",cleared).join(',')+") on conflict do nothing");
  await db.query('commit');return {status:cleared===null?'NOT_QUARANTINED':'RESUMED'};
 }finally{db.close()}
}
export async function tickWorkflowScheduler({role,tenantId,asOf,intervalSeconds,limit,retry=null}){
 if(!/^n360_work_[a-z0-9_]+$/.test(role)||!id(tenantId)||typeof asOf!=='string'||!Number.isFinite(Date.parse(asOf))||new Date(asOf).toISOString()!==asOf||!Number.isSafeInteger(intervalSeconds)||intervalSeconds<1||intervalSeconds>86400||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('INVALID_SCHEDULE');
 if(retry!==null&&!bounded(retry))throw Error('INVALID_SCHEDULE');
 const db=connect(role);let rows;
 try{await db.query("set statement_timeout='10s'");
 rows=await db.json("select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) from (select a.customer_id,a.product_id from naxa360_ref.workflow_activation a left join naxa360_ref.workflow_schedule s using(tenant_id,customer_id,product_id) left join naxa360_ref.workflow_reconcile_retry r using(tenant_id,customer_id,product_id) where (r.failures is null or (not r.quarantined and r.next_retry_at<="+t(asOf)+")) and a.tenant_id="+lit(tenantId)+" and (s.next_run_at is null or s.next_run_at<="+lit(asOf)+"::timestamptz) order by s.next_run_at nulls first,a.customer_id,a.product_id limit "+limit+") q");
 }finally{db.close()}
 const results=[];
 for(const row of rows){try{const result=await runWorkflowReference({role,tenantId,customerId:row.customer_id,productId:row.product_id,asOf,scheduled:{intervalSeconds}});results.push({customerId:row.customer_id,productId:row.product_id,status:result.status,mutations:result.mutations});}catch{let status='RECONCILIATION_FAILED';if(retry)try{status=await recordFailure({role,tenantId,customerId:row.customer_id,productId:row.product_id,asOf,retry})}catch{}results.push({customerId:row.customer_id,productId:row.product_id,status});}}
 return {status:results.some(x=>['RECONCILIATION_FAILED','RETRY_SCHEDULED','QUARANTINED'].includes(x.status))?'PARTIAL':'OK',results};
}
