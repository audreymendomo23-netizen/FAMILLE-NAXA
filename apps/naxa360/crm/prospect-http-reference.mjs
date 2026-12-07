// Signed CRM bridge: explicit conversion of accepted Smart Collect declarations.
import {randomUUID} from 'node:crypto';
import {connect} from '../api/postgres-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const json=(code,body)=>new Response(JSON.stringify(body),{status:code,headers:{'content-type':'application/json','cache-control':'no-store'}});
export function createProspectHandler({authenticate,roleFor,clock=()=>new Date()}){
 return async request=>{let db;try{
  const url=new URL(request.url),m=/^\/v1\/tenants\/([^/]+)\/crm\/prospects(?:\/([^/]+)(\/opportunities)?)?$/.exec(url.pathname);
  if(!m||url.search||!id(m[1])||(m[2]&&!id(m[2])))return json(404,{status:'NOT_FOUND'});
  const [,tenantId,prospectId,opportunities]=m;
  if(!(request.method==='POST'&&(!prospectId||opportunities)||request.method==='GET'&&prospectId&&!opportunities))return json(405,{status:'METHOD_NOT_ALLOWED'});
  const bearer=/^Bearer ([^\s,]+)$/.exec(request.headers.get('authorization')||'');
  const p=bearer&&bearer[1].length<=8192?await authenticate(bearer[1]):null;
  if(!p||![p.subject,p.tenantId,p.deviceId].every(id))return json(401,{status:'UNAUTHENTICATED'});
  if(p.tenantId!==tenantId)return json(403,{status:'FORBIDDEN'});
  const role=await roleFor(p);if(typeof role!=='string'||!/^n360_collect_[a-z0-9_]+$/.test(role))return json(403,{status:'FORBIDDEN'});
  let body=null;
  if(request.method==='POST'){
   if((request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json(415,{status:'UNSUPPORTED_MEDIA_TYPE'});
   const reader=request.body?.getReader();if(!reader)return json(400,{status:'INVALID_REQUEST'});
   let size=0;const chunks=[];for(;;){const c=await reader.read();if(c.done)break;size+=c.value.length;if(size>8192){await reader.cancel();return json(413,{status:'PAYLOAD_TOO_LARGE'});}chunks.push(c.value)}
   try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))}catch{return json(400,{status:'INVALID_REQUEST'})}
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1||!id(body[prospectId?'requestId':'eventId']))return json(400,{status:'INVALID_REQUEST'});
  }
  const at=clock().toISOString();db=connect(role);
  await db.query("set statement_timeout='15s'");await db.query("set lock_timeout='10s'");await db.query('begin');
  if(body)await db.query('select pg_advisory_xact_lock(hashtextextended('+lit(JSON.stringify([tenantId,p.subject]))+',0))');
  const finish=async(code,value)=>{await db.query('commit');return json(code,value)};
  const own='tenant_id='+lit(tenantId)+' and owner_id='+lit(p.subject);
  const projection="jsonb_build_object('id',prospect_id,'productId',product_id,'label',label,'sourceEventId',event_id,'ownerId',owner_id)";
  if(!prospectId){
   const source=await db.json("select coalesce((select to_jsonb(s) from naxa360_ref.collect_submission s where tenant_id="+lit(tenantId)+" and actor_id="+lit(p.subject)+" and device_id="+lit(p.deviceId)+" and event_id="+lit(body.eventId)+"),'null'::jsonb)");
   if(!source)return await finish(403,{status:'FORBIDDEN_OR_MISSING'});
   const existing=await db.json("select coalesce((select "+projection+" from naxa360_ref.crm_prospect where "+own+" and device_id="+lit(p.deviceId)+" and event_id="+lit(body.eventId)+"),'null'::jsonb)");
   if(existing)return await finish(200,{status:'RECORDED',prospect:existing,replayed:true});
   const map=await db.json("select coalesce((select to_jsonb(m) from naxa360_ref.crm_collect_mapping m where tenant_id="+lit(tenantId)+" and form_id="+lit(source.form_id)+" and form_version="+source.form_version+"),'null'::jsonb)");
   if(!map)return await finish(422,{status:'CONFIGURATION_REQUIRED'});
   if(source.payload[map.kind_field]!==map.kind_value)return await finish(422,{status:'NOT_A_PROSPECT'});
   const value=source.payload[map.label_field],label=typeof value==='string'?value.trim():'';
   if(!label||label.length>200)return await finish(422,{status:'INVALID_PROSPECT'});
   const prospect={id:randomUUID(),productId:source.product_id,label,sourceEventId:body.eventId,ownerId:p.subject};
   await db.query("insert into naxa360_ref.crm_prospect(tenant_id,prospect_id,owner_id,device_id,event_id,product_id,label) values("+[tenantId,prospect.id,p.subject,p.deviceId,body.eventId,prospect.productId,label].map(lit).join(',')+")");
   return await finish(201,{status:'RECORDED',prospect,replayed:false});
  }
  const prospect=await db.json("select coalesce((select "+projection+" from naxa360_ref.crm_prospect where "+own+" and prospect_id="+lit(prospectId)+"),'null'::jsonb)");
  if(!prospect)return await finish(403,{status:'FORBIDDEN_OR_MISSING'});
  if(!opportunities){const rows=await db.json("select coalesce(json_agg(json_build_object('id',opportunity_id,'stageId',stage_id,'revision',revision) order by opportunity_id),'[]'::json) from naxa360_ref.crm_opportunity where tenant_id="+lit(tenantId)+" and prospect_ref="+lit(prospectId));return await finish(200,{status:'OK',prospect,opportunities:rows})}
  const allowed=await db.json("select to_json(exists(select 1 from naxa360_ref.collect_grant where tenant_id="+lit(tenantId)+" and actor_id="+lit(p.subject)+" and product_id="+lit(prospect.productId)+"))");
  if(!allowed)return await finish(403,{status:'FORBIDDEN'});
  const prior=await db.json("select coalesce((select to_jsonb(c) from naxa360_ref.crm_opportunity_creation c where tenant_id="+lit(tenantId)+" and actor_id="+lit(p.subject)+" and request_id="+lit(body.requestId)+"),'null'::jsonb)");
  if(prior){
   if(prior.prospect_id!==prospectId)return await finish(409,{status:'REQUEST_ID_REUSED'});
   const visible=await db.json("select to_json(exists(select 1 from naxa360_ref.crm_opportunity where tenant_id="+lit(tenantId)+" and opportunity_id="+lit(prior.opportunity_id)+"))");
   return await finish(visible?200:403,visible?{status:'RECORDED',opportunityId:prior.opportunity_id,replayed:true}:{status:'FORBIDDEN'});
  }
  const policy=await db.json("select coalesce((select to_jsonb(c) from naxa360_ref.crm_pipeline_policy c where tenant_id="+lit(tenantId)+" and product_id="+lit(prospect.productId)+" and effective @> "+lit(at)+"::timestamptz),'null'::jsonb)");
  const stage=policy?.config?.initialStageId;
  if(!id(stage)||!Array.isArray(policy.config.stages)||policy.config.stages.filter(s=>s.id===stage&&s.terminal===false).length!==1)return await finish(422,{status:'CONFIGURATION_REQUIRED'});
  const opportunityId=randomUUID();
  await db.query("insert into naxa360_ref.crm_opportunity_creation(tenant_id,actor_id,request_id,prospect_id,opportunity_id,product_id,initial_stage,policy_id,policy_version) values("+[tenantId,p.subject,body.requestId,prospectId,opportunityId,prospect.productId,stage,policy.policy_id].map(lit).join(',')+","+policy.version+")");
  await db.query("insert into naxa360_ref.crm_opportunity values("+[tenantId,opportunityId,prospect.productId,prospectId,stage].map(lit).join(',')+",1)");
  await db.query("insert into naxa360_ref.crm_opportunity_grant values("+[tenantId,opportunityId,p.subject].map(lit).join(',')+",current_user,true)");
  return await finish(201,{status:'RECORDED',opportunityId,replayed:false});
 }catch{return json(503,{status:'SERVICE_UNAVAILABLE'})}finally{db?.close()}};
}
