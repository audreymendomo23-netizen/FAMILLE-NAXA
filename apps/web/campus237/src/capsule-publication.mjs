// §8.3: teacher and class scope, privacy and configured media policy.
export function capsulePublication({lesson,capsule,actor,review,policy,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!lesson||!['id','schoolId','classId','teacherId'].every(k=>id(lesson[k]))||!capsule||!id(capsule.id)||capsule.lessonId!==lesson.id||capsule.schoolId!==lesson.schoolId||capsule.classId!==lesson.classId||capsule.teacherId!==lesson.teacherId||!id(capsule.assetRef)||capsule.state!=='draft'||!actor||actor.role!=='teacher'||actor.id!==lesson.teacherId||actor.schoolId!==lesson.schoolId||!Number.isSafeInteger(now)||now<0)return fail('INVALID_SCOPE');
 if(!policy||policy.status!=='approved'||policy.schoolId!==lesson.schoolId||!Number.isSafeInteger(policy.maxBytes)||!Number.isSafeInteger(policy.maxSeconds)||!Number.isSafeInteger(policy.retentionMs)||policy.retentionMs<=0||!Array.isArray(policy.formats)||!policy.formats.includes(capsule.format)||!Number.isSafeInteger(capsule.bytes)||capsule.bytes<=0||capsule.bytes>policy.maxBytes||!Number.isSafeInteger(capsule.seconds)||capsule.seconds<=0||capsule.seconds>policy.maxSeconds)return fail('MEDIA_POLICY');
 if(!review||review.capsuleId!==capsule.id||review.assetRef!==capsule.assetRef||review.humanVerified!==true||review.containsPupils!==false||review.containsSensitiveMaterial!==false||!id(review.ref))return fail('PRIVACY_REVIEW');
 const expiresAt=now+policy.retentionMs;if(!Number.isSafeInteger(expiresAt))return fail('INVALID_EXPIRY');
 return {status:'ready_for_server_publication',capsuleId:capsule.id,lessonId:lesson.id,schoolId:lesson.schoolId,classId:lesson.classId,assetRef:capsule.assetRef,expiresAt,reviewRef:review.ref,audience:'authorized_class_parents'};
}
