// CDC §11. Candidate validation of signed badge verification supplied by trusted server/device layer; no actual signature verification here, no SMS or push, no authorization endpoint.
export function gateEvent({badge,actor,event,previous,seenEventIds}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'review_required',reason});
 if(!badge||badge.status!=='active'||badge.signatureVerified!==true||!['id','studentId','schoolId'].every(k=>id(badge[k]))||!Number.isSafeInteger(badge.expiresAt))return fail('INVALID_BADGE');
 if(!actor||!id(actor.id)||actor.schoolId!==badge.schoolId||actor.role!=='gate_agent'||!id(actor.deviceId))return fail('ACTOR_SCOPE');
 if(!event||!id(event.id)||!id(event.gateId)||event.badgeId!==badge.id||event.deviceId!==actor.deviceId||!['entry','exit'].includes(event.direction)||!Number.isSafeInteger(event.at)||event.at<0||event.at>=badge.expiresAt||event.visualChecked!==true||typeof event.online!=='boolean')return fail('INVALID_SCAN');
 if(!Array.isArray(seenEventIds)||!seenEventIds.every(id)||seenEventIds.includes(event.id))return fail('DUPLICATE_SCAN');
 if(previous&&(!['entry','exit'].includes(previous.direction)||previous.studentId!==badge.studentId||previous.schoolId!==badge.schoolId||!Number.isSafeInteger(previous.at)||event.at<=previous.at||previous.direction===event.direction))return fail('INCONSISTENT_SEQUENCE');
 if(!previous&&event.direction==='exit')return fail('MISSING_ENTRY');
 if(event.direction==='exit'&&event.pickupRequired===true&&event.pickupVerified!==true)return fail('PICKUP_NOT_VERIFIED');
 return {status:event.online?'ready_for_server_transaction':'offline_pending',eventId:event.id,schoolId:badge.schoolId,studentId:badge.studentId,actorId:actor.id,deviceId:actor.deviceId,gateId:event.gateId,direction:event.direction,occurredAt:event.at,notification:'await_server_confirmation',delayed:!event.online};
}
