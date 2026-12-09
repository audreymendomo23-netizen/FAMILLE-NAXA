// §13.1: distinct class register; no automatic gate attendance.
export function classAttendance({lesson,student,actor,event,prior}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!lesson||!['id','schoolId','classId','teacherId'].every(k=>id(lesson[k]))||!['in_progress','completed'].includes(lesson.state)||!student||!id(student.id)||student.schoolId!==lesson.schoolId||student.classId!==lesson.classId||student.active!==true||!actor||!id(actor.id)||actor.schoolId!==lesson.schoolId||!(actor.role==='teacher'&&actor.id===(lesson.replacementId||lesson.teacherId)||actor.role==='academic_supervisor'&&actor.assignmentVerified===true)||!event||!id(event.id)||!['present','absent','late','excused'].includes(event.state)||!Number.isSafeInteger(event.at)||event.at<0||event.source!=='class_register'||!Array.isArray(prior)||prior.some(x=>x.lessonId===lesson.id&&x.studentId===student.id))return fail('INVALID_SCOPE_OR_DUPLICATE');
 if(event.state==='excused'&&!id(event.justificationRef))return fail('JUSTIFICATION_REQUIRED');
 return {status:'ready_for_server_transaction',lessonId:lesson.id,studentId:student.id,schoolId:lesson.schoolId,eventId:event.id,actorId:actor.id,state:event.state,at:event.at,notifyAfterCommit:true};
}
