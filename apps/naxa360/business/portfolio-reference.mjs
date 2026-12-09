// CRM-01/ORG-06 reference scoped workspace. The server supplies mode, grants and eligible actors.
// Workspace mode retains the old explicitly broad authorization contract; scoped mode fails closed.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const need=(x,e='FORBIDDEN')=>{if(!x)throw Error(e)};
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
function effectiveDelegation(s,ctx,x,p){
 const policy=s.policies.find(q=>q.id===x.policyId&&q.kind==='portfolio-delegation'&&q.version===x.version&&q.status==='published');
 return !!policy&&!s.policies.some(q=>q.id===policy.id&&q.kind===policy.kind&&q.status==='published'&&q.version>policy.version)&&!x.revokedAt&&x.start<=ctx.now&&ctx.now<x.end&&p?.ownerId===x.ownerId&&p.revision===x.portfolioRevision&&Array.isArray(ctx.eligibleOwners)&&ctx.eligibleOwners.includes(x.ownerId)&&ctx.eligibleOwners.includes(x.delegateId)&&!(s.partyLinks??[]).some(l=>l.status==='active'&&(l.sourceId===x.partyId||l.targetId===x.partyId));
}
export function delegationView(s,ctx){
 if(ctx.accessMode!=='scoped'||!ctx.capabilities.includes('crm'))return [];
 return (s.portfolioDelegations??[]).filter(x=>x.ownerId===ctx.actorId||x.delegateId===ctx.actorId&&effectiveDelegation(s,ctx,x,(s.portfolio??[]).find(p=>p.partyId===x.partyId))).map(x=>({...x,effective:effectiveDelegation(s,ctx,x,(s.portfolio??[]).find(p=>p.partyId===x.partyId))}));
}
export function checkDelegationOwner(s,ctx,d){
 const p=(s.portfolio??[]).find(x=>x.partyId===d.partyId);
 need(ctx.accessMode==='scoped'&&p?.ownerId===ctx.actorId&&ctx.capabilities.includes('crm')&&Array.isArray(ctx.eligibleOwners)&&ctx.eligibleOwners.includes(ctx.actorId));return p;
}
export function delegationCommand(s,ctx,a,d,policy){
 const p=checkDelegationOwner(s,ctx,d),rows=s.portfolioDelegations??=[];
 if(a==='delegation-create'){
  need(exact(d,['id','partyId','policyId','version','delegateId','start','end','expectedPortfolioRevision','reason'])&&id(d.id)&&id(d.delegateId)&&d.delegateId!==ctx.actorId&&iso(d.start)&&iso(d.end)&&d.start>=ctx.now&&d.start<d.end&&Date.parse(d.end)-Date.parse(d.start)<=policy.value.maxDays*86400000&&typeof d.reason==='string'&&d.reason.trim()&&d.reason.length<=500,'INVALID_INPUT');
  need(p.revision===d.expectedPortfolioRevision,'STALE_REVISION');need(ctx.eligibleOwners.includes(d.delegateId));
  need(!(s.partyLinks??[]).some(l=>l.status==='active'&&(l.sourceId===d.partyId||l.targetId===d.partyId)),'PORTFOLIO_GROUP_LOCKED');
  need(!rows.some(x=>x.id===d.id||x.partyId===d.partyId&&x.delegateId===d.delegateId&&x.portfolioRevision===p.revision&&!x.revokedAt&&x.start<d.end&&d.start<x.end),'ALREADY_EXISTS');
  rows.push({...d,ownerId:ctx.actorId,portfolioRevision:p.revision,createdAt:ctx.now,revokedAt:null});return {status:'CREATED',id:d.id};
 }
 need(exact(d,['id','partyId','reason'])&&id(d.id)&&typeof d.reason==='string'&&d.reason.trim()&&d.reason.length<=500,'INVALID_INPUT');
 const row=rows.find(x=>x.id===d.id&&x.partyId===d.partyId&&x.ownerId===ctx.actorId);need(row,'NOT_FOUND');need(!row.revokedAt,'INVALID_TRANSITION');row.revokedAt=ctx.now;row.revokedBy=ctx.actorId;row.revokeReason=d.reason;return {status:'UPDATED',id:d.id};
}
export const partyAccess=(s,ctx,partyId,cap)=>{
 if(!s.parties.some(p=>p.id===partyId))return false;
 if(ctx.accessMode==='workspace'||ctx.accessMode===undefined)return true;
 if(ctx.accessMode!=='scoped')return false;
 if(cap==='crm'&&ctx.capabilities.includes('portfolio-admin'))return true;
 const p=(s.portfolio??[]).find(x=>x.partyId===partyId);
 if(cap==='crm'&&(p?.ownerId===ctx.actorId||p?.sharedWith.includes(ctx.actorId)))return true;
 if(cap==='crm'&&ctx.capabilities.includes('crm')&&(s.portfolioDelegations??[]).some(x=>x.partyId===partyId&&x.delegateId===ctx.actorId&&effectiveDelegation(s,ctx,x,p)))return true;
 return Array.isArray(ctx.objectGrants)&&ctx.objectGrants.some(x=>x.partyId===partyId&&x.capability===cap);
};
export function assertPartyAccess(s,ctx,partyId,cap){
 need(id(partyId)&&partyAccess(s,ctx,partyId,cap));
}
export function changePortfolio(s,ctx,d,action){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('portfolio-admin'));
 need(exact(d,['partyId','expectedRevision','actorId','reason'])&&id(d.partyId)&&id(d.actorId)&&Number.isSafeInteger(d.expectedRevision)&&d.expectedRevision>=0&&typeof d.reason==='string'&&d.reason.trim()&&d.reason.length<=500,'INVALID_INPUT');
 need(s.parties.some(p=>p.id===d.partyId),'NOT_FOUND');
 need(!(s.partyLinks??[]).some(x=>x.status==='active'&&(x.sourceId===d.partyId||x.targetId===d.partyId)),'PORTFOLIO_GROUP_LOCKED');
 const rows=s.portfolio??=[];let p=rows.find(x=>x.partyId===d.partyId);
 need((p?.revision??0)===d.expectedRevision,'STALE_REVISION');
 if(!p){need(action==='portfolio-transfer','CONFIGURATION_REQUIRED');p={partyId:d.partyId,ownerId:null,sharedWith:[],revision:0,history:[]};rows.push(p)}
 const before={ownerId:p.ownerId,sharedWith:[...p.sharedWith]};
 if(action==='portfolio-transfer'||action==='portfolio-share'){
  need(Array.isArray(ctx.eligibleOwners)&&ctx.eligibleOwners.includes(d.actorId),'FORBIDDEN');
 }
 if(action==='portfolio-transfer'){need(p.ownerId!==d.actorId,'INVALID_TRANSITION');p.ownerId=d.actorId;p.sharedWith=[];}
 else if(action==='portfolio-share'){need(p.ownerId!==null&&p.ownerId!==d.actorId&&!p.sharedWith.includes(d.actorId),'INVALID_TRANSITION');p.sharedWith.push(d.actorId);p.sharedWith.sort();}
 else if(action==='portfolio-revoke'){need(p.sharedWith.includes(d.actorId),'INVALID_TRANSITION');p.sharedWith=p.sharedWith.filter(x=>x!==d.actorId);}
 else throw Error('INVALID_INPUT');
 p.revision++;p.history.push({action,by:ctx.actorId,at:ctx.now,reason:d.reason,before,after:{ownerId:p.ownerId,sharedWith:[...p.sharedWith]},revision:p.revision});
 return {status:'UPDATED',id:d.partyId,revision:p.revision};
}
export function checkObjectCommand(s,ctx,a,d,cap){
 if(ctx.accessMode!=='scoped')return;
 const verify=(id,capability=cap)=>assertPartyAccess(s,ctx,id,capability);
 if(a==='party-create'){if(s.parties.some(x=>x.id===d.id))verify(d.id,'crm');return;}
 if(a.startsWith('portfolio-')){need(ctx.capabilities.includes('portfolio-admin'));return;}
 if(a==='party-merge'||a==='party-restore'){need(ctx.capabilities.includes('portfolio-admin'));if(a==='party-merge'){verify(d.sourceId,'crm');verify(d.targetId,'crm');}return;}
 if(a==='invoice-source-read'||a==='kyc-source-recheck'||a==='interaction-record'||a==='interaction-timeline'||a==='duplicate-candidates'||a==='territory-response'||a==='tax-quote-preview'||a==='tax-quote-create'||a==='opportunity-detail-read'||a==='opportunity-detail-save'||a==='site-save'||a==='relation-save'||a==='discount-request'||a==='discount-decide'||a==='appointment-create'||a==='appointment-update'||a==='kyc-submit'||a==='kyc-review'||a==='catalogue-quote'||a==='marketing-consent'||a==='marketing-stage'||a==='health-enriched-read'||a==='integration-prospect-check'||a==='decision-brief'||a==='qualification-native'||a==='segment-suggested'||a==='onboarding-start'||a==='onboarding-update'||a==='health-read'||a==='satisfaction-consent'||a==='satisfaction-record'||a==='retention-task'||a==='qualification-record'||a==='segment-set'||a==='task-create'||a==='task-update'||a==='party-timeline'||a==='contact-create'||a==='party-note'||a==='ticket-create'||a==='document-draft'||a==='workflow-simulate'||a==='workflow-activate'){verify(d.partyId);return;}
 if(a.startsWith('ticket-')){verify(s.tickets.find(x=>x.id===d.id)?.partyId);return;}
 if(a==='document-disposition'){verify(s.documents.find(x=>x.id===d.id&&x.version===d.documentVersion)?.partyId);return;}
 if(a==='document-issue'||a==='document-decision'){verify(s.documents.find(x=>x.id===d.id&&x.version===d.version)?.partyId);return;}
}
