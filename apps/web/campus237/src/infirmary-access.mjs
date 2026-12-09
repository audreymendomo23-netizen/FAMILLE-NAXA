// §13.3: role and purpose bounded references; not actual access enforcement.
export function infirmaryAccess({record,actor,purpose,grant,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'denied',reason});
 if(!record||!['id','schoolId','studentId'].every(k=>id(record[k]))||!actor||!id(actor.id)||actor.schoolId!==record.schoolId||!grant||grant.actorId!==actor.id||grant.recordId!==record.id||grant.schoolId!==record.schoolId||grant.studentId!==record.studentId||grant.purpose!==purpose||grant.active!==true||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(grant.expiresAt)||grant.expiresAt<=now)return fail('SCOPE_OR_GRANT');
 if(purpose==='clinical'&&actor.role==='school_nurse'&&id(record.clinicalRef))return {status:'eligible_for_protected_server_access',recordId:record.id,reference:record.clinicalRef,auditRequired:true};
 if(purpose==='practical_instruction'&&['teacher','canteen_agent','transport_agent'].includes(actor.role)&&grant.minimumInstructionApproved===true&&id(record.instructionRef))return {status:'eligible_for_minimized_server_access',recordId:record.id,reference:record.instructionRef,auditRequired:true,clinicalDetails:false};
 return fail('PURPOSE_DENIED');
}
