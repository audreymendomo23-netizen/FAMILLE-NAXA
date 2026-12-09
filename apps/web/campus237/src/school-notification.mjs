// §9.8,27.4: authorized parent notification outbox without sensitive lock-screen information.
export function schoolNotification({event,recipient,grant,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'denied',reason});
 const templates={grade_published:'grades',attendance_changed:'attendance',lesson_changed:'teacher_status',gate_changed:'gate_events',summons_changed:'convocations',school_message:'messages',payment_confirmed:'receipt'};
 if(!event||!['id','schoolId','studentId'].every(k=>id(event[k]))||event.status!=='committed'||!Object.hasOwn(templates,event.type)||!recipient||!id(recipient.id)||recipient.status!=='active'||!grant||grant.parentId!==recipient.id||grant.schoolId!==event.schoolId||grant.studentId!==event.studentId||grant.active!==true||!Array.isArray(grant.permissions)||!grant.permissions.includes(templates[event.type])||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(grant.expiresAt)||grant.expiresAt<=now)return fail('AUTHORIZED_RECIPIENT_REQUIRED');
 return {status:'ready_for_server_outbox',dedupeKey:event.id+':'+recipient.id,recipientId:recipient.id,eventId:event.id,template:event.type,lockScreenText:'Nouvelle information disponible dans CAMPUS237.',containsSensitiveDetails:false,deliveryConfirmed:false};
}
