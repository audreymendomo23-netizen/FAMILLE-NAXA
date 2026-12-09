// Server-only reference simulator. No provider, no network delivery.
// Reuses the existing psql session and planner; NOT a production DB client.
import {connect,readPublishedPolicies} from '../api/postgres-reference.mjs';
import {planCustomer,reconcileJobs} from './customer-workflow.mjs';
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const j=v=>lit(JSON.stringify(v))+'::jsonb';
const t=v=>lit(v)+'::timestamptz';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
export async function runWorkflowReference({role,tenantId,customerId,productId,asOf,outcome=null,publishedPolicies=false,activation=null}){
 if(!/^n360_work_[a-z0-9_]+$/.test(role)||![tenantId,customerId,productId].every(id)||!date(asOf)||![null,'delivered','failed','uncertain'].includes(outcome))throw Error('INVALID_WORKFLOW_REQUEST');
 if(activation!==null&&(!/^n360_work_config_[a-z0-9_]+$/.test(role)||outcome!==null||![activation.workspaceId,activation.policyId,activation.actorId].every(id)||!Number.isSafeInteger(activation.version)||activation.version<1||!Number.isSafeInteger(activation.maxSourceAgeDays)||activation.maxSourceAgeDays<0||activation.maxSourceAgeDays>2147483647||!Array.isArray(activation.rules)||!activation.rules.length))throw Error('INVALID_WORKFLOW_ACTIVATION');
 const db=connect(role);
 const where='tenant_id='+lit(tenantId)+' and customer_id='+lit(customerId)+' and product_id='+lit(productId);
 try{
  await db.query("set statement_timeout='15s'");
  await db.query("set lock_timeout='10s'");
  await db.query('begin');
  // All worker runs and context changes serialize on the same row. Re-read after acquiring it.
  const ctx=await db.json("select coalesce((select to_jsonb(c) from naxa360_ref.workflow_context c where "+where+" for update),'null'::jsonb)");
  if(!ctx){await db.query('rollback');return {status:'FORBIDDEN_OR_MISSING'};}
  const binding=await db.json("select coalesce((select to_jsonb(a) from naxa360_ref.workflow_activation a where "+where+"),'null'::jsonb)");
  if(activation){
   if(binding&&(binding.workspace_id!==activation.workspaceId||binding.policy_id!==activation.policyId))throw Error('WORKFLOW_BINDING_CONFLICT');
   if(binding&&Number(binding.policy_version)>activation.version)throw Error('STALE_REVISION');
   if(binding&&Number(binding.policy_version)===activation.version){
    const same=await db.json("select to_json(rules="+j(activation.rules)+" and max_source_age_days="+activation.maxSourceAgeDays+") from naxa360_ref.workflow_context where "+where);
    if(!same)throw Error('WORKFLOW_BINDING_CONFLICT');
   }else{
    await db.query("update naxa360_ref.workflow_context set rules="+j(activation.rules)+",max_source_age_days="+activation.maxSourceAgeDays+" where "+where);
    await db.query("insert into naxa360_ref.workflow_activation(tenant_id,customer_id,product_id,workspace_id,policy_id,policy_version,activated_by,activated_at) values("+[tenantId,customerId,productId,activation.workspaceId,activation.policyId].map(lit).concat(activation.version,lit(activation.actorId),t(asOf)).join(',')+") on conflict(tenant_id,customer_id,product_id) do update set policy_version=excluded.policy_version,activated_by=excluded.activated_by,activated_at=excluded.activated_at");
   }
   ctx.rules=activation.rules;ctx.max_source_age_days=activation.maxSourceAgeDays;
  }
  const policies=publishedPolicies||binding||activation?await readPublishedPolicies(db,{tenantId,type:'lifecycle',asOf}):ctx.policies;
  const plan=planCustomer({tenantId,customer:ctx.customer,policies,rules:ctx.rules,asOf,maxSourceAgeDays:ctx.max_source_age_days});
  const rows=await db.json("select coalesce(jsonb_agg(to_jsonb(o) order by job_key),'[]'::jsonb) from naxa360_ref.workflow_outbox o where "+where);
  const existing=rows.map(r=>({...r.job,status:['dead','uncertain'].includes(r.status)?'delivered':r.status}));
  const mutations=reconcileJobs({tenantId,customerId,productId,existing,plan});
  for(const m of mutations){
   if(m.action==='INSERT'){
    const x=m.job;await db.query("insert into naxa360_ref.workflow_outbox(tenant_id,customer_id,product_id,job_key,job,status,next_attempt_at,updated_at) values("+[lit(tenantId),lit(customerId),lit(productId),lit(x.key),j(x),"'pending'",t(x.dueAt),t(asOf)].join(',')+")");
   }else if(m.action==='CANCEL'){
    await db.query("update naxa360_ref.workflow_outbox set status='cancelled',updated_at="+t(asOf)+" where "+where+" and job_key="+lit(m.key)+" and status='pending'");
   }else{
    const x=m.job;
    // Never reset retry count or shorten a backoff on a configuration/recipient update.
    await db.query("update naxa360_ref.workflow_outbox set job="+j(x)+",status='pending',next_attempt_at=greatest(next_attempt_at,"+t(x.dueAt)+"),updated_at="+t(asOf)+" where "+where+" and job_key="+lit(x.key)+" and status in ('pending','cancelled')");
   }
  }
  let executed=null;
  if(outcome!==null&&plan.status==='OK'){
   const row=await db.json("select coalesce((select to_jsonb(o) from naxa360_ref.workflow_outbox o where "+where+" and status='pending' and next_attempt_at<="+t(asOf)+" order by next_attempt_at,job_key limit 1 for update),'null'::jsonb)");
   if(row){
    // Context locked; the same transaction revalidated consent/state and recipient.
    const attempts=row.attempts+1;
    const status=outcome==='failed'?(attempts>=ctx.max_attempts?'dead':'pending'):outcome;
    const nextAt=status==='pending'?new Date(Date.parse(asOf)+ctx.retry_delay_seconds*1000).toISOString():asOf;
    await db.query("insert into naxa360_ref.workflow_attempt values("+[lit(tenantId),lit(row.job_key),attempts,lit(outcome),t(asOf)].join(',')+")");
    await db.query("update naxa360_ref.workflow_outbox set status="+lit(status)+",attempts="+attempts+",next_attempt_at="+t(nextAt)+",updated_at="+t(asOf)+" where "+where+" and job_key="+lit(row.job_key));
    executed={key:row.job_key,status,attempts};
   }
  }
  await db.query('commit');
  return {status:plan.status,mutations:mutations.length,executed};
 }finally{db.close();}
}
