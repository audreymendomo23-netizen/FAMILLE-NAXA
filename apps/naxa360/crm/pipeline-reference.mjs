// CRM pipeline transition reference. Server supplies published config and verified authorization.
// An opportunity change is never a payment or a confirmed-sale event.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
export function transitionOpportunity({tenantId,opportunity,policy,actorId,allowedOpportunityIds,request,asOf}){
 if(!id(tenantId)||!id(actorId)||!date(asOf)||!opportunity||opportunity.tenantId!==tenantId||!id(opportunity.id)||!id(opportunity.productId)||!id(opportunity.stageId)||!Number.isSafeInteger(opportunity.revision)||opportunity.revision<1||!Array.isArray(allowedOpportunityIds))throw Error('INVALID_CONTEXT');
 if(!allowedOpportunityIds.includes(opportunity.id))return {status:'FORBIDDEN'};
 if(!policy)return {status:'CONFIGURATION_REQUIRED'};
 if(policy.tenantId!==tenantId||policy.productId!==opportunity.productId||!id(policy.policyId)||!Number.isSafeInteger(policy.version)||policy.version<1||policy.status!=='published'||!date(policy.validFrom)||policy.validFrom>asOf||(policy.validTo!==null&&(!date(policy.validTo)||policy.validTo<=asOf))||!Array.isArray(policy.stages)||!Array.isArray(policy.transitions))throw Error('INVALID_PIPELINE_POLICY');
 const stages=new Map();
 for(const s of policy.stages){if(!s||!id(s.id)||stages.has(s.id)||typeof s.terminal!=='boolean')throw Error('INVALID_PIPELINE_STAGE');stages.set(s.id,s);}
 const edges=new Map();
 for(const e of policy.transitions){const k=JSON.stringify([e?.from,e?.to]);if(!e||!stages.has(e.from)||!stages.has(e.to)||e.from===e.to||stages.get(e.from).terminal||edges.has(k)||typeof e.requiresReason!=='boolean')throw Error('INVALID_PIPELINE_TRANSITION');edges.set(k,e);}
 if(!stages.has(opportunity.stageId))return {status:'CONFIGURATION_REQUIRED'};
 if(!request||Object.keys(request).length!==4||!id(request.requestId)||!id(request.toStageId)||!Number.isSafeInteger(request.expectedRevision)||!(request.reason===null||typeof request.reason==='string'&&request.reason.trim().length>0&&request.reason.length<=500))throw Error('INVALID_TRANSITION_REQUEST');
 if(request.expectedRevision!==opportunity.revision)return {status:'CONFLICT'};
 const edge=edges.get(JSON.stringify([opportunity.stageId,request.toStageId]));
 if(!edge)return {status:'TRANSITION_NOT_ALLOWED'};
 if(edge.requiresReason&&!request.reason)return {status:'REASON_REQUIRED'};
 if(opportunity.revision===Number.MAX_SAFE_INTEGER)throw Error('REVISION_OVERFLOW');
 return {status:'PLANNED',next:{...opportunity,stageId:request.toStageId,revision:opportunity.revision+1},event:{eventType:'opportunity.stage_changed',tenantId,opportunityId:opportunity.id,actorId,requestId:request.requestId,previousStageId:opportunity.stageId,nextStageId:request.toStageId,previousRevision:opportunity.revision,policyId:policy.policyId,policyVersion:policy.version,reason:request.reason,occurredAt:asOf}};
}
