import {schoolNotification} from '../src/school-notification.mjs';
export function committedSchoolNotices({payment,recipients,now}={},notify){
 const fail=reason=>({status:'review_required',reason}),id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 if(!payment||payment.status!=='committed'||!['id','schoolId','studentId','receiptRef'].every(k=>id(payment[k]))||!Array.isArray(recipients)||recipients.length>100||typeof notify!=='function'||!Number.isSafeInteger(now)||now<0)return fail('COMMITTED_PAYMENT_REQUIRED');
 const entries=[],seen=new Set();
 for(const x of recipients){if(!x?.recipient||!id(x.recipient.id)||seen.has(x.recipient.id))return fail('RECIPIENT_REGISTER_REVIEW');seen.add(x.recipient.id);
 const result=notify({event:{id:payment.id,schoolId:payment.schoolId,studentId:payment.studentId,status:'committed',type:'payment_confirmed'},recipient:x.recipient,grant:x.grant,now});if(result.status==='ready_for_server_outbox')entries.push({...result,schoolId:payment.schoolId,receiptRef:payment.receiptRef});}
 return {status:'ready_for_atomic_outbox',entries,deliveryConfirmed:false};
}
export const prepareCommittedSchoolNotices=input=>committedSchoolNotices(input,schoolNotification);
