// CDC §16.1/16.4. Meal entitlement/allergen review and copy lending/return; no actual health determination, debit or inventory mutation.
export function schoolService({schoolId,actor,student,resource,event,seenIds}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'rejected',reason});
 if(!id(schoolId)||!actor||!id(actor.id)||actor.schoolId!==schoolId||!student||!id(student.id)||student.schoolId!==schoolId||student.active!==true||!resource||!id(resource.id)||resource.schoolId!==schoolId||!Number.isSafeInteger(resource.version)||resource.version<0||!event||!id(event.id)||event.studentId!==student.id||event.resourceId!==resource.id||event.expectedVersion!==resource.version||!Number.isSafeInteger(event.at)||event.at<0||!Array.isArray(seenIds)||seenIds.includes(event.id))return fail('INVALID_CONTEXT');
 if(event.action==='serve_meal'){
  if(actor.role!=='canteen_agent'||resource.kind!=='meal'||resource.status!=='available'||resource.studentId!==student.id||resource.entitlementVerified!==true||resource.allergenReview!=='cleared'||event.badgeVerified!==true||resource.served===true)return fail('MEAL_NOT_AUTHORIZED');
 }else if(event.action==='lend_book'){
  if(actor.role!=='librarian'||resource.kind!=='book_copy'||resource.status!=='available'||student.loanEligible!==true||!Number.isSafeInteger(event.dueAt)||event.dueAt<=event.at)return fail('LOAN_NOT_AUTHORIZED');
 }else if(event.action==='return_book'){
  if(actor.role!=='librarian'||resource.kind!=='book_copy'||resource.status!=='on_loan'||resource.borrowerId!==student.id||!id(resource.loanId))return fail('RETURN_NOT_AUTHORIZED');
 }else return fail('INVALID_ACTION');
 return {status:'ready_for_server_transaction',schoolId,studentId:student.id,resourceId:resource.id,actorId:actor.id,eventId:event.id,expectedVersion:resource.version,action:event.action,at:event.at,dueAt:event.action==='lend_book'?event.dueAt:null,loanId:event.action==='return_book'?resource.loanId:null};
}
