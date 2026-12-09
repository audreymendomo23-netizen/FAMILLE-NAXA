// §16.4: queue candidate, distinct from book assignment.
export function libraryReservation({title,student,actor,request,queue,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!title||!id(title.id)||!id(title.schoolId)||title.status!=='active'||!student||!id(student.id)||student.schoolId!==title.schoolId||student.active!==true||student.loanEligible!==true||!actor||actor.schoolId!==title.schoolId||actor.role!=='librarian'||!id(actor.id)||!request||!id(request.id)||request.titleId!==title.id||request.studentId!==student.id||!Array.isArray(queue)||!Number.isSafeInteger(now)||now<0)return fail('INVALID_RESERVATION');
 const seen=new Set();let ahead=0;for(const q of queue){if(!q||!id(q.id)||seen.has(q.id)||q.id===request.id||q.titleId!==title.id||q.schoolId!==title.schoolId||!id(q.studentId)||!['waiting','allocated','cancelled','fulfilled'].includes(q.status))return fail('INVALID_QUEUE');seen.add(q.id);if(['waiting','allocated'].includes(q.status)){if(q.studentId===student.id)return fail('ALREADY_RESERVED');ahead++}}
 return {status:'ready_for_server_queue',reservationId:request.id,schoolId:title.schoolId,titleId:title.id,studentId:student.id,indicativePosition:ahead+1,allocationConfirmed:false,requestedAt:now};
}
