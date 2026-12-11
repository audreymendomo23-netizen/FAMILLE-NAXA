// Synthetic, offline integration contract candidate. No network, identity validation, payment or remote write.
// This is an AGRICOLTE-side proposal, not an assertion of donor API compatibility.
export const collaborationActions=Object.freeze({my_naxa:'subscription_review',jobly:'employment_referral',campus237:'training_referral',cotiz:'cooperative_referral',widemeet:'meeting_request'});
const key=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const timestamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const deny=reason=>({ok:false,reason,remoteEffect:false,remoteConfirmed:false,paymentConfirmed:false});
export function prepareLabReferral({request,consent,scope,now}={}){
 if(!scope||scope.environment!=='synthetic_lab'||!key(scope.organizationId)||!key(scope.farmId)||!key(scope.actorId)||!timestamp(now))return deny('LAB_SCOPE_REQUIRED');
 if(!request||!Object.hasOwn(collaborationActions,request.destination)||request.action!==collaborationActions[request.destination]||!key(request.id)||!key(request.resourceId)||request.farmId!==scope.farmId||request.organizationId!==scope.organizationId||request.actorId!==scope.actorId)return deny('REQUEST_SCOPE');
 if(!consent||consent.revoked!==false||consent.granted!==true||consent.destination!==request.destination||consent.action!==request.action||consent.resourceId!==request.resourceId||consent.actorId!==scope.actorId||consent.farmId!==scope.farmId||consent.organizationId!==scope.organizationId||!key(consent.id)||!timestamp(consent.grantedAt)||!timestamp(consent.expiresAt)||consent.grantedAt>now||consent.expiresAt<=now)return deny('CONSENT_REQUIRED');
 const envelope={version:1,environment:'synthetic_lab',source:'agricolte',destination:request.destination,action:request.action,id:request.id,resourceId:request.resourceId,organizationId:scope.organizationId,farmId:scope.farmId,actorId:scope.actorId,consentId:consent.id,expiresAt:consent.expiresAt};
 return {ok:true,envelope,remoteEffect:false,remoteConfirmed:false,paymentConfirmed:false};
}
export function inspectLabAcknowledgement(envelope,ack,now,consent){
 if(!envelope||envelope.environment!=='synthetic_lab'||!timestamp(now)||!timestamp(envelope.expiresAt)||now>=envelope.expiresAt||!ack||ack.environment!=='synthetic_lab'||ack.status!=='fixture_received')return deny('LAB_ACK_REQUIRED');
 for(const k of ['destination','action','id','resourceId','organizationId','farmId','actorId','consentId'])if(!key(envelope[k])||ack[k]!==envelope[k])return deny('ACK_SCOPE');
 const current=prepareLabReferral({request:envelope,scope:{...envelope,environment:'synthetic_lab'},consent,now});
 if(!current.ok||current.envelope.consentId!==envelope.consentId||current.envelope.expiresAt!==envelope.expiresAt)return deny('CONSENT_NO_LONGER_VALID');
 if(!Object.hasOwn(collaborationActions,envelope.destination)||envelope.action!==collaborationActions[envelope.destination])return deny('ACK_CONTRACT');
 return {ok:true,status:'fixture_matched',remoteEffect:false,remoteConfirmed:false,paymentConfirmed:false};
}
