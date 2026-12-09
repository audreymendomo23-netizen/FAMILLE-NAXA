import {localBookingDecision} from '../../../../packages/core-web/src/operations/duo-booking-policy.mjs';
// Campus §16.5. Reuse hotel half-open booking invariant; server atomic bed/student exclusion mandatory.
export function lodgingAssignmentCore({bed,student,actor,request,existing,online}={},decision){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'rejected',reason});
 if(!bed||!id(bed.id)||!id(bed.schoolId)||!id(bed.dormitoryId)||bed.status!=='active'||!student||!id(student.id)||student.schoolId!==bed.schoolId||student.enrolmentActive!==true||!actor||actor.schoolId!==bed.schoolId||actor.role!=='boarding_manager'||!id(actor.id)||!request||!id(request.id)||request.studentId!==student.id||request.bedId!==bed.id||request.parentAuthorizationVerified!==true||!Array.isArray(existing)||typeof online!=='boolean'||typeof decision!=='function')return fail('INVALID_SCOPE_OR_AUTHORIZATION');
 if(existing.some(x=>!x||x.schoolId!==bed.schoolId||!id(x.bedId)||!id(x.studentId)||!['confirmed','provisional','cancelled'].includes(x.status)))return fail('INVALID_EXISTING');
 const check={roomId:bed.id,arrival:request.arrival,departure:request.departure};
 const reservations=existing.map(x=>({roomId:x.bedId,arrival:x.arrival,departure:x.departure,status:x.status}));
 const bedDecision=decision(check,reservations,online);
 if(!['offline_pending','server_confirmation_required'].includes(bedDecision))return fail('BED_'+bedDecision.toUpperCase());
 const pupilDecision=decision({...check,roomId:student.id},existing.filter(x=>x.studentId===student.id).map(x=>({roomId:x.studentId,arrival:x.arrival,departure:x.departure,status:x.status})),online);
 if(!['offline_pending','server_confirmation_required'].includes(pupilDecision))return fail('STUDENT_'+pupilDecision.toUpperCase());
 return {status:online?'ready_for_server_transaction':'offline_pending',schoolId:bed.schoolId,studentId:student.id,bedId:bed.id,dormitoryId:bed.dormitoryId,actorId:actor.id,requestId:request.id,arrival:request.arrival,departure:request.departure};
}

export const prepareBoardingAssignment=input=>lodgingAssignmentCore(input,localBookingDecision);
