// CDC §§5–6; initial normal-path transition guard. Proof objects and actor must be verified by backend; no enrolment activation, payment settlement or signature verification here. Exception paths remain to implement.
export function enrolmentTransition({record,action,actor,proof,expectedVersion,at}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const no=reason=>({status:'rejected',reason});
 if(!record||!['id','schoolId','studentId','yearId'].every(k=>id(record[k]))||!Number.isSafeInteger(record.version)||record.version<0||expectedVersion!==record.version||!actor||actor.schoolId!==record.schoolId||!id(actor.id)||!Number.isSafeInteger(at)||at<0)return no('SCOPE_OR_VERSION');
 const rules={
  open:['ENR-00','ENR-01',['admissions']],
  complete_identity:['ENR-01','ENR-03',['admissions']],
  resolve_identity:['ENR-03','ENR-05',['admissions','director']],
  official_pending:['ENR-03','ENR-04',['admissions']],
  resolve_official:['ENR-04','ENR-05',['admissions','director']],
  admit:['ENR-05','ENR-06',['director']],
  declare_payment:['ENR-06','ENR-07',['admissions','finance']],
  review_payment:['ENR-07','ENR-08',['finance']],
  confirm_payment:['ENR-08','ENR-09',['finance']],
  confirm_enrolment:['ENR-09','ENR-10',['director']],
  waive_and_enrol:['ENR-06','ENR-10',['director']],
  activate_card:['ENR-10','ENR-11',['admissions','director']]
 };
 if(!Object.hasOwn(rules,action))return no('INVALID_ACTION');
 const [from,to,roles]=rules[action];
 if(record.state!==from||!roles.includes(actor.role)||!proof||!id(proof.reference)||proof.schoolId!==record.schoolId||proof.recordId!==record.id)return no('TRANSITION_OR_PROOF');
 if(action==='complete_identity'&&proof.requiredFieldsComplete!==true)return no('INCOMPLETE_IDENTITY');
 if(['resolve_identity','resolve_official'].includes(action)&&(proof.duplicateResolved!==true||typeof proof.officialRequired!=='boolean'||(proof.officialRequired&&!id(proof.officialReference))))return no('IDENTITY_NOT_RESOLVED');
 if(action==='admit'&&(!id(proof.classId)||proof.capacityVerified!==true||!id(proof.feeStatementId)))return no('ADMISSION_NOT_READY');
 if(action==='confirm_payment'&&(!['authoritative_channel','documented_human_review'].includes(proof.source)||proof.settlementConfirmed!==true||!id(proof.settlementId)))return no('PAYMENT_NOT_CONFIRMED');
 if(action==='confirm_enrolment'&&(proof.conditionsSatisfied!==true||!id(proof.settlementId)))return no('CONDITIONS_NOT_MET');
 if(action==='waive_and_enrol'&&(proof.conditionsSatisfied!==true||!id(proof.waiverId)||!id(proof.reason)))return no('WAIVER_NOT_AUTHORIZED');
 if(action==='activate_card'&&(proof.identifiersVerified!==true||!id(proof.badgeId)))return no('CARD_NOT_READY');
 return {status:'ready_for_server_transaction',recordId:record.id,studentId:record.studentId,schoolId:record.schoolId,yearId:record.yearId,actorId:actor.id,action,from,to,expectedVersion,at,proofReference:proof.reference};
}
