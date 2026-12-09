// Trusted signed API and disposable PostgreSQL adapter; no client-selected SQL login or facts.
import {connect,readPublishedPolicies,createReferenceRepository} from '../api/postgres-reference.mjs';
import {createCalculationHandler} from '../api/service.mjs';
import {resolvePolicy} from '../domain/domain.mjs';
import {readCascadeReference} from '../bi/cascade-postgres-reference.mjs';
import {runWorkflowReference} from '../crm/workflow-worker-reference.mjs';
import {attachmentActions,executeAttachment} from './document-attachment-reference.mjs';
import {createMyNaxaObservationPort} from './my-naxa-observation.mjs';
import {applyPortalCommand} from './customer-portal.mjs';
import {applyBusinessCommand,businessView} from './business-core.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const ts=v=>lit(v)+'::timestamptz';
const json=(code,body)=>new Response(JSON.stringify(body),{status:code,headers:{'content-type':'application/json','cache-control':'no-store'}});
const forbidden=()=>({status:'FORBIDDEN'});
// Explicit read adapters to existing canonical services. The mapping functions are trusted server ports.
export function createBusinessCollectEvidencePort({roleFor}){
 if(typeof roleFor!=='function')throw Error('INVALID_REPOSITORY');
 return async(ctx,q)=>{
  const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
  if(!id(ctx.tenantId)||!id(ctx.actorId)||!id(q.productId)||!id(q.formId)||!Number.isSafeInteger(q.formVersion)||q.formVersion<1||!iso(q.periodStart)||!iso(q.periodEnd)||q.periodStart>=q.periodEnd)return {status:'FORBIDDEN'};
  const role=await roleFor(ctx,q);if(typeof role!=='string'||!/^n360_collect_[a-z0-9_]+$/.test(role))return {status:'FORBIDDEN'};
  const db=connect(role);try{await db.query("set statement_timeout='10s'");await db.query('begin isolation level repeatable read read only');
   const scope='tenant_id='+lit(ctx.tenantId)+' and actor_id='+lit(ctx.actorId)+' and product_id='+lit(q.productId);
   const granted=await db.json("select to_jsonb(exists(select 1 from naxa360_ref.collect_grant where "+scope+"))");
   if(!granted){await db.query('commit');return {status:'FORBIDDEN'}}
   const count=await db.json("select to_jsonb(count(*)::text) from naxa360_ref.collect_submission where "+scope+" and form_id="+lit(q.formId)+" and form_version="+q.formVersion+" and occurred_at>="+ts(q.periodStart)+" and occurred_at<"+ts(q.periodEnd)+" and received_at<="+ts(ctx.now));
   await db.query('commit');return count==='0'?{status:'DATA_UNAVAILABLE'}:{status:'OK',tenantId:ctx.tenantId,actorId:ctx.actorId,...q,count};
  }finally{db.close()}
 };
}
export function createBusinessOpportunityPort({roleFor}){
 if(typeof roleFor!=='function')throw Error('INVALID_REPOSITORY');
 const read=async(ctx,q)=>{
  if(![ctx.tenantId,ctx.actorId,q.prospectId,q.opportunityId].every(id))return {status:'FORBIDDEN'};
  const role=await roleFor(ctx,q);if(typeof role!=='string'||!/^n360_collect_[a-z0-9_]+$/.test(role))return {status:'FORBIDDEN'};
  const db=connect(role);try{await db.query("set statement_timeout='10s'");
   const row=await db.json("select coalesce((select jsonb_build_object('tenantId',p.tenant_id,'actorId',p.owner_id,'prospectId',p.prospect_id,'sourceEventId',p.event_id,'productId',p.product_id,'opportunityId',o.opportunity_id,'stageId',o.stage_id,'revision',o.revision) from naxa360_ref.crm_prospect p join naxa360_ref.crm_opportunity o on o.tenant_id=p.tenant_id and o.prospect_ref=p.prospect_id and o.product_id=p.product_id where p.tenant_id="+lit(ctx.tenantId)+" and p.owner_id="+lit(ctx.actorId)+" and p.prospect_id="+lit(q.prospectId)+" and o.opportunity_id="+lit(q.opportunityId)+" and exists(select 1 from naxa360_ref.crm_opportunity_grant g where g.tenant_id=o.tenant_id and g.opportunity_id=o.opportunity_id and g.actor_id=p.owner_id and g.can_transition) and exists(select 1 from naxa360_ref.collect_grant g where g.tenant_id=p.tenant_id and g.actor_id=p.owner_id and g.product_id=p.product_id)),'null'::jsonb)");
   return row?{status:'OK',...row}:{status:'FORBIDDEN'};
  }finally{db.close()}
 };
 read.snapshot=async(ctx,q)=>{
  if(![ctx.tenantId,ctx.actorId,q.productId].every(id)||q.asOf!==ctx.now)return {status:'FORBIDDEN'};
  const role=await roleFor(ctx,q);if(typeof role!=='string'||!/^n360_collect_[a-z0-9_]+$/.test(role))return {status:'FORBIDDEN'};
  const db=connect(role);try{await db.query("set statement_timeout='10s'");await db.query('begin isolation level repeatable read read only');
   const grant=await db.json("select to_jsonb(exists(select 1 from naxa360_ref.collect_grant g where g.tenant_id="+lit(ctx.tenantId)+" and g.actor_id="+lit(ctx.actorId)+" and g.product_id="+lit(q.productId)+" and g.db_login=current_user))");
   if(grant!==true){await db.query('commit');return {status:'FORBIDDEN'}}
   const rows=await db.json("select coalesce(jsonb_agg(r order by r->>'opportunityId'),'[]'::jsonb) from (select jsonb_build_object('status','OK','tenantId',p.tenant_id,'actorId',p.owner_id,'prospectId',p.prospect_id,'sourceEventId',p.event_id,'productId',p.product_id,'opportunityId',o.opportunity_id,'stageId',o.stage_id,'revision',o.revision) r from naxa360_ref.crm_prospect p join naxa360_ref.crm_opportunity o on o.tenant_id=p.tenant_id and o.prospect_ref=p.prospect_id and o.product_id=p.product_id where p.tenant_id="+lit(ctx.tenantId)+" and p.owner_id="+lit(ctx.actorId)+" and p.product_id="+lit(q.productId)+" and exists(select 1 from naxa360_ref.crm_opportunity_grant g where g.tenant_id=o.tenant_id and g.opportunity_id=o.opportunity_id and g.actor_id=p.owner_id and g.can_transition) order by o.opportunity_id limit 201) t");
   await db.query('commit');if(!Array.isArray(rows)||rows.length>200)return {status:'DATA_UNAVAILABLE'};
   return {status:'OK',tenantId:ctx.tenantId,actorId:ctx.actorId,productId:q.productId,asOf:q.asOf,consistency:'REPEATABLE_READ_SINGLE_TRANSACTION',rows};
  }finally{db.close()}
 };
 return read;
}
export function createBusinessProspectPort({roleFor}){
 if(typeof roleFor!=='function')throw Error('INVALID_REPOSITORY');
 return async(ctx,q)=>{
  if(!id(ctx.tenantId)||!id(ctx.actorId)||!id(q.prospectId))return {status:'FORBIDDEN'};
  const role=await roleFor(ctx,q);if(typeof role!=='string'||!/^n360_collect_[a-z0-9_]+$/.test(role))return {status:'FORBIDDEN'};
  const db=connect(role);try{await db.query("set statement_timeout='10s'");
   const row=await db.json("select coalesce((select jsonb_build_object('id',p.prospect_id,'tenantId',p.tenant_id,'ownerId',p.owner_id,'productId',p.product_id,'label',p.label,'sourceEventId',p.event_id) from naxa360_ref.crm_prospect p where p.tenant_id="+lit(ctx.tenantId)+" and p.owner_id="+lit(ctx.actorId)+" and p.prospect_id="+lit(q.prospectId)+" and exists(select 1 from naxa360_ref.collect_grant g where g.tenant_id=p.tenant_id and g.actor_id=p.owner_id and g.product_id=p.product_id)),'null'::jsonb)");
   return row?{status:'OK',...row}:{status:'FORBIDDEN'};
  }finally{db.close()}
 };
}
export function createBusinessCustomerPort({roleFor}){
 if(typeof roleFor!=='function')throw Error('INVALID_REPOSITORY');
 return async (ctx,q)=>{
  const role=await roleFor(ctx,q);if(typeof role!=='string'||!/^n360_work_[a-z0-9_]+$/.test(role))throw Error('FORBIDDEN');
  const db=connect(role),where='tenant_id='+lit(ctx.tenantId)+' and customer_id='+lit(q.partyId)+' and product_id='+lit(q.productId);
  try{await db.query("set statement_timeout='10s'");await db.query('begin isolation level repeatable read read only');
   const customer=await db.json("select coalesce((select customer from naxa360_ref.workflow_context where "+where+"),'null'::jsonb)");
   if(!customer){await db.query('commit');return null}
   const policies=await readPublishedPolicies(db,{tenantId:ctx.tenantId,type:'lifecycle',asOf:q.asOf});
   const rows=await db.json("select coalesce(jsonb_agg(to_jsonb(o) order by job_key),'[]'::jsonb) from naxa360_ref.workflow_outbox o where "+where);
   await db.query('commit');return {customer,policies,existing:rows.map(r=>({...r.job,status:['dead','uncertain'].includes(r.status)?'delivered':r.status}))};
  }finally{db.close()}
 };
}
export function createBusinessPreviewPort({roleFor}){
 if(typeof roleFor!=='function')throw Error('INVALID_REPOSITORY');
 return async(ctx,q)=>{
  const role=await roleFor(ctx,q);if(typeof role!=='string'||!/^n360_demo_[a-z0-9_]+$/.test(role))return {code:403};
  // Already authenticated at the outer handler; this private closure never accepts a browser token.
  const repository=createReferenceRepository({roles:{[ctx.actorId]:role},projectedFacts:true});
  const handler=createCalculationHandler({authenticate:async t=>t==='internal-reference'?{subject:ctx.actorId,tenantId:ctx.tenantId}:null,repository,clock:()=>new Date(ctx.now)});
  const response=await handler(new Request('https://reference.test/v1/tenants/'+encodeURIComponent(ctx.tenantId)+'/calculations/preview',{method:'POST',headers:{authorization:'Bearer internal-reference','content-type':'application/json'},body:JSON.stringify(q)}));
  return {code:response.status,body:await response.json()};
 };
}
// All metric previews share one canonical repository transaction and live authorization.
// Reuse the same calculation handler and preserve canonical fact references.
export function createBusinessAtomicScorePort({roleFor}){
 if(typeof roleFor!=='function')throw Error('INVALID_REPOSITORY');
 return async(ctx,d)=>{
  if(!id(ctx.actorId)||!id(ctx.tenantId)||!Array.isArray(d.catalog)||!d.catalog.length||d.catalog.length>32||d.catalog.some(m=>m.type!=='target'||m.subjectId!==ctx.actorId))return {status:'FORBIDDEN'};
  const queries=d.catalog.map(m=>({type:m.type,subjectId:m.subjectId,scope:m.scope,asOf:d.asOf}));
  const roles=[];for(const q of queries)roles.push(await roleFor(ctx,q));const role=roles[0];
  if(typeof role!=='string'||!/^n360_demo_[a-z0-9_]+$/.test(role)||roles.some(x=>x!==role))return {status:'FORBIDDEN'};
  const repository=createReferenceRepository({roles:{[ctx.actorId]:role},projectedFacts:true});
  try{return (await repository.withTransaction({actorId:ctx.actorId,tenantId:ctx.tenantId},async tx=>{
   const rows=[];
   for(let i=0;i<queries.length;i++){
    let factIds=null;
    const readOnly={...tx,facts:async(...args)=>{const data=await tx.facts(...args);factIds=data?.factIds??null;return data}};
    const handler=createCalculationHandler({authenticate:async t=>t==='internal-reference'?{subject:ctx.actorId,tenantId:ctx.tenantId}:null,repository:readOnly,clock:()=>new Date(ctx.now)});
    const response=await handler(new Request('https://reference.test/v1/tenants/'+encodeURIComponent(ctx.tenantId)+'/calculations/preview',{method:'POST',headers:{authorization:'Bearer internal-reference','content-type':'application/json'},body:JSON.stringify(queries[i])}));
    const body=await response.json();
    if(response.status===403||response.status===401)return {status:403,body:{status:'FORBIDDEN'}};
    if(response.status!==200||body.status!=='PREVIEW'||!Array.isArray(factIds)||!factIds.length)return {status:503,body:{status:'DATA_UNAVAILABLE'}};
    rows.push({metricId:d.catalog[i].id,response:{code:200,body},factIds});
   }
   return {status:200,body:{status:'OK',tenantId:ctx.tenantId,actorId:ctx.actorId,asOf:d.asOf,consistency:'SERIALIZABLE_SINGLE_TRANSACTION',rows}};
  })).body}catch{return {status:'DATA_UNAVAILABLE'}}
 };
}
export function createBusinessActivationPort({roleFor}){
 if(typeof roleFor!=='function')throw Error('INVALID_REPOSITORY');
 return async(ctx,q)=>{
  const role=await roleFor(ctx,q);if(typeof role!=='string'||!/^n360_work_config_[a-z0-9_]+$/.test(role))throw Error('FORBIDDEN');
  return runWorkflowReference({role,tenantId:ctx.tenantId,customerId:q.partyId,productId:q.productId,asOf:ctx.now,publishedPolicies:true,activation:{workspaceId:ctx.workspaceId,policyId:q.policyId,version:q.version,actorId:ctx.actorId,rules:q.rules,maxSourceAgeDays:q.maxSourceAgeDays}});
 };
}
export function createBusinessCascadePort({roleFor}){
 if(typeof roleFor!=='function')throw Error('INVALID_REPOSITORY');
 return async(ctx,q)=>{const role=await roleFor(ctx,q);if(typeof role!=='string'||!/^n360_team_[a-z0-9_]+$/.test(role))return {status:'FORBIDDEN'};
 return readCascadeReference({role,tenantId:ctx.tenantId,rootId:q.rootId,productId:q.productId,asOf:q.asOf,now:ctx.now});};
}
export function createBusinessPacePort({roleFor}){
 if(typeof roleFor!=='function')throw Error('INVALID_REPOSITORY');
 return async(ctx,q)=>{
  if(q.subjectId!==ctx.actorId)return {status:'FORBIDDEN'};
  const role=await roleFor(ctx,q);if(typeof role!=='string'||!/^n360_demo_[a-z0-9_]+$/.test(role))return {status:'FORBIDDEN'};
  const db=connect(role),scope={assignmentId:q.subjectId,productId:q.productId};
  try{await db.query("set statement_timeout='10s'");await db.query('begin isolation level repeatable read read only');
   const finish=async r=>{await db.query('commit');return r};
   const grants=await db.json("select to_json(count(distinct scope)=2) from naxa360_ref.subject_grant where tenant_id="+lit(ctx.tenantId)+" and db_login=current_user and subject_id="+lit(q.subjectId)+" and policy_type='target' and capability='preview' and scope in ("+lit(JSON.stringify(scope))+"::jsonb,"+lit(JSON.stringify({productId:q.productId}))+"::jsonb)");
   if(!grants)return await finish({status:'FORBIDDEN'});
   const policies=await readPublishedPolicies(db,{tenantId:ctx.tenantId,type:'target',asOf:q.asOf});
   const matching=policies.filter(p=>Object.keys(p.scope).length===2&&p.scope.assignmentId===q.subjectId&&p.scope.productId===q.productId);
   const resolved=resolvePolicy(matching,{tenantId:ctx.tenantId,type:'target',scope,asOf:q.asOf});
   if(resolved.status!=='RESOLVED'||resolved.policy.payload.direction!=='higher'||resolved.policy.validFrom>q.periodStart||(resolved.policy.validTo!==null&&resolved.policy.validTo<q.calendarEnd))return await finish({status:'CONFIGURATION_REQUIRED'});
   const fact=await db.json("select naxa360_ref.project_sales("+[ctx.tenantId,q.productId,q.subjectId,q.currency].map(lit).concat([q.periodStart,q.periodEnd,q.asOf,q.knownAt].map(ts)).join(',')+")");
   return await finish(fact.status==='OK'?{status:'OK',policy:resolved.policy,fact}:{status:'DATA_UNAVAILABLE'});
  }finally{db.close()}
 };
}
// All segment roles are independently resolved before using one read-only snapshot.
export function createBusinessProjectionBatch({roleFor}){
 if(typeof roleFor!=='function')throw Error('INVALID_REPOSITORY');
 return async(ctx,queries)=>{
  if(!Array.isArray(queries)||queries.length===0||queries.length>200||queries.some(q=>q.tenantId!==ctx.tenantId))return {status:'FORBIDDEN'};
  const roles=[];for(const q of queries){const role=await roleFor(ctx,q);if(typeof role!=='string'||!/^n360_project_[a-z0-9_]+$/.test(role))return {status:'FORBIDDEN'};roles.push(role)}
  if(new Set(roles).size!==1)return {status:'FORBIDDEN'};
  const db=connect(roles[0]);try{
   await db.query("set statement_timeout='10s'");await db.query('begin isolation level repeatable read read only');
   const facts=[];
   for(const q of queries){
    const f=await db.json("select naxa360_ref.project_sales("+[q.tenantId,q.productId,q.commercialId,q.currency].map(lit).concat([q.periodStart,q.periodEnd,q.asOf,q.knownAt].map(ts)).join(',')+")");
    if(f?.status!=='OK'){await db.query('rollback');return {status:f?.status==='FORBIDDEN'?'FORBIDDEN':'DATA_UNAVAILABLE'}}
    facts.push(f);
   }
   await db.query('commit');return {status:'OK',consistency:'REPEATABLE_READ',facts};
  }catch(e){try{await db.query('rollback')}catch{}return {status:'DATA_UNAVAILABLE'}}finally{db.close()}
 };
}
export function createBusinessRepository({role,projectionRoleFor,customerContext,preview,activateWorkflow,attachmentKey,attachmentTtlSeconds,cascade,portalBilling,pace,prospect,collectEvidence,opportunity,kycEvidence,atomicScore,myNaxaObservation,myNaxaSessionFor,recurringRevenue,commissionPayments,invoiceSource,referenceSourceObservations=false}){
 if(!/^n360_business_[a-z0-9_]+$/.test(role)||typeof projectionRoleFor!=='function')throw Error('INVALID_REPOSITORY');
 if(myNaxaObservation&&myNaxaSessionFor)throw Error('INVALID_REPOSITORY');
 if(typeof referenceSourceObservations!=='boolean'||referenceSourceObservations&&[recurringRevenue,commissionPayments,invoiceSource,kycEvidence].some(x=>x!==undefined))throw Error('INVALID_REPOSITORY');
 return {async execute({tenantId,workspaceId,actorId,sessionId,now,command,portal=false}){
  const db=connect(role),where='tenant_id='+lit(tenantId)+' and workspace_id='+lit(workspaceId);
  try{
   await db.query("set statement_timeout='15s'");await db.query("set lock_timeout='10s'");await db.query('begin');
   const caps=()=>db.json("select coalesce(jsonb_agg(capability order by capability),'[]'::jsonb) from naxa360_ref.business_access where "+where+" and actor_id="+lit(actorId));
   if(portal){
    const row=await db.json("select coalesce((select to_jsonb(w) from naxa360_ref.business_workspace w where "+where+" for update),'null'::jsonb)");
    const grant=await db.json("select coalesce((select to_jsonb(g) from naxa360_ref.business_portal_access g where "+where+" and actor_id="+lit(actorId)+" and active),'null'::jsonb)");
    if(!row||!grant){await db.query('rollback');return forbidden()}
    if(command&&attachmentActions.has(command.action)){const result=await executeAttachment({db,state:row.state,ctx:{tenantId,workspaceId,actorId,now,portalPartyId:grant.party_id},command,key:attachmentKey,ttlSeconds:attachmentTtlSeconds});await db.query('commit');return result}
    let billing={status:'DATA_UNAVAILABLE'};
    if(!command||command.action==='portal-renewal-request'){if(typeof portalBilling==='function'){try{billing=await portalBilling({tenantId,workspaceId,actorId,partyId:grant.party_id,now})}catch{}}}
    const out=applyPortalCommand(row.state,{partyId:grant.party_id,actorId,now},command,billing);
    if(!command)out.result.billing=billing;
    if(out.changed)await db.query('update naxa360_ref.business_workspace set state='+lit(JSON.stringify(out.state))+'::jsonb,revision=revision+1 where '+where);
    await db.query('commit');return out.result;
   }
   let capabilities=await caps();if(!capabilities.length){await db.query('rollback');return forbidden()}
   const row=await db.json("select coalesce((select to_jsonb(w) from naxa360_ref.business_workspace w where "+where+" for update),'null'::jsonb)");
   capabilities=await caps();if(!row||!capabilities.length){await db.query('rollback');return forbidden()}
   const objectGrants=row.access_mode==='scoped'?await db.json("select coalesce(jsonb_agg(jsonb_build_object('partyId',party_id,'capability',capability)),'[]'::jsonb) from naxa360_ref.business_object_grant where "+where+" and actor_id="+lit(actorId)):[];
   const eligibleOwners=row.access_mode==='scoped'&&(capabilities.includes('portfolio-admin')||capabilities.includes('crm'))?await db.json("select coalesce(jsonb_agg(actor_id order by actor_id),'[]'::jsonb) from naxa360_ref.business_access where "+where+" and capability='crm'"):[];
   const eligibleLearners=capabilities.some(x=>['config-author','config-approve','coaching-admin','commercial','supervisor','manager','director'].includes(x))?await db.json("select coalesce(jsonb_agg(jsonb_build_object('actorId',actor_id,'profile',capability) order by actor_id,capability),'[]'::jsonb) from naxa360_ref.business_access where "+where+" and capability in ('commercial','supervisor','manager','director')"):[];
   const ctx={tenantId,workspaceId,actorId,now,capabilities,accessMode:row.access_mode,objectGrants,eligibleOwners,eligibleLearners};
   if(command&&attachmentActions.has(command.action)){const result=await executeAttachment({db,state:row.state,ctx,command,key:attachmentKey,ttlSeconds:attachmentTtlSeconds});await db.query('commit');return result}
   const project=async (context,q)=>{
    // Scope-specific grant must be resolved by trusted server; no default broad projection role.
    const portRole=await projectionRoleFor(context,q);if(typeof portRole!=='string'||!/^n360_project_[a-z0-9_]+$/.test(portRole))throw Error('FORBIDDEN');
    const p=connect(portRole);try{await p.query("set statement_timeout='10s'");
     return await p.json("select naxa360_ref.project_sales("+[q.tenantId,q.productId,q.commercialId,q.currency].map(lit).concat([q.periodStart,q.periodEnd,q.asOf,q.knownAt].map(ts)).join(',')+")");
    }finally{p.close()}
   };
   const provisionCohort=async(context,proposal)=>{
    const k=proposal.candidate;
    if(k.tenantId!==tenantId||context.actorId!==actorId||proposal.reviewedBy!==actorId)throw Error('FORBIDDEN');
    const values=[tenantId,k.rootId,k.productId].map(lit).concat(ts(k.asOf),'1',lit(JSON.stringify(k.nodes))+'::jsonb',lit(JSON.stringify(k.assignments))+'::jsonb',lit(k.currency),ts(k.periodStart),ts(k.periodEnd),ts(k.knownAt),lit(k.metric));
    const inserted=await db.json('with x as (insert into naxa360_ref.team_cohort(tenant_id,root_id,product_id,as_of,version,nodes,assignments,currency,period_start,period_end,known_at,metric) values('+values.join(',')+') on conflict do nothing returning 1) select to_json(count(*)=1) from x');
    if(!inserted)throw Error('ALREADY_EXISTS');
    await db.query('insert into naxa360_ref.business_cohort_claim(tenant_id,workspace_id,proposal_id,root_id,product_id,as_of,approved_by,provisioned_at,policy_id,policy_version) values('+[tenantId,workspaceId,proposal.id,k.rootId,k.productId].map(lit).concat(ts(k.asOf),lit(actorId),ts(now),lit(proposal.policyId),proposal.version).join(',')+')');
    return {status:'PROVISIONED_REFERENCE'};
   };
   // Persistent mappings are administered independently; the runtime cannot write them.
   // Upstream session resolver is bound to the authenticated NAXA 360 session, never a browser mapping.
   const observationPort=typeof myNaxaSessionFor==='function'&&id(sessionId)?createMyNaxaObservationPort({
    bindingFor:async(c,q)=>{
     const found=await db.json("select coalesce((select jsonb_build_object('tenantId',tenant_id,'workspaceId',workspace_id,'actorId',actor_id,'partyId',party_id,'productId',product_id,'source',source,'appId',app_id::text,'nativeRecordId',native_record_id,'nativeActorId',native_actor_id::text) from naxa360_ref.business_my_naxa_binding where "+where+" and actor_id="+lit(actorId)+" and party_id="+lit(q.partyId)+" and product_id="+lit(q.productId)+" and source="+lit(q.source)+" and revoked_at is null and valid_from<="+ts(now)+" and valid_until>"+ts(now)+"),'null'::jsonb)");
     return found;
    },
    sessionFor:async(c)=>{
     const upstream=await myNaxaSessionFor({tenantId,workspaceId,actorId,sessionId,now});
     if(!upstream||upstream.sessionId!==sessionId||upstream.workspaceId!==workspaceId)return null;
     return upstream;
    }
   }):myNaxaObservation;
   // Opt-in disposable reference adapter, never a fallback for a configured native source.
   const sourcePort=(kind,injected)=>referenceSourceObservations?async(context,q)=>{
    if(context.tenantId!==tenantId||context.workspaceId!==workspaceId||context.actorId!==actorId||row.access_mode!=='scoped')return forbidden();
    return await db.json("select coalesce((select payload from naxa360_ref.business_source_observation where "+where+" and actor_id="+lit(actorId)+" and source_kind="+lit(kind)+" and query="+lit(JSON.stringify(q))+"::jsonb and revoked_at is null and valid_from<="+ts(now)+" and valid_until>"+ts(now)+"),jsonb_build_object('status','DATA_UNAVAILABLE'))");
   }:injected;
   const out=command?await applyBusinessCommand(row.state,ctx,command,{project,projectBatch:createBusinessProjectionBatch({roleFor:projectionRoleFor}),provisionCohort,customerContext,preview,activateWorkflow,cascade,pace,prospect,collectEvidence,opportunity,kycEvidence:sourcePort('kyc',kycEvidence),atomicScore,recurringRevenue:sourcePort('recurring',recurringRevenue),commissionPayments:sourcePort('commission',commissionPayments),invoiceSource:sourcePort('invoice',invoiceSource),myNaxaObservation:observationPort,attachmentManifest:async(_ctx,doc)=>db.json("select coalesce(jsonb_agg(jsonb_build_object('attachmentId',attachment_id,'filename',filename,'digest',digest,'size',octet_length(content)) order by attachment_id),'[]'::jsonb) from naxa360_ref.business_attachment where "+where+" and document_id="+lit(doc.id)+" and document_version="+doc.version)}):{changed:false,result:{status:'OK',...businessView(row.state,ctx)}};
   if(out.changed&&command.action==='commission-estimate'){
    const item=out.state.commissions.find(x=>x.id===out.result.id),e=item.estimate;
    const inserted=await db.json("with claim as (insert into naxa360_ref.business_commission_claim(tenant_id,workspace_id,commission_id,commercial_id,product_id,currency,period) values("+[tenantId,workspaceId,item.id,item.commercialId,item.productId,e.currency].map(lit).concat("tstzrange("+ts(e.periodStart)+","+ts(e.periodEnd)+",'[)')").join(',')+") on conflict do nothing returning 1) select to_json(count(*)=1) from claim");
    if(!inserted)throw Error('PERIOD_ALREADY_ESTIMATED');
   }
   if(out.changed)await db.query('update naxa360_ref.business_workspace set state='+lit(JSON.stringify(out.state))+'::jsonb,revision=revision+1 where '+where);
   await db.query('commit');return out.result;
  }catch(e){try{await db.query('rollback')}catch{}throw e}finally{db.close()}
 }};
}
export function createBusinessHandler({authenticate,repository,clock=()=>new Date()}){
 if(typeof authenticate!=='function'||typeof repository?.execute!=='function'||typeof clock!=='function')throw Error('INVALID_SERVER_PORTS');
 return async req=>{try{
  const u=new URL(req.url),m=/^\/v1\/tenants\/([^/]+)\/(business|portal)\/([^/]+)$/.exec(u.pathname);
  if(!m||u.search||![m[1],m[3]].every(id))return json(404,{status:'NOT_FOUND'});
  if(!['GET','POST'].includes(req.method))return json(405,{status:'METHOD_NOT_ALLOWED'});
  const bearer=/^Bearer ([^\s,]+)$/.exec(req.headers.get('authorization')||'');
  const p=bearer&&bearer[1].length<=8192?await authenticate(bearer[1]):null;
  if(!p||!id(p.subject)||!id(p.tenantId))return json(401,{status:'UNAUTHENTICATED'});
  const [,tenantId,route,workspaceId]=m;if(p.tenantId!==tenantId)return json(403,forbidden());
  let command=null;
  if(req.method==='POST'){
   if((req.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json(415,{status:'UNSUPPORTED_MEDIA_TYPE'});
   const reader=req.body?.getReader();if(!reader)return json(400,{status:'INVALID_INPUT'});
   let size=0;const parts=[];while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>262144){await reader.cancel();return json(413,{status:'PAYLOAD_TOO_LARGE'})}parts.push(part.value)}
   try{command=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)))}catch{return json(400,{status:'INVALID_INPUT'})}
   if(!command||typeof command!=='object'||Array.isArray(command))return json(400,{status:'INVALID_INPUT'});
  }
  const r=await repository.execute({tenantId,workspaceId,actorId:p.subject,sessionId:p.sessionId,now:clock().toISOString(),command,portal:route==='portal'});
  return json(r.status==='FORBIDDEN'?403:200,r);
 }catch(e){
  const status=e.message;
  const code=['FORBIDDEN','SELF_APPROVAL'].includes(status)?403:['NOT_FOUND'].includes(status)?404:['STALE_REVISION','ALREADY_EXISTS','ALREADY_PUBLISHED','ALREADY_ISSUED','IDEMPOTENCY_CONFLICT','DUPLICATE_SOURCE','PERIOD_ALREADY_ESTIMATED','TICKET_CLOSED','INVALID_TRANSITION','PUBLICATION_CONFLICT','PARTY_MERGED','MERGE_CHAIN','MERGE_KIND_MISMATCH','ALREADY_ASSIGNED','ALREADY_ESCALATED','SLA_NOT_BREACHED','WORKFLOW_BINDING_CONFLICT','PORTFOLIO_GROUP_LOCKED','ALREADY_ALLOCATED'].includes(status)?409:['CONFIGURATION_REQUIRED','DATA_UNAVAILABLE','INVALID_INPUT','INVALID_CONFIGURATION','INVALID_COMMISSION_CONFIGURATION','INVALID_COMMISSION_BANDS','INVALID_CALENDAR','CALENDAR_COVERAGE_REQUIRED','INVALID_ALLOCATION_CONFIGURATION','ALLOCATION_SCOPE_MISMATCH','INVALID_ATTACHMENT','INVALID_REPORT_SLOT'].includes(status)?422:503;
  return json(code,{status:code===503?'SERVICE_UNAVAILABLE':status});
 }};
}
