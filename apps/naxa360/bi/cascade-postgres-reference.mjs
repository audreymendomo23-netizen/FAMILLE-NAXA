// Read the existing cohort, published policies and verified projections in one transaction.
import {connect,readPublishedPolicies} from '../api/postgres-reference.mjs';
import {evaluateCascade} from './objective-cascade.mjs';
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const t=v=>lit(v)+'::timestamptz';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
export async function readCascadeReference({role,tenantId,rootId,productId,asOf,now}){
 if(!/^n360_team_[a-z0-9_]+$/.test(role)||![tenantId,rootId,productId].every(id)||!iso(asOf)||!iso(now)||asOf>now)throw Error('INVALID_CASCADE_CONTEXT');
 const db=connect(role);
 try{
  await db.query("set statement_timeout='15s'");await db.query('begin isolation level repeatable read read only');
  const finish=async r=>{await db.query('commit');return r};
  const row=await db.json("select coalesce((select to_jsonb(c) from naxa360_ref.team_cohort c where tenant_id="+lit(tenantId)+" and root_id="+lit(rootId)+" and product_id="+lit(productId)+" and as_of="+t(asOf)+"),'null'::jsonb)");
  if(!row)return await finish({status:'FORBIDDEN_OR_UNCONFIGURED'});
  const cohort={productId,currency:row.currency,periodStart:new Date(row.period_start).toISOString(),periodEnd:new Date(row.period_end).toISOString(),asOf,knownAt:new Date(row.known_at).toISOString()};
  if(cohort.knownAt>now)return await finish({status:'DATA_UNAVAILABLE'});
  const grants=await db.json("select coalesce(json_agg(json_build_object('subjectId',subject_id,'scope',scope)),'[]'::json) from naxa360_ref.subject_grant where tenant_id="+lit(tenantId)+" and db_login=current_user and policy_type='target' and capability='preview'");
  const policies=await readPublishedPolicies(db,{tenantId,type:'target',asOf});
  const r=await evaluateCascade({tenantId,rootId,nodes:row.nodes,assignments:row.assignments,cohort,metric:row.metric,policies,grants,project:q=>db.json("select naxa360_ref.project_sales("+[lit(tenantId),lit(productId),lit(q.commercialId),lit(q.currency),t(q.periodStart),t(q.periodEnd),t(q.asOf),t(q.knownAt)].join(',')+")")});
  return await finish(r.status==='OK'?{...r,cohortVersion:row.version,consistency:'REPEATABLE_READ'}:r);
 }finally{db.close()}
}
const json=(code,body)=>new Response(JSON.stringify(body),{status:code,headers:{'content-type':'application/json','cache-control':'no-store'}});
export function createCascadeHandler({authenticate,roleFor,clock=()=>new Date()}){
 return async req=>{try{
  const url=new URL(req.url),m=/^\/v1\/tenants\/([^/]+)\/performance\/cascade\/([^/]+)\/([^/]+)$/.exec(url.pathname);
  if(!m||!m.slice(1).every(id)||[...url.searchParams.keys()].length!==1||!iso(url.searchParams.get('asOf')))return json(400,{status:'INVALID_REQUEST'});
  if(req.method!=='GET')return json(405,{status:'METHOD_NOT_ALLOWED'});
  const token=/^Bearer ([^\s,]+)$/.exec(req.headers.get('authorization')||'');
  const p=token&&token[1].length<=8192?await authenticate(token[1]):null;
  if(!p||!id(p.subject)||!id(p.tenantId))return json(401,{status:'UNAUTHENTICATED'});
  const [,tenantId,rootId,productId]=m,asOf=url.searchParams.get('asOf'),now=clock().toISOString();
  if(p.tenantId!==tenantId)return json(403,{status:'FORBIDDEN'});
  if(asOf>now)return json(400,{status:'INVALID_REQUEST'});
  const role=await roleFor(p);if(typeof role!=='string'||!/^n360_team_[a-z0-9_]+$/.test(role))return json(403,{status:'FORBIDDEN'});
  const r=await readCascadeReference({role,tenantId,rootId,productId,asOf,now});
  return json(['FORBIDDEN','FORBIDDEN_OR_UNCONFIGURED'].includes(r.status)?403:200,r);
 }catch{return json(503,{status:'SERVICE_UNAVAILABLE'})}};
}
