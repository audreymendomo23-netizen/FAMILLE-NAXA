import {bindDomainHandler} from '../../../../packages/core-web/src/operations/duo-domain-handler.mjs';
import {teacherSession} from '../src/teacher-session.mjs';
import {schoolService} from '../src/school-service.mjs';
export function teacherHandler({current,command,actor,role,data},teacherSession){
 const lesson=current.data;
 if(!lesson||lesson.id!==current.id||lesson.version!==current.version||lesson.schoolId!==command.siteId||!['confirm','start','finish','report_absence','confirm_absence','replace','reschedule','cancel'].includes(data.action))return {status:'rejected',reason:'TEACHER_ACTION_NOT_ENABLED'};
 if(data.action==='reschedule'&&data.slotVerified!==true)return {status:'rejected',reason:'SLOT_NOT_VERIFIED'};
 return teacherSession({lesson,actor:{id:actor.userId,role,schoolId:command.siteId},event:{id:command.commandId,expectedVersion:command.expectedVersion,action:data.action,at:data.serverAt,replacementId:data.replacementId,assignmentVerified:data.assignmentVerified,newStart:data.newStart,reasonReference:data.reasonReference}});
}
export function libraryHandler({current,command,actor,role,data},schoolService){
 const resource=current.data,student=data.verifiedStudent;
 if(!resource||resource.id!==current.id||resource.version!==current.version||resource.schoolId!==command.siteId||!student||student.id!==resource.borrowerId||student.schoolId!==command.siteId)return {status:'rejected',reason:'INVALID_LIBRARY_CONTEXT'};
 return schoolService({schoolId:command.siteId,actor:{id:actor.userId,role,schoolId:command.siteId},student,resource,event:{id:command.commandId,expectedVersion:command.expectedVersion,action:'return_book',studentId:student.id,resourceId:resource.id,at:data.serverAt},seenIds:[]});
}
export const campusCommandHandlers=Object.freeze({'teacher.transition':bindDomainHandler({appId:'campus237',action:'teacher.transition',kind:'lesson',run:x=>teacherHandler(x,teacherSession)}),'library.return':bindDomainHandler({appId:'campus237',action:'library.return',kind:'book_copy',run:x=>libraryHandler(x,schoolService)})});
