// ORG-07: separate client-facing projection. No internal notes, finance, configuration or staff identity.
import {portalSurveyView,portalSurveyCommand} from './closure-pass3.mjs';
import {localPortalCopy} from './privacy-export.mjs';
import {marketingConsent} from './studio-reference.mjs';
import {partyAccess} from './portfolio-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const text=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max;
const need=(v,e='FORBIDDEN')=>{if(!v)throw Error(e)};
export const visibleDoc=(s,p,d)=>d.partyId===p&&['issued','accepted','declined'].includes(d.status)&&d.issuedDigest&&(s.portalShares??[]).some(x=>x.id===d.id&&x.version===d.version&&x.digest===d.issuedDigest&&x.active);
function currentLocalExport(s,partyId,r){
 if(r.status!=='closed'||r.privacyProposal?.status!=='accepted'||r.privacyProposal?.classification!=='LOCAL_PORTAL_EXPORT_PREPARED')return false;
 try{return localPortalCopy(s,partyId).digest===r.privacyProposal.exportDigest}catch{return false}
}
export function portalView(s,partyId,now=null){
 const p=s.parties.find(x=>x.id===partyId);need(p);
 need(!(s.partyLinks??[]).some(x=>x.sourceId===partyId&&x.status==='active'));
 return {status:'OK',customer:{id:p.id,name:p.name},surveyInvitations:portalSurveyView(s,partyId,now),marketingPreferences:(s.marketingConsents??[]).filter(x=>x.partyId===partyId).map(({productId,granted,revision})=>({productId,granted,revision})),documents:s.documents.filter(d=>visibleDoc(s,partyId,d)).map(d=>({id:d.id,version:d.version,kind:d.kind,title:d.title,currency:d.currency,lines:d.lines,totalMinor:d.totalMinor,status:d.status,issuedAt:d.issuedAt,issuedDigest:d.issuedDigest,attachments:d.digestVersion===2?(d.attachmentManifest??[]):[]})),requests:(s.portalRequests??[]).filter(r=>r.partyId===partyId).map(r=>({id:r.id,subject:r.subject,body:r.body,createdAt:r.createdAt,status:r.status,...(r.kind==='renewal'?{kind:r.kind,productId:r.productId,expectedValidUntil:r.expectedValidUntil,classification:'REQUEST_ONLY'}:r.kind==='privacy'?{kind:r.kind,category:r.category,classification:'REQUEST_ONLY',localExportAvailable:currentLocalExport(s,partyId,r)}:{}),replies:r.replies.map(({body,at})=>({body,at}))}))};
}
export function applyPortalCommand(s,ctx,command,billing=null){
 const view=portalView(s,ctx.partyId,ctx.now);
 if(!command)return {state:s,changed:false,result:view};
 need(exact(command,['requestId','action','data'])&&id(command.requestId)&&['portal-request','portal-renewal-request','portal-marketing-withdraw','portal-data-request','portal-data-export','portal-ticket-survey'].includes(command.action),'INVALID_INPUT');
 if(command.action==='portal-ticket-survey')return portalSurveyCommand(s,ctx,command);
 if(command.action==='portal-data-export'){
  const d=command.data;need(exact(d,['id'])&&id(d.id),'INVALID_INPUT');
  const row=(s.portalRequests??[]).find(x=>x.partyId===ctx.partyId&&x.id===d.id&&x.kind==='privacy');
  need(row&&['access','portability'].includes(row.category)&&row.status==='closed'&&row.privacyProposal?.status==='accepted'&&row.privacyProposal.classification==='LOCAL_PORTAL_EXPORT_PREPARED','FORBIDDEN');
  const copy=localPortalCopy(s,ctx.partyId);need(copy.digest===row.privacyProposal.exportDigest,'STALE_REVISION');
  return {state:s,changed:false,result:{status:'OK',classification:'LOCAL_PORTAL_COPY_NOT_EXHAUSTIVE',data:copy.data,digest:copy.digest}};
 }
 if(command.action==='portal-marketing-withdraw'){
  const d=command.data;need(exact(d,['productId','expectedRevision'])&&id(d.productId)&&Number.isSafeInteger(d.expectedRevision)&&d.expectedRevision>=1,'INVALID_INPUT');
  const row=(s.marketingConsents??[]).find(x=>x.partyId===ctx.partyId&&x.productId===d.productId);need(row,'FORBIDDEN');
  const old=(s.portalConsentActions??[]).find(x=>x.partyId===ctx.partyId&&x.id===command.requestId);
  if(old){need(old.actorId===ctx.actorId&&old.productId===d.productId&&old.expectedRevision===d.expectedRevision,'IDEMPOTENCY_CONFLICT');need(row.granted===false&&row.revision===old.revision,'STALE_REVISION');return {state:s,changed:false,result:{status:'UPDATED',revision:old.revision,replayed:true}}}
  need(row.revision===d.expectedRevision,'STALE_REVISION');need(row.granted===true,'INVALID_TRANSITION');
  const next=structuredClone(s),r=marketingConsent(next,ctx,{partyId:ctx.partyId,productId:d.productId,expectedRevision:d.expectedRevision,granted:false,evidenceRef:command.requestId});
  (next.portalConsentActions??=[]).push({id:command.requestId,partyId:ctx.partyId,actorId:ctx.actorId,productId:d.productId,expectedRevision:d.expectedRevision,revision:r.revision,at:ctx.now});
  return {state:next,changed:true,result:r};
 }
 if(command.action==='portal-data-request'){
  const d=command.data;need(exact(d,['category'])&&['access','correction','erasure','portability'].includes(d.category),'INVALID_INPUT');
  const old=(s.portalRequests??[]).find(x=>x.partyId===ctx.partyId&&x.id===command.requestId);
  if(old){need(old.kind==='privacy'&&old.category===d.category,'IDEMPOTENCY_CONFLICT');return {state:s,changed:false,result:{status:'REQUESTED',id:old.id,classification:'REQUEST_ONLY',replayed:true}}}
  need(!(s.portalRequests??[]).some(x=>x.partyId===ctx.partyId&&x.kind==='privacy'&&x.category===d.category&&x.status==='open'),'ALREADY_EXISTS');
  const labels={access:'Accès aux données',correction:'Correction de données',erasure:'Suppression de données',portability:'Portabilité des données'};
  const next=structuredClone(s);(next.portalRequests??=[]).push({id:command.requestId,partyId:ctx.partyId,kind:'privacy',category:d.category,subject:labels[d.category],body:'Demande de prise en charge. Vérification et traitement selon les obligations applicables ; aucune opération automatique.',createdAt:ctx.now,status:'open',replies:[]});
  return {state:next,changed:true,result:{status:'REQUESTED',id:command.requestId,classification:'REQUEST_ONLY'}};
 }
 if(command.action==='portal-renewal-request'){
  const d=command.data;need(exact(d,['productId','expectedValidUntil'])&&id(d.productId)&&typeof d.expectedValidUntil==='string'&&d.expectedValidUntil.length<=40&&Number.isFinite(Date.parse(d.expectedValidUntil)),'INVALID_INPUT');
  // Recheck current grant, source product and observed expiry before accepting/replaying an intent.
  need(billing?.status==='OK'&&billing.productId===d.productId&&billing.subscription,'DATA_UNAVAILABLE');
  const old=(s.portalRequests??[]).find(x=>x.partyId===ctx.partyId&&x.id===command.requestId);
  if(old){need(old.kind==='renewal'&&old.productId===d.productId&&old.expectedValidUntil===d.expectedValidUntil,'IDEMPOTENCY_CONFLICT');return {state:s,changed:false,result:{status:'REQUESTED',id:old.id,classification:'REQUEST_ONLY',replayed:true}}}
  need(billing.subscription.validUntil===d.expectedValidUntil,'STALE_REVISION');
  need(!(s.portalRequests??[]).some(x=>x.partyId===ctx.partyId&&x.kind==='renewal'&&x.productId===d.productId&&x.expectedValidUntil===d.expectedValidUntil&&x.status==='open'),'ALREADY_EXISTS');
  const next=structuredClone(s);(next.portalRequests??=[]).push({id:command.requestId,partyId:ctx.partyId,kind:'renewal',productId:d.productId,expectedValidUntil:d.expectedValidUntil,subject:'Demande de renouvellement — '+d.productId,body:'Demande de prise en charge pour renouvellement. Aucun paiement ni prolongation confirmé.',createdAt:ctx.now,status:'open',replies:[]});
  return {state:next,changed:true,result:{status:'REQUESTED',id:command.requestId,classification:'REQUEST_ONLY'}};
 }
 const d=command.data;need(exact(d,['subject','body'])&&text(d.subject,200)&&text(d.body,4000),'INVALID_INPUT');
 const old=(s.portalRequests??[]).find(x=>x.partyId===ctx.partyId&&x.id===command.requestId);
 if(old){need(old.kind!=='renewal'&&old.kind!=='privacy'&&old.subject===d.subject&&old.body===d.body,'IDEMPOTENCY_CONFLICT');return {state:s,changed:false,result:{status:'CREATED',id:old.id,replayed:true}}}
 const next=structuredClone(s);(next.portalRequests??=[]).push({id:command.requestId,partyId:ctx.partyId,subject:d.subject,body:d.body,createdAt:ctx.now,status:'open',replies:[]});
 return {state:next,changed:true,result:{status:'CREATED',id:command.requestId}};
}
export function staffPortalCommand(s,ctx,a,d){
 if(a==='portal-share'||a==='portal-unshare'){
  need(ctx.capabilities.includes('documents'));need(exact(d,['id','version'])&&id(d.id)&&Number.isSafeInteger(d.version)&&d.version>0,'INVALID_INPUT');
  const doc=s.documents.find(x=>x.id===d.id&&x.version===d.version);need(doc&&partyAccess(s,ctx,doc.partyId,'documents'));need(['issued','accepted','declined'].includes(doc.status)&&doc.issuedDigest,'INVALID_TRANSITION');
  const rows=s.portalShares??=[];let row=rows.find(x=>x.id===doc.id&&x.version===doc.version);
  if(a==='portal-share'){need(!row?.active,'INVALID_TRANSITION');if(!row){row={id:doc.id,version:doc.version,digest:doc.issuedDigest,active:false,history:[]};rows.push(row)}need(row.digest===doc.issuedDigest,'INVALID_TRANSITION');row.active=true;}
  else{need(row?.active,'INVALID_TRANSITION');row.active=false;}
  row.history.push({active:row.active,actorId:ctx.actorId,at:ctx.now});return {status:row.active?'SHARED':'UNSHARED',id:d.id};
 }
 need(ctx.capabilities.includes('support'));need(exact(d,['partyId','id','body'])&&id(d.partyId)&&id(d.id)&&text(d.body,4000),'INVALID_INPUT');
 const r=(s.portalRequests??[]).find(x=>x.partyId===d.partyId&&x.id===d.id);need(r&&partyAccess(s,ctx,r.partyId,'support'));need(r.status==='open','INVALID_TRANSITION');if(a==='portal-request-close')need(r.kind!=='privacy','FORBIDDEN');
 r.replies.push({body:d.body,at:ctx.now,actorId:ctx.actorId});if(a==='portal-request-close')r.status='closed';
 return {status:r.status==='closed'?'CLOSED':'RECORDED',id:r.id};
}
export function staffPortalView(s,ctx){
 return {portalRequests:ctx.capabilities.includes('support')?(s.portalRequests??[]).filter(r=>partyAccess(s,ctx,r.partyId,'support')).map(r=>{if(r.kind!=='privacy')return r;const {privacyProposal,privacyReview,privacyHistory,privacyRevision,...publicCase}=r;return publicCase}):[],portalShares:ctx.capabilities.includes('documents')?(s.portalShares??[]).filter(r=>s.documents.some(d=>d.id===r.id&&d.version===r.version&&partyAccess(s,ctx,d.partyId,'documents'))):[]};
}
export function checkPortalStaffAccess(s,ctx,a,d){
 if(a==='portal-share'||a==='portal-unshare'){const doc=s.documents.find(x=>x.id===d.id&&x.version===d.version);need(doc&&partyAccess(s,ctx,doc.partyId,'documents'));}
 if(a==='portal-request-reply'||a==='portal-request-close'){need(partyAccess(s,ctx,d.partyId,'support'));if(a==='portal-request-close')need(!(s.portalRequests??[]).some(r=>r.partyId===d.partyId&&r.id===d.id&&r.kind==='privacy'));}
}
