import {createHmac,timingSafeEqual} from 'node:crypto';
import {securityIntake} from './duo-security-intake.mjs';
// Server-only protocol candidate. Key material is resolved from the trusted connector registry, never event body.
export async function receiveSignedSecurity({raw,signature,keyId,repository,now}={}){
 const fail=reason=>({status:'quarantined',reason});
 if(!Buffer.isBuffer(raw)||raw.length===0||raw.length>4096||typeof signature!=='string'||!/^v1=[0-9a-f]{64}$/.test(signature)||typeof keyId!=='string'||!keyId||!Number.isSafeInteger(now)||now<0||typeof repository?.transaction!=='function')return fail('INVALID_TRANSPORT');
 return repository.transaction(async tx=>{
  const key=await tx.loadActiveKey(keyId);
  if(!key||key.status!=='active'||key.sourceApp!=='naxa-security'||!Buffer.isBuffer(key.secret)||key.secret.length<32||!Number.isSafeInteger(key.expiresAt)||now>=key.expiresAt)return fail('KEY_REQUIRED');
  const expected=createHmac('sha256',key.secret).update(raw).digest(),actual=Buffer.from(signature.slice(3),'hex');
  if(!timingSafeEqual(expected,actual))return fail('SIGNATURE_INVALID');
  let event;try{event=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))}catch{return fail('INVALID_EVENT')}
  if(!event||Object.keys(event).sort().join(',')!=='cameraId,confidence,id,occurredAt,organizationId,siteId,sourceApp,targetApp,type,zoneId'||event.targetApp!==key.targetApp||event.organizationId!==key.organizationId||event.siteId!==key.siteId)return fail('KEY_SCOPE');
  const context=await tx.lockVerifiedContext(event,keyId);
  if(!context||context.grant?.id!==key.grantId)return fail('GRANT_REQUIRED');
  const decision=securityIntake({event,grant:{...context.grant,transportSignatureVerified:true},zone:context.zone,policy:context.policy,priorRefs:context.priorRefs,now});
  if(decision.status!=='ready_for_human_review_queue')return decision;
  // Adapter must commit a unique source event and review queue row atomically.
  const saved=await tx.appendUniqueReview(decision);if(!saved||saved.sourceRef!==event.id)throw Error('REVIEW_ACK_REQUIRED');
  return {status:'queued_for_human_review',sourceRef:event.id,automaticNotification:false};
 });
}
