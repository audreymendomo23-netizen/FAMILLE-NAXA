// Reference adapter, uses one repeatable-read transaction and the existing projection.
import {connect,readPublishedPolicies} from '../api/postgres-reference.mjs';
import {resolvePolicy} from '../domain/domain.mjs';
import {consolidatePerformance} from './consolidation-reference.mjs';
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const t=v=>lit(v)+'::timestamptz';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
export async function readTeamPerformanceReference({role,tenantId,rootId,productId,asOf}){
 if(!/^n360_team_[a-z0-9_]+$/.test(role)||![tenantId,rootId,productId].every(id)||!iso(asOf))throw Error('INVALID_TEAM_CONTEXT');
 const db=connect(role);
 try{
  await db.query("set statement_timeout='15s'");
  await db.query('begin isolation level repeatable read read only');
  const finish=async value=>{await db.query('commit');return value;};
  const row=await db.json("select coalesce((select to_jsonb(c) from naxa360_ref.team_cohort c where tenant_id="+lit(tenantId)+" and root_id="+lit(rootId)+" and product_id="+lit(productId)+" and as_of="+t(asOf)+"),'null'::jsonb)");
  if(!row)return finish({status:'FORBIDDEN_OR_UNCONFIGURED'});
  const allowed=await db.json("select coalesce(json_agg(subject_id),'[]'::json) from naxa360_ref.subject_grant where tenant_id="+lit(tenantId)+" and db_login=current_user and scope=jsonb_build_object('productId',"+lit(productId)+") and policy_type='target' and capability='preview'");
  const policies=await readPublishedPolicies(db,{tenantId,type:'target',asOf});
  const resolved=resolvePolicy(policies,{tenantId,type:'target',scope:{unitId:rootId,productId},asOf});
  if(resolved.status!=='RESOLVED')return finish({status:resolved.status});
  const cohort={productId,currency:row.currency,periodStart:new Date(row.period_start).toISOString(),periodEnd:new Date(row.period_end).toISOString(),asOf,knownAt:new Date(row.known_at).toISOString()};
  const result=await consolidatePerformance({tenantId,nodes:row.nodes,rootId,assignments:row.assignments,allowedCommercialIds:allowed,cohort,policy:resolved.policy,metric:row.metric,project:q=>db.json("select naxa360_ref.project_sales("+[lit(tenantId),lit(productId),lit(q.commercialId),lit(q.currency),t(q.periodStart),t(q.periodEnd),t(q.asOf),t(q.knownAt)].join(',')+")")});
  return finish(result.status==='OK'?{...result,cohortVersion:row.version,consistency:'REPEATABLE_READ'}:result);
 }finally{db.close();}
}
