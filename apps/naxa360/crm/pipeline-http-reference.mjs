// Reuse signed identity, PostgreSQL session and pipeline transition engine.
import {createHash} from 'node:crypto';
import {connect} from '../api/postgres-reference.mjs';
import {transitionOpportunity} from './pipeline-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const j=v=>lit(JSON.stringify(v))+'::jsonb';
const json=(code,body)=>new Response(JSON.stringify(body),{status:code,headers:{'content-type':'application/json','cache-control':'no-store'}});
export function createPipelineHandler({authenticate,roleFor,clock=()=>new Date()}){
 return async request=>{let db;
 try{
  const u=new URL(request.url),m=/^\/v1\/tenants\/([A-Za-z0-9_.:-]{1,128})\/crm\/opportunities\/([A-Za-z0-9_.:-]{1,128})$/.exec(u.pathname);
  if(!m||u.search||!id(m[1])||!id(m[2]))return json(404,{status:'NOT_FOUND'});
  if(!['GET','POST'].includes(request.method))return json(405,{status:'METHOD_NOT_ALLOWED'});
  const token=/^Bearer ([^\s,]+)$/.exec(request.headers.get('authorization')||'');
  const principal=token&&token[1].length<=8192?await authenticate(token[1]):null;
  if(!principal||!id(principal.subject)||!id(principal.tenantId))return json(401,{status:'UNAUTHENTICATED'});
  const [,tenantId,opportunityId]=m,actorId=principal.subject;
  if(principal.tenantId!==tenantId)return json(403,{status:'FORBIDDEN'});
  const role=await roleFor(principal);if(typeof role!=='string'||!/^n360_(?:crm|collect)_[a-z0-9_]+$/.test(role))return json(403,{status:'FORBIDDEN'});
  let body=null;
  if(request.method==='POST'){
   if((request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json(415,{status:'UNSUPPORTED_MEDIA_TYPE'});
   const reader=request.body?.getReader();if(!reader)return json(400,{status:'INVALID_REQUEST'});
   let size=0;const chunks=[];for(;;){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>8192){await reader.cancel();return json(413,{status:'PAYLOAD_TOO_LARGE'});}chunks.push(v.value);}
   try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}catch{return json(400,{status:'INVALID_REQUEST'});}
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==4||!id(body.requestId)||!id(body.toStageId)||!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<1||!(body.reason===null||typeof body.reason==='string'&&body.reason.trim()&&body.reason.length<=500))return json(400,{status:'INVALID_REQUEST'});
  }
  const now=clock().toISOString();db=connect(role);
  await db.query("set statement_timeout='15s'");await db.query("set lock_timeout='10s'");await db.query('begin');
  // Same actor/tenant request IDs serialize; row lock serializes competing actors.
  if(body)await db.query('select pg_advisory_xact_lock(hashtextextended('+lit(JSON.stringify([tenantId,actorId]))+',0))');
  const where='tenant_id='+lit(tenantId)+' and opportunity_id='+lit(opportunityId);
  const finish=async(code,value)=>{await db.query('commit');return json(code,value);};
  const grant=await db.json("select coalesce((select to_jsonb(g) from naxa360_ref.crm_opportunity_grant g where "+where+" and actor_id="+lit(actorId)+"),'null'::jsonb)");
  if(!grant||body&&!grant.can_transition)return await finish(403,{status:'FORBIDDEN'});
  const o=await db.json("select coalesce((select json_build_object('tenantId',tenant_id,'id',opportunity_id,'productId',product_id,'prospectRef',prospect_ref,'stageId',stage_id,'revision',revision) from naxa360_ref.crm_opportunity where "+where+(body?' for update':'')+"),'null'::json)");
  if(!o)return await finish(403,{status:'FORBIDDEN'});
  let fp;
  if(body){
   fp=createHash('sha256').update(JSON.stringify([opportunityId,body.requestId,body.toStageId,body.expectedRevision,body.reason])).digest('hex');
   const prior=await db.json("select coalesce((select json_build_object('fingerprint',fingerprint,'response',response) from naxa360_ref.crm_transition_log where tenant_id="+lit(tenantId)+" and actor_id="+lit(actorId)+" and request_id="+lit(body.requestId)+"),'null'::json)");
   if(prior)return await finish(prior.fingerprint===fp?200:409,prior.fingerprint===fp?{...prior.response,replayed:true}:{status:'REQUEST_ID_REUSED'});
  }
  const policy=await db.json("select coalesce((select config||jsonb_build_object('tenantId',tenant_id,'productId',product_id,'policyId',policy_id,'version',version,'status','published','validFrom',to_char(lower(effective) at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"'),'validTo',case when upper_inf(effective) then null else to_char(upper(effective) at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"') end) from naxa360_ref.crm_pipeline_policy where tenant_id="+lit(tenantId)+" and product_id="+lit(o.productId)+" and effective @> "+lit(now)+"::timestamptz),'null'::jsonb)");
  if(!body)return await finish(200,{status:'OK',opportunity:o,transitions:grant.can_transition&&policy?policy.transitions.filter(e=>e.from===o.stageId).map(e=>({toStageId:e.to,requiresReason:e.requiresReason})):[]});
  const result=transitionOpportunity({tenantId,opportunity:o,policy,actorId,allowedOpportunityIds:[opportunityId],request:body,asOf:now});
  if(result.status!=='PLANNED')return await finish(result.status==='CONFLICT'?409:422,{status:result.status});
  const response={status:'RECORDED',opportunity:result.next,event:result.event,replayed:false};
  await db.query("update naxa360_ref.crm_opportunity set stage_id="+lit(result.next.stageId)+",revision="+result.next.revision+" where "+where+" and revision="+o.revision);
  await db.query("insert into naxa360_ref.crm_transition_log values("+[lit(tenantId),lit(opportunityId),lit(actorId),lit(body.requestId),lit(fp),o.revision,lit(policy.policyId),policy.version,j(result.event),j(response)].join(',')+")");
  return await finish(201,response);
 }catch{return json(503,{status:'SERVICE_UNAVAILABLE'});}finally{db?.close();}};
}
