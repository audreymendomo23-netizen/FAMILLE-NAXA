// B8.3 bounded server tick; a process supervisor must invoke it periodically.
// Only activated contexts, durable cadence and locked recheck; never performs delivery.
import {connect} from '../api/postgres-reference.mjs';
import {runWorkflowReference} from './workflow-worker-reference.mjs';
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
export async function tickWorkflowScheduler({role,tenantId,asOf,intervalSeconds,limit}){
 if(!/^n360_work_[a-z0-9_]+$/.test(role)||!id(tenantId)||typeof asOf!=='string'||!Number.isFinite(Date.parse(asOf))||new Date(asOf).toISOString()!==asOf||!Number.isSafeInteger(intervalSeconds)||intervalSeconds<1||intervalSeconds>86400||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('INVALID_SCHEDULE');
 const db=connect(role);let rows;
 try{await db.query("set statement_timeout='10s'");
 rows=await db.json("select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) from (select a.customer_id,a.product_id from naxa360_ref.workflow_activation a left join naxa360_ref.workflow_schedule s using(tenant_id,customer_id,product_id) where a.tenant_id="+lit(tenantId)+" and (s.next_run_at is null or s.next_run_at<="+lit(asOf)+"::timestamptz) order by s.next_run_at nulls first,a.customer_id,a.product_id limit "+limit+") q");
 }finally{db.close()}
 const results=[];
 for(const row of rows){try{const result=await runWorkflowReference({role,tenantId,customerId:row.customer_id,productId:row.product_id,asOf,scheduled:{intervalSeconds}});results.push({customerId:row.customer_id,productId:row.product_id,status:result.status,mutations:result.mutations});}catch{results.push({customerId:row.customer_id,productId:row.product_id,status:'RECONCILIATION_FAILED'});}}
 return {status:results.some(x=>x.status==='RECONCILIATION_FAILED')?'PARTIAL':'OK',results};
}
