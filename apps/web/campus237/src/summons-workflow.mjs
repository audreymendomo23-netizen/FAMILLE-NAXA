import {parentAccess} from './parent-access.mjs';
// §39: parent authorization reused, delegation and private notification after commit.
export function summonsCore({summons,actor,event,now}={},parentAccess){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!summons||!['id','schoolId','studentId','parentId'].every(k=>id(summons[k]))||!Number.isSafeInteger(summons.version)||summons.version<0||!['in_person','video','hybrid'].includes(summons.mode)||!Number.isSafeInteger(summons.start)||!Number.isSafeInteger(summons.end)||summons.end<=summons.start||!actor||!id(actor.id)||!event||!id(event.id)||event.expectedVersion!==summons.version||!Number.isSafeInteger(now)||now<0||typeof parentAccess!=='function')return fail('INVALID_CONTEXT');
 const parent=actor.id===summons.parentId&&actor.role==='parent'&&(actor.context?.parentId??actor.context?.userId)===actor.id&&parentAccess(actor.context,'convocations',{id:summons.studentId,schoolId:summons.schoolId},now);
 const staff=['director','school_delegate'].includes(actor.role)&&actor.schoolId===summons.schoolId&&actor.delegationVerified===true;
 const rules={issue:['draft','issued',staff&&id(event.approvalRef)&&summons.start>now],acknowledge:['issued','acknowledged',parent],confirm:['acknowledged','confirmed',parent&&summons.start>now],reschedule:['acknowledged','reschedule_requested',parent],record_attendance:['confirmed','attended',staff&&now>=summons.start&&id(event.attendanceRef)],close:['attended','closed',staff&&id(event.minutesRef)]};
 if(!Object.hasOwn(rules,event.action))return fail('INVALID_ACTION');
 const [from,to,allow]=rules[event.action];if(!allow||summons.state!==from)return fail('TRANSITION_DENIED');
 return {status:'ready_for_server_transaction',summonsId:summons.id,schoolId:summons.schoolId,parentId:summons.parentId,studentId:summons.studentId,eventId:event.id,actorId:actor.id,expectedVersion:summons.version,from,to,notification:{afterCommit:true,template:'summons_update',recipientId:summons.parentId,containsSensitiveReason:false}};
}

export const prepareSummons=input=>summonsCore(input,parentAccess);
