// §7.4: trusted evidence, exact match, replay; photo alone not payment.
export function paymentAudit({claim,source,actor,priorRefs}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!claim||!['id','schoolId','studentId','yearId','feeId','beneficiaryRef','transactionRef'].every(k=>id(claim[k]))||!Number.isSafeInteger(claim.amountXaf)||claim.amountXaf<=0||!actor||actor.schoolId!==claim.schoolId||!id(actor.id)||!['accountant','finance_manager'].includes(actor.role)||!Array.isArray(priorRefs)||priorRefs.includes(claim.transactionRef))return fail('SCOPE_OR_DUPLICATE');
 if(!source||source.verified!==true||!['authorized_provider','official_statement','human_review_with_statement'].includes(source.kind)||!id(source.evidenceRef)||source.status!=='settled'||!['schoolId','studentId','yearId','feeId','beneficiaryRef','transactionRef','amountXaf'].every(k=>source[k]===claim[k]))return fail('UNCONFIRMED_EVIDENCE');
 return {status:'ready_for_atomic_server_reconciliation',claimId:claim.id,transactionRef:claim.transactionRef,studentId:claim.studentId,schoolId:claim.schoolId,feeId:claim.feeId,amountXaf:claim.amountXaf,evidenceRef:source.evidenceRef,actorId:actor.id,receiptIssued:false};
}
