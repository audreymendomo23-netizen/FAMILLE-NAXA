// H15: deposited valuables and sealed receipt.
export function valuablesCustody({record,actor,event}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!record||!['id','organizationId','siteId','stayId'].every(k=>id(record[k]))||!Number.isSafeInteger(record.version)||record.version<0||!actor||!id(actor.id)||actor.organizationId!==record.organizationId||actor.siteId!==record.siteId||!['security','manager'].includes(actor.role)||!event||!id(event.id)||event.expectedVersion!==record.version||!id(event.receiptRef)||event.identityVerified!==true||!Number.isSafeInteger(event.at)||event.at<0)return fail('INVALID_CUSTODY');
 const to=event.action==='deposit'&&record.state==='draft'&&id(event.sealRef)?'stored':event.action==='release'&&record.state==='stored'&&event.sealRef===record.sealRef&&id(record.sealRef)?'released':null;
 if(!to)return fail('TRANSITION_DENIED');
 return {status:'ready_for_server_transaction',recordId:record.id,stayId:record.stayId,eventId:event.id,actorId:actor.id,expectedVersion:record.version,to,receiptRef:event.receiptRef,sealRef:event.sealRef,at:event.at};
}
