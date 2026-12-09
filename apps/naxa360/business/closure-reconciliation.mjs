// Governed omnichannel activity and commission reconciliation: separate declarations from native evidence.
import {activeParty} from './business-extension.mjs';
import {partyAccess} from './portfolio-reference.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const money=x=>typeof x==='string'&&/^(0|[1-9]\d{0,29})$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
export const interactionKinds=['interaction-catalogue'];
export function validateInteractions(kind,v){
 need(kind==='interaction-catalogue'&&exact(v,['channels','outcomes'])&&[v.channels,v.outcomes].every(rows=>Array.isArray(rows)&&rows.length>0&&rows.length<=32));
 for(const rows of [v.channels,v.outcomes])need(rows.every(x=>exact(x,['id','label'])&&id(x.id)&&txt(x.label,100))&&new Set(rows.map(x=>x.id)).size===rows.length);
}
export function recordInteraction(s,ctx,d,p){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('crm')&&partyAccess(s,ctx,d.partyId,'crm'),'FORBIDDEN');
 need(exact(d,['id','partyId','policyId','version','channelId','outcomeId','direction','occurredAt','evidenceRef','summary'])&&[d.id,d.partyId,d.channelId,d.outcomeId,d.evidenceRef].every(id)&&['inbound','outbound'].includes(d.direction)&&iso(d.occurredAt)&&d.occurredAt<=ctx.now&&txt(d.summary,1000));
 activeParty(s,d.partyId);
 need(p.value.channels.some(x=>x.id===d.channelId)&&p.value.outcomes.some(x=>x.id===d.outcomeId),'CONFIGURATION_REQUIRED');
 const rows=s.crmInteractions??=[];need(!rows.some(x=>x.id===d.id||x.partyId===d.partyId&&x.channelId===d.channelId&&x.evidenceRef===d.evidenceRef),'ALREADY_EXISTS');
 rows.push({...d,recordedAt:ctx.now,actorId:ctx.actorId,classification:'DECLARED_INTERACTION_NOT_PROVIDER_DELIVERY'});return {status:'RECORDED',id:d.id};
}
export function interactionTimeline(s,ctx,d){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('crm')&&partyAccess(s,ctx,d.partyId,'crm'),'FORBIDDEN');
 need(exact(d,['partyId','channelId','from','until','afterId','limit'])&&id(d.partyId)&&(d.channelId===null||id(d.channelId))&&iso(d.from)&&iso(d.until)&&d.from<d.until&&d.until<=ctx.now&&(d.afterId===null||id(d.afterId))&&uint(d.limit)&&d.limit>0&&d.limit<=100);
 activeParty(s,d.partyId);
 const rows=(s.crmInteractions??[]).filter(x=>x.partyId===d.partyId&&(d.channelId===null||x.channelId===d.channelId)&&x.occurredAt>=d.from&&x.occurredAt<d.until&&(d.afterId===null||x.id>d.afterId)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 return {status:'OK',classification:'DECLARED_OMNICHANNEL_HISTORY',items:rows.slice(0,d.limit).map(({id,channelId,outcomeId,direction,occurredAt,summary,classification})=>({id,channelId,outcomeId,direction,occurredAt,summary,classification})),nextAfterId:rows.length>d.limit?rows[d.limit-1].id:null};
}
export async function reconcileCommission(s,ctx,d,read){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('finance-estimate'),'FORBIDDEN');
 need(exact(d,['id','asOf','knownAt'])&&id(d.id)&&iso(d.asOf)&&iso(d.knownAt)&&d.asOf<=d.knownAt&&d.knownAt<=ctx.now);
 const item=s.commissions.find(x=>x.id===d.id);need(item&&item.status==='validated'&&!item.pendingAdjustment,'CONFIGURATION_REQUIRED');
 const e=item.estimate;need(e.periodEnd<=d.asOf&&e.knownAt<=d.knownAt,'CONFIGURATION_REQUIRED');
 if(typeof read!=='function')return {status:'DATA_UNAVAILABLE'};
 const q={commissionId:item.id,commercialId:item.commercialId,productId:item.productId,currency:e.currency,coverageId:e.coverageId,asOf:d.asOf,knownAt:d.knownAt};
 let r;try{r=await read(ctx,q)}catch{return {status:'DATA_UNAVAILABLE'}}
 if(r?.status==='FORBIDDEN')return {status:'FORBIDDEN'};
 if(!exact(r,['status','tenantId','workspaceId','actorId',...Object.keys(q),'complete','sourceCoverageId','payments'])||r.status!=='OK'||r.tenantId!==ctx.tenantId||r.workspaceId!==ctx.workspaceId||r.actorId!==ctx.actorId||Object.entries(q).some(([k,v])=>r[k]!==v)||r.complete!==true||!id(r.sourceCoverageId)||!Array.isArray(r.payments)||r.payments.length>1000)return {status:'DATA_UNAVAILABLE'};
 let paid=0n;const seen=new Set();for(const x of r.payments){
  if(!exact(x,['referenceId','amountMinor','occurredAt','verifiedAt','status'])||!id(x.referenceId)||seen.has(x.referenceId)||!money(x.amountMinor)||!iso(x.occurredAt)||!iso(x.verifiedAt)||x.occurredAt>d.asOf||x.verifiedAt<x.occurredAt||x.verifiedAt>d.knownAt||x.status!=='CONFIRMED_NET_PAYMENT')return {status:'DATA_UNAVAILABLE'};
  seen.add(x.referenceId);paid+=BigInt(x.amountMinor);
 }
 const due=BigInt(e.estimatedMinor),delta=due-paid;
 return {status:'OK',classification:'SOURCE_RECONCILIATION_READ_ONLY',commissionId:item.id,currency:e.currency,validatedMinor:due.toString(),paidMinor:paid.toString(),differenceMinor:delta.toString(),reconciliation:delta===0n?'MATCHED':delta>0n?'UNDERPAID':'OVERPAID',estimateCoverageId:e.coverageId,sourceCoverageId:r.sourceCoverageId,paymentCount:seen.size};
}
