// SUP-02 private reference bytes. Signed short-lived access is additionally bound to current authenticated actor.
// No executable rendering, external URL, public bucket, malware assurance or e-signature.
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {portalView,visibleDoc} from './customer-portal.mjs';
import {partyAccess} from './portfolio-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const need=(v,e='INVALID_INPUT')=>{if(!v)throw Error(e)};
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const sha=v=>createHash('sha256').update(v).digest('hex');
const sign=(key,p)=>createHmac('sha256',key).update(p).digest();
function documentAccess(state,ctx,documentId,version){
 if(ctx.portalPartyId!==undefined){
  portalView(state,ctx.portalPartyId);
  const doc=state.documents.find(d=>d.id===documentId&&d.version===version);
  need(doc&&visibleDoc(state,ctx.portalPartyId,doc)&&doc.digestVersion===2,'FORBIDDEN');return doc;
 }
 need(ctx.capabilities.includes('documents'),'FORBIDDEN');
 const doc=state.documents.find(d=>d.id===documentId&&d.version===version);
 need(doc&&partyAccess(state,ctx,doc.partyId,'documents'),'FORBIDDEN');return doc;
}
function validKey(key){need(Buffer.isBuffer(key)&&key.length>=32,'CONFIGURATION_REQUIRED')}
export const attachmentActions=new Set(['attachment-upload','attachment-list','attachment-ticket','attachment-read']);
export async function executeAttachment({db,state,ctx,command,key,ttlSeconds}){
 need(exact(command,['requestId','action','data'])&&id(command.requestId)&&attachmentActions.has(command.action));
 const {action,data:d}=command;
 const portal=ctx.portalPartyId!==undefined;
 if(portal){need(['attachment-ticket','attachment-read'].includes(action),'FORBIDDEN');portalView(state,ctx.portalPartyId)}
 else need(ctx.capabilities.includes('documents'),'FORBIDDEN');
 const checkManifest=(doc,row)=>{if(portal)need((doc.attachmentManifest??[]).some(a=>a.attachmentId===row.attachment_id&&a.filename===row.filename&&a.digest===row.digest&&a.size===row.size),'FORBIDDEN')};
 const scope='tenant_id='+lit(ctx.tenantId)+' and workspace_id='+lit(ctx.workspaceId);
 const metadata='attachment_id,document_id,document_version,filename,digest,octet_length(content) as size,uploaded_by,uploaded_at';
 if(action==='attachment-upload'){
  need(exact(d,['attachmentId','documentId','version','filename','base64'])&&id(d.attachmentId)&&id(d.documentId)&&Number.isSafeInteger(d.version)&&d.version>0&&typeof d.filename==='string'&&/^[A-Za-z0-9][A-Za-z0-9_. -]{0,115}\.pdf$/i.test(d.filename)&&typeof d.base64==='string'&&d.base64.length<=131072);
  const doc=documentAccess(state,ctx,d.documentId,d.version);need(doc.status==='draft','INVALID_TRANSITION');
  const bytes=Buffer.from(d.base64,'base64');need(bytes.length>0&&bytes.length<=98304&&bytes.toString('base64')===d.base64&&bytes.subarray(0,5).toString()==='%PDF-','INVALID_ATTACHMENT');
  const digest=sha(bytes);
  const old=await db.json("select coalesce((select to_jsonb(a) from (select "+metadata+" from naxa360_ref.business_attachment where "+scope+" and attachment_id="+lit(d.attachmentId)+") a),'null'::jsonb)");
  if(old){need(old.document_id===d.documentId&&Number(old.document_version)===d.version&&old.filename===d.filename&&old.digest===digest&&old.uploaded_by===ctx.actorId,'IDEMPOTENCY_CONFLICT');return {status:'STORED',attachmentId:d.attachmentId,digest,replayed:true}}
  await db.query("insert into naxa360_ref.business_attachment(tenant_id,workspace_id,attachment_id,document_id,document_version,filename,digest,content,uploaded_by,uploaded_at) values("+[ctx.tenantId,ctx.workspaceId,d.attachmentId,d.documentId].map(lit).concat(d.version,lit(d.filename),lit(digest),"decode("+lit(d.base64)+",'base64')",lit(ctx.actorId),lit(ctx.now)+"::timestamptz").join(',')+")");
  return {status:'STORED',attachmentId:d.attachmentId,digest,size:bytes.length};
 }
 if(action==='attachment-list'){
  need(exact(d,['documentId','version'])&&id(d.documentId)&&Number.isSafeInteger(d.version)&&d.version>0);documentAccess(state,ctx,d.documentId,d.version);
  const rows=await db.json("select coalesce(jsonb_agg(to_jsonb(a) order by attachment_id),'[]'::jsonb) from (select "+metadata+" from naxa360_ref.business_attachment where "+scope+" and document_id="+lit(d.documentId)+" and document_version="+d.version+") a");
  return {status:'OK',attachments:rows};
 }
 validKey(key);need(Number.isSafeInteger(ttlSeconds)&&ttlSeconds>=1&&ttlSeconds<=300,'CONFIGURATION_REQUIRED');
 if(action==='attachment-ticket'){
  need(exact(d,['attachmentId'])&&id(d.attachmentId));
  const row=await db.json("select coalesce((select to_jsonb(a) from (select "+metadata+" from naxa360_ref.business_attachment where "+scope+" and attachment_id="+lit(d.attachmentId)+") a),'null'::jsonb)");
  need(row,'FORBIDDEN');const doc=documentAccess(state,ctx,row.document_id,Number(row.document_version));checkManifest(doc,row);
  const expiry=Date.parse(ctx.now)+ttlSeconds*1000,p=Buffer.from(JSON.stringify([ctx.tenantId,ctx.workspaceId,ctx.actorId,row.attachment_id,row.digest,expiry,portal?'portal':'staff',portal?ctx.portalPartyId:null])).toString('base64url');
  return {status:'AUTHORIZED',ticket:p+'.'+sign(key,p).toString('base64url'),expiresAt:new Date(expiry).toISOString()};
 }
 need(exact(d,['ticket'])&&typeof d.ticket==='string'&&d.ticket.length<=2048,'FORBIDDEN');
 const parts=d.ticket.split('.');need(parts.length===2&&/^[A-Za-z0-9_-]+$/.test(parts[0])&&/^[A-Za-z0-9_-]+$/.test(parts[1]),'FORBIDDEN');
 const signature=Buffer.from(parts[1],'base64url'),expected=sign(key,parts[0]);need(signature.length===expected.length&&timingSafeEqual(signature,expected),'FORBIDDEN');
 let p;try{p=JSON.parse(Buffer.from(parts[0],'base64url').toString('utf8'))}catch{throw Error('FORBIDDEN')}
 need(Array.isArray(p)&&p.length===8&&p[6]===(portal?'portal':'staff')&&p[7]===(portal?ctx.portalPartyId:null)&&p[0]===ctx.tenantId&&p[1]===ctx.workspaceId&&p[2]===ctx.actorId&&id(p[3])&&typeof p[4]==='string'&&/^[a-f0-9]{64}$/.test(p[4])&&Number.isSafeInteger(p[5])&&Date.parse(ctx.now)<p[5]&&p[5]-Date.parse(ctx.now)<=ttlSeconds*1000,'FORBIDDEN');
 const row=await db.json("select coalesce((select to_jsonb(a) from (select "+metadata+",encode(content,'base64') as bytes from naxa360_ref.business_attachment where "+scope+" and attachment_id="+lit(p[3])+") a),'null'::jsonb)");
 need(row&&row.digest===p[4],'FORBIDDEN');const doc=documentAccess(state,ctx,row.document_id,Number(row.document_version));checkManifest(doc,row);
 const bytes=Buffer.from(row.bytes,'base64');need(sha(bytes)===row.digest,'ATTACHMENT_INTEGRITY_FAILURE');
 return {status:'OK',filename:row.filename,mime:'application/pdf',digest:row.digest,base64:bytes.toString('base64')};
}
