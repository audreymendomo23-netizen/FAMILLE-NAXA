// §5.3: candidate exception routes; explicit restart at duplicate review, not a payment bypass.
export function enrolmentException({record,actor,event,proof}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!record||!['id','schoolId','studentId','yearId'].every(k=>id(record[k]))||!Number.isSafeInteger(record.version)||record.version<0||!actor||!id(actor.id)||actor.schoolId!==record.schoolId||!['admissions','director'].includes(actor.role)||!event||!id(event.id)||event.expectedVersion!==record.version||!proof||proof.recordId!==record.id||proof.schoolId!==record.schoolId||!id(proof.reference)||!id(proof.reasonRef))return fail('INVALID_CONTEXT');
 let to;
 if(event.action==='identity_incomplete'&&record.state==='ENR-01')to='ENR-02';
 else if(event.action==='identity_completed'&&record.state==='ENR-02'&&proof.requiredFieldsComplete===true)to='ENR-03';
 else if(event.action==='request_documents'&&['ENR-01','ENR-05','ENR-06'].includes(record.state))to='ENR-12';
 else if(event.action==='documents_completed'&&record.state==='ENR-12'&&proof.requiredFieldsComplete===true)to='ENR-03';
 else if(event.action==='flag_anomaly'&&['ENR-03','ENR-04','ENR-08'].includes(record.state))to='ENR-13';
 else if(event.action==='resolve_anomaly'&&record.state==='ENR-13'&&actor.role==='director'&&proof.anomalyResolved===true)to='ENR-03';
 else if(event.action==='refuse'&&['ENR-01','ENR-02','ENR-03','ENR-04','ENR-05','ENR-12','ENR-13'].includes(record.state)&&actor.role==='director')to='ENR-14';
 else return fail('TRANSITION_DENIED');
 return {status:'ready_for_server_transaction',recordId:record.id,schoolId:record.schoolId,studentId:record.studentId,eventId:event.id,expectedVersion:record.version,from:record.state,to,proofRef:proof.reference,reasonRef:proof.reasonRef};
}
