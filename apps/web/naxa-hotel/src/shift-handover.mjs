// H9: double acknowledgement, cash discrepancy review, keys and instructions.
export function shiftHandover({shift,actor,recipient,count,expected,keys,notes,approval}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!shift||!['id','organizationId','siteId','outgoingId','incomingId'].every(k=>id(shift[k]))||shift.outgoingId===shift.incomingId||shift.state!=='open'||!Number.isSafeInteger(shift.version)||shift.version<0||!actor||actor.id!==shift.outgoingId||actor.siteId!==shift.siteId||actor.organizationId!==shift.organizationId||!recipient||recipient.id!==shift.incomingId||recipient.siteId!==shift.siteId||recipient.organizationId!==shift.organizationId||recipient.accepted!==true||!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(expected)||expected<0||!Array.isArray(keys)||keys.some(x=>!id(x))||new Set(keys).size!==keys.length||!id(notes))return fail('INVALID_HANDOVER');
 const difference=count-expected;
 if(difference!==0&&(!approval||approval.shiftId!==shift.id||approval.difference!==difference||approval.role!=='manager'||approval.organizationId!==shift.organizationId||approval.siteId!==shift.siteId||!id(approval.ref)))return fail('CASH_DIFFERENCE');
 return {status:'ready_for_atomic_server_transaction',shiftId:shift.id,expectedVersion:shift.version,outgoingId:actor.id,incomingId:recipient.id,countXaf:count,expectedXaf:expected,differenceXaf:difference,keyRefs:[...keys],notesRef:notes,approvalRef:approval?.ref??null};
}
