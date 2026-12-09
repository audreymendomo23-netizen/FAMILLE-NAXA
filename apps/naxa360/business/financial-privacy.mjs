// Configured quote tax estimate and governed privacy request disposition.
// No assertion of legal tax rate, official invoice, legal compliance or actual erasure.
import {localPortalCopy} from './privacy-export.mjs';
import {roundRatio} from '../domain/domain.mjs';
import {activeParty} from './business-extension.mjs';
import {partyAccess} from './portfolio-reference.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const txt=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
export const financialPrivacyKinds=['quote-tax'];
export function validateFinancialPrivacy(kind,v){
 need(kind==='quote-tax'&&exact(v,['catalogueId','catalogueVersion','rates'])&&id(v.catalogueId)&&uint(v.catalogueVersion)&&v.catalogueVersion>0&&Array.isArray(v.rates)&&v.rates.length>=1&&v.rates.length<=100);
 const seen=new Set();for(const x of v.rates){need(exact(x,['itemId','rateBps','label'])&&id(x.itemId)&&!seen.has(x.itemId)&&uint(x.rateBps)&&x.rateBps<=10000&&txt(x.label,80));seen.add(x.itemId)}
}
export function taxQuote(s,ctx,d,p,c,total,create){
 const keys=['partyId','policyId','version','items'];if(create)keys.push('id','title');
 need(exact(d,keys)&&Array.isArray(d.items)&&d.items.length>=1&&d.items.length<=50&&(!create||id(d.id)&&txt(d.title,200)));activeParty(s,d.partyId);
 need(c.id===p.value.catalogueId&&c.version===p.value.catalogueVersion,'CONFIGURATION_REQUIRED');
 const seen=new Set(),lines=[],breakdown=[];let net=0n,tax=0n;
 for(const q of d.items){
  need(exact(q,['itemId','quantity'])&&id(q.itemId)&&uint(q.quantity)&&q.quantity>0&&!seen.has(q.itemId));seen.add(q.itemId);
  const item=c.value.items.find(x=>x.id===q.itemId&&x.active),rate=p.value.rates.find(x=>x.itemId===q.itemId);need(item&&rate,'CONFIGURATION_REQUIRED');
  const basis=BigInt(item.unitMinor)*BigInt(q.quantity),amount=roundRatio(basis*BigInt(rate.rateBps),10000n,'half_up');need(amount.toString().length<=40,'INVALID_INPUT');
  net+=basis;tax+=amount;lines.push({label:item.label,quantity:q.quantity,unitMinor:item.unitMinor});
  if(amount>0n)lines.push({label:rate.label+' — '+item.label.slice(0,110),quantity:1,unitMinor:amount.toString()});
  breakdown.push({itemId:item.id,netMinor:basis.toString(),rateBps:rate.rateBps,taxMinor:amount.toString()});
 }
 const gross=total(lines);need(gross===(net+tax).toString(),'INVALID_INPUT');
 const result={status:create?'DRAFT':'OK',classification:'CONFIGURED_TAX_ESTIMATE_NOT_OFFICIAL_INVOICE',currency:c.value.currency,netMinor:net.toString(),taxMinor:tax.toString(),totalMinor:gross,breakdown,policyId:p.id,policyVersion:p.version,configurationStatus:p.status,catalogueId:c.id,catalogueVersion:c.version};
 if(create){need(p.status==='published','CONFIGURATION_REQUIRED');need(!s.documents.some(x=>x.id===d.id),'ALREADY_EXISTS');s.documents.push({id:d.id,partyId:d.partyId,kind:'quote',version:1,title:d.title,currency:c.value.currency,lines,totalMinor:gross,status:'draft',createdAt:ctx.now,createdBy:ctx.actorId,catalogueRef:{id:c.id,version:c.version,items:d.items},taxEstimate:result});return {...result,id:d.id,version:1}}
 return result;
}
function privacyAccess(s,ctx,partyId,cap){
 return ctx.accessMode==='scoped'&&ctx.capabilities.includes(cap)&&partyAccess(s,ctx,partyId,cap)&&!((s.partyLinks??[]).some(x=>x.sourceId===partyId&&x.status==='active'));
}
export function checkPrivacyAccess(s,ctx,a,d){
 const cap=['privacy-propose','privacy-prepare-export'].includes(a)?'support':'privacy-review';
 need(privacyAccess(s,ctx,d.partyId,cap),'FORBIDDEN');
 const row=(s.portalRequests??[]).find(x=>x.partyId===d.partyId&&x.id===d.id&&x.kind==='privacy');need(row,'FORBIDDEN');return row;
}
export function privacyView(s,ctx){
 return (s.portalRequests??[]).filter(x=>x.kind==='privacy'&&(privacyAccess(s,ctx,x.partyId,'support')||privacyAccess(s,ctx,x.partyId,'privacy-review'))).map(x=>({id:x.id,partyId:x.partyId,category:x.category,status:x.status,createdAt:x.createdAt,revision:x.privacyRevision??0,proposal:x.privacyProposal??null,review:x.privacyReview??null}));
}
export function privacyCommand(s,ctx,a,d){
 const row=checkPrivacyAccess(s,ctx,a,d);need(row.status==='open','INVALID_TRANSITION');need(uint(d.expectedRevision)&&d.expectedRevision<Number.MAX_SAFE_INTEGER&&(row.privacyRevision??0)===d.expectedRevision,'STALE_REVISION');
 if(a==='privacy-prepare-export'){
  need(exact(d,['partyId','id','expectedRevision'])&&['access','portability'].includes(row.category));
  need(!row.privacyProposal||row.privacyProposal.status==='returned','INVALID_TRANSITION');
  const copy=localPortalCopy(s,d.partyId);
  (row.privacyHistory??=[]).push({action:'prepare-local-export',at:ctx.now,actorId:ctx.actorId,previous:row.privacyProposal??null});
  row.privacyProposal={status:'pending',outcome:'fulfilled',evidenceRef:copy.digest,customerMessage:'Une copie limitée aux données visibles dans votre espace client a été préparée. Les autres données nécessitent un traitement distinct.',by:ctx.actorId,at:ctx.now,classification:'LOCAL_PORTAL_EXPORT_PREPARED',exportDigest:copy.digest};
 }else if(a==='privacy-propose'){
  need(exact(d,['partyId','id','expectedRevision','outcome','evidenceRef','customerMessage'])&&['fulfilled','refused'].includes(d.outcome)&&id(d.evidenceRef)&&txt(d.customerMessage,2000));
  need(!row.privacyProposal||row.privacyProposal.status==='returned','INVALID_TRANSITION');
  (row.privacyHistory??=[]).push({action:'propose',at:ctx.now,actorId:ctx.actorId,previous:row.privacyProposal??null});
  row.privacyProposal={status:'pending',outcome:d.outcome,evidenceRef:d.evidenceRef,customerMessage:d.customerMessage,by:ctx.actorId,at:ctx.now,classification:'DECLARED_EXTERNAL_HANDLING'};
 }else{
  need(exact(d,['partyId','id','expectedRevision','decision','reason'])&&['accept','return'].includes(d.decision)&&txt(d.reason,500));
  const p=row.privacyProposal;need(p?.status==='pending','INVALID_TRANSITION');need(p.by!==ctx.actorId,'SELF_APPROVAL');
  if(d.decision==='accept'&&p.classification==='LOCAL_PORTAL_EXPORT_PREPARED')need(localPortalCopy(s,d.partyId).digest===p.exportDigest,'STALE_REVISION');
  (row.privacyHistory??=[]).push({action:d.decision,at:ctx.now,actorId:ctx.actorId,reason:d.reason});
  p.status=d.decision==='accept'?'accepted':'returned';row.privacyReview={decision:d.decision,by:ctx.actorId,at:ctx.now,reason:d.reason};
  if(d.decision==='accept'){row.replies.push({body:p.customerMessage,at:ctx.now,actorId:ctx.actorId});row.status='closed'}
 }
 row.privacyRevision=d.expectedRevision+1;return {status:'UPDATED',id:row.id,revision:row.privacyRevision,classification:row.privacyProposal?.classification==='LOCAL_PORTAL_EXPORT_PREPARED'?'LOCAL_PORTAL_EXPORT_GOVERNED':'DECLARED_EXTERNAL_HANDLING_NO_DATA_MUTATION'};
}
