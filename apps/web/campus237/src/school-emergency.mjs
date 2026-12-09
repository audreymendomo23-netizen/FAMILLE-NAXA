// §13.5: alerte validée, audience autorisée et aucune intervention automatique.
export function schoolEmergency({alert,actor,recipients,policy,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!alert||!['id','schoolId','messageRef'].every(k=>id(alert[k]))||!['closure','weather','transport','safety_incident','emergency'].includes(alert.type)||alert.state!=='draft'||!actor||!id(actor.id)||actor.schoolId!==alert.schoolId||!['director','security_manager'].includes(actor.role)||actor.delegationVerified!==true||!policy||policy.schoolId!==alert.schoolId||policy.status!=='approved'||!Array.isArray(policy.allowedTypes)||!policy.allowedTypes.includes(alert.type)||!Array.isArray(recipients)||!recipients.length||!Number.isSafeInteger(now)||now<0)return fail('AUTHORIZED_REVIEW_REQUIRED');
 const seen=new Set(),ids=[];for(const r of recipients){if(!r||!id(r.id)||seen.has(r.id)||r.schoolId!==alert.schoolId||r.eligibleVerified!==true||r.status!=='active')return fail('RECIPIENT_SCOPE');seen.add(r.id);ids.push(r.id)}
 return {status:'ready_for_server_publication',alertId:alert.id,schoolId:alert.schoolId,recipientIds:ids,actorId:actor.id,at:now,notificationTemplate:'school_alert',containsSensitiveDetails:false,automaticEmergencyCall:false};
}
