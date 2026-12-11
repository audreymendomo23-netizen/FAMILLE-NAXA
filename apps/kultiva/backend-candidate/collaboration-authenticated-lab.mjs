// Disposable authenticated LAB only. No donor endpoint, network transport, payment, or entitlement.
import {createHash,createPublicKey,verify} from 'node:crypto';
import {verifyIdentity} from './identity-verify.mjs';
import {collaborationActions,prepareLabReferral,inspectLabAcknowledgement} from './collaboration-lab.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const deny=reason=>({ok:false,reason,remoteEffect:false,remoteConfirmed:false,paymentConfirmed:false,accessGranted:false});
const ok=(state,extra={})=>({ok:true,state,...extra,remoteEffect:false,remoteConfirmed:false,paymentConfirmed:false,accessGranted:false});
const stable=x=>JSON.stringify(Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])));
export const envelopeDigest=e=>createHash('sha256').update(stable(e)).digest('hex');
export const receiptBytes=r=>Buffer.from(stable(r),'utf8');
const sameKeys=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const keyScope=['destination','action','id','resourceId','organizationId','farmId','actorId','consentId','expiresAt'];
const decodeSig=s=>{if(typeof s!=='string'||s.length>2048||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('signature');const b=Buffer.from(s,'base64url');if(b.toString('base64url')!==s)throw Error('signature');return b};
export function createAuthenticatedCollaborationLab({identityConfig,receiptKeys,lookupGrant,clock=()=>new Date().toISOString(),maxRecords=1000,environment,store}={}){
 if(environment!=='synthetic_lab'||typeof lookupGrant!=='function'||!identityConfig||!Array.isArray(receiptKeys)||!Number.isSafeInteger(maxRecords)||maxRecords<1||maxRecords>1000)throw Error('LAB_CONFIGURATION_REQUIRED');
 // Configuration is exclusively supplied by the trusted test harness, never by request payloads.
 const identity=structuredClone(identityConfig),keys=structuredClone(receiptKeys);
 const memory=new Map();
 const records=store??{get:k=>memory.get(k),count:()=>memory.size,insert:(k,v)=>memory.set(k,structuredClone(v)),saveReceipt:(k,hash)=>{const v=memory.get(k);memory.set(k,{...v,receipt:hash})},transaction:fn=>fn()};
 if(!['get','count','insert','saveReceipt','transaction'].every(k=>typeof records[k]==='function'))throw Error('LAB_STORE_REQUIRED');
 function context(header,farmId,destination,resourceId){
  const now=clock();if(!iso(now)||!id(farmId)||!id(resourceId)||!Object.hasOwn(collaborationActions,destination))throw Error('scope');
  const actor=verifyIdentity(header,identity,Math.floor(Date.parse(now)/1000));
  const grant=lookupGrant({...actor,farmId,destination,resourceId});
  if(!grant||grant.active!==true||grant.organizationId!==actor.organizationId||grant.actorId!==actor.actorId||grant.farmId!==farmId||!Array.isArray(grant.allowedDestinations)||!grant.allowedDestinations.includes(destination))throw Error('membership');
  return {now,scope:{...actor,farmId,environment:'synthetic_lab'},consent:grant.consent};
 }
 const recordKey=(scope,requestId)=>JSON.stringify([scope.organizationId,scope.farmId,scope.actorId,requestId]);
 function prepareInternal(header,request){
  try{
   if(!sameKeys(request,['id','farmId','destination','resourceId'])||!id(request.id))return deny('REQUEST_SHAPE');
   const {now,scope,consent}=context(header,request.farmId,request.destination,request.resourceId);
   const p=prepareLabReferral({request:{...request,action:collaborationActions[request.destination],organizationId:scope.organizationId,actorId:scope.actorId},scope,consent,now});
   if(!p.ok)return deny(p.reason);
   const k=recordKey(scope,request.id),digest=envelopeDigest(p.envelope),old=records.get(k);
   if(old)return old.digest===digest?ok(old.receipt?'signed_fixture_matched':'prepared',{envelope:structuredClone(old.envelope),digest,duplicate:true}):deny('IDEMPOTENCY_CONFLICT');
   if(records.count()>=maxRecords)return deny('LAB_RECORD_LIMIT');
   records.insert(k,{envelope:structuredClone(p.envelope),digest,preparedAt:now,receipt:null});
   return ok('prepared',{envelope:structuredClone(p.envelope),digest,duplicate:false});
  }catch{return deny('AUTH_OR_SCOPE_REQUIRED')}
 }
 function acknowledgeInternal(header,request){
  try{
   if(!sameKeys(request,['id','farmId','destination','resourceId','receipt','kid','signature'])||!id(request.id)||!id(request.kid))return deny('ACK_SHAPE');
   const {now,scope,consent}=context(header,request.farmId,request.destination,request.resourceId);
   const row=records.get(recordKey(scope,request.id));if(!row||row.envelope.destination!==request.destination||row.envelope.resourceId!==request.resourceId)return deny('UNKNOWN_REQUEST');
   const receipt=request.receipt;
   if(!sameKeys(receipt,['version','environment','source',...keyScope,'status','envelopeDigest','issuedAt'])||receipt.version!==1||receipt.source!=='agricolte'||receipt.environment!=='synthetic_lab'||receipt.status!=='fixture_received'||receipt.envelopeDigest!==row.digest||!iso(receipt.issuedAt)||receipt.issuedAt<row.preparedAt||receipt.issuedAt>now||receipt.issuedAt>=row.envelope.expiresAt||Date.parse(now)-Date.parse(receipt.issuedAt)>900000)return deny('ACK_BINDING');
   if(keyScope.some(k=>receipt[k]!==row.envelope[k]))return deny('ACK_SCOPE');
   const matches=keys.filter(k=>k.destination===request.destination&&k.kid===request.kid&&k.kty==='RSA'&&k.alg==='RS256'&&k.use==='sig');
   if(matches.length!==1)return deny('ACK_KEY');
   const key=createPublicKey({key:matches[0],format:'jwk'});
   if(key.asymmetricKeyType!=='rsa'||key.asymmetricKeyDetails.modulusLength<2048||!verify('RSA-SHA256',receiptBytes(receipt),key,decodeSig(request.signature)))return deny('ACK_SIGNATURE');
   if(!inspectLabAcknowledgement(row.envelope,receipt,now,consent).ok)return deny('CONSENT_NO_LONGER_VALID');
   const hash=createHash('sha256').update(receiptBytes(receipt)).digest('hex');
   if(row.receipt)return row.receipt===hash?ok('signed_fixture_matched',{duplicate:true}):deny('ACK_CONFLICT');
   records.saveReceipt(recordKey(scope,request.id),hash);return ok('signed_fixture_matched',{duplicate:false});
  }catch{return deny('AUTH_OR_SCOPE_REQUIRED')}
 }
 // Storage failures are never acknowledged. The grant lookup and record mutation share
 // the same transaction when the durable laboratory adapter is used.
 const run=(fn,header,request)=>{try{return records.transaction(()=>fn(header,request))}catch{return deny('LAB_STORAGE_UNAVAILABLE')}};
 return Object.freeze({prepare:(h,r)=>run(prepareInternal,h,r),acknowledge:(h,r)=>run(acknowledgeInternal,h,r)});
}
