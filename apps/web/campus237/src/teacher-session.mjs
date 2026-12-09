// CDC §8.4–5: teacher absence and continuity, no private medical reason projection.
export function teacherSession({lesson,actor,event}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const reject=reason=>({status:'rejected',reason});
 if(!lesson||!['id','schoolId','classId','subjectId','teacherId'].every(k=>id(lesson[k]))||!Number.isSafeInteger(lesson.version)||lesson.version<0||!Number.isSafeInteger(lesson.updatedAt)||lesson.updatedAt<0||!actor||!id(actor.id)||actor.schoolId!==lesson.schoolId||!event||!id(event.id)||event.expectedVersion!==lesson.version||!Number.isSafeInteger(event.at)||event.at<=lesson.updatedAt)return reject('SCOPE_OR_VERSION');
 const teacher=actor.role==='teacher'&&actor.id===(lesson.replacementId||lesson.teacherId),director=['director','academic_supervisor'].includes(actor.role);
 const rules={report_absence:{from:['planned','confirmed'],to:'absence_reported',allow:teacher},confirm_absence:{from:['absence_reported'],to:'absence_confirmed',allow:director},replace:{from:['absence_confirmed'],to:'replaced',allow:director},reschedule:{from:['absence_confirmed'],to:'rescheduled',allow:director},cancel:{from:['absence_confirmed'],to:'not_delivered',allow:director},confirm:{from:['planned'],to:'confirmed',allow:teacher||director},start:{from:['confirmed','replaced'],to:'in_progress',allow:teacher||director},finish:{from:['in_progress'],to:'completed',allow:teacher||director}};
 const rule=Object.hasOwn(rules,event.action)?rules[event.action]:null;
 if(!rule||!rule.allow||!rule.from.includes(lesson.state))return reject('TRANSITION_DENIED');
 if(event.action==='replace'&&(!id(event.replacementId)||event.replacementId===lesson.teacherId||event.assignmentVerified!==true))return reject('REPLACEMENT_NOT_VERIFIED');
 if(event.action==='cancel'&&!id(event.reasonReference))return reject('REASON_REQUIRED');
 if(event.action==='reschedule'&&(!Number.isSafeInteger(event.newStart)||event.newStart<=event.at))return reject('INVALID_RESCHEDULE');
 return {status:'ready_for_server_transaction',lessonId:lesson.id,schoolId:lesson.schoolId,classId:lesson.classId,eventId:event.id,actorId:actor.id,expectedVersion:lesson.version,from:lesson.state,to:rule.to,at:event.at,replacementId:event.action==='replace'?event.replacementId:lesson.replacementId??null,newStart:event.action==='reschedule'?event.newStart:null,reasonReference:event.action==='cancel'?event.reasonReference:null};
}
