// ORG-07: separate client-facing projection. No internal notes, finance, configuration or staff identity.
import {partyAccess} from './portfolio-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const text=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max;
const need=(v,e='FORBIDDEN')=>{if(!v)throw Error(e)};
export const visibleDoc=(s,p,d)=>d.partyId===p&&['issued','accepted','declined'].includes(d.status)&&d.issuedDigest&&(s.portalShares??[]).some(x=>x.id===d.id&&x.version===d.version&&x.digest===d.issuedDigest&&x.active);
export function portalView(s,partyId){
 const p=s.parties.find(x=>x.id===partyId);need(p);
 need(!(s.partyLinks??[]).some(x=>x.sourceId===partyId&&x.status==='active'));
 return {status:'OK',customer:{id:p.id,name:p.name},documents:s.documents.filter(d=>visibleDoc(s,partyId,d)).map(d=>({id:d.id,version:d.version,kind:d.kind,title:d.title,currency:d.currency,lines:d.lines,totalMinor:d.totalMinor,status:d.status,issuedAt:d.issuedAt,issuedDigest:d.issuedDigest,attachments:d.digestVersion===2?(d.attachmentManifest??[]):[]})),requests:(s.portalRequests??[]).filter(r=>r.partyId===partyId).map(r=>({id:r.id,subject:r.subject,body:r.body,createdAt:r.createdAt,status:r.status,replies:r.replies.map(({body,at})=>({body,at}))}))};
}
export function applyPortalCommand(s,ctx,command){
 const view=portalView(s,ctx.partyId);
 if(!command)return {state:s,changed:false,result:view};
 need(exact(command,['requestId','action','data'])&&id(command.requestId)&&command.action==='portal-request','INVALID_INPUT');
 const d=command.data;need(exact(d,['subject','body'])&&text(d.subject,200)&&text(d.body,4000),'INVALID_INPUT');
 const old=(s.portalRequests??[]).find(x=>x.partyId===ctx.partyId&&x.id===command.requestId);
 if(old){need(old.subject===d.subject&&old.body===d.body,'IDEMPOTENCY_CONFLICT');return {state:s,changed:false,result:{status:'CREATED',id:old.id,replayed:true}}}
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
 const r=(s.portalRequests??[]).find(x=>x.partyId===d.partyId&&x.id===d.id);need(r&&partyAccess(s,ctx,r.partyId,'support'));need(r.status==='open','INVALID_TRANSITION');
 r.replies.push({body:d.body,at:ctx.now,actorId:ctx.actorId});if(a==='portal-request-close')r.status='closed';
 return {status:r.status==='closed'?'CLOSED':'RECORDED',id:r.id};
}
export function staffPortalView(s,ctx){
 return {portalRequests:ctx.capabilities.includes('support')?(s.portalRequests??[]).filter(r=>partyAccess(s,ctx,r.partyId,'support')):[],portalShares:ctx.capabilities.includes('documents')?(s.portalShares??[]).filter(r=>s.documents.some(d=>d.id===r.id&&d.version===r.version&&partyAccess(s,ctx,d.partyId,'documents'))):[]};
}
export function checkPortalStaffAccess(s,ctx,a,d){
 if(a==='portal-share'||a==='portal-unshare'){const doc=s.documents.find(x=>x.id===d.id&&x.version===d.version);need(doc&&partyAccess(s,ctx,doc.partyId,'documents'));}
 if(a==='portal-request-reply'||a==='portal-request-close')need(partyAccess(s,ctx,d.partyId,'support'));
}
