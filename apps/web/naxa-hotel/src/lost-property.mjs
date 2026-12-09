// H5/H15: custody and verified return.
export function lostProperty({item,actor,event}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!item||!['id','siteId','organizationId'].every(k=>id(item[k]))||!Number.isSafeInteger(item.version)||item.version<0||!actor||!id(actor.id)||actor.siteId!==item.siteId||actor.organizationId!==item.organizationId||!event||!id(event.id)||event.expectedVersion!==item.version||!Number.isSafeInteger(event.at)||event.at<0)return fail('INVALID_SCOPE');
 let to;if(event.action==='store'&&item.state==='reported'&&['housekeeping','security','manager'].includes(actor.role)&&id(event.storageRef))to='stored';
 else if(event.action==='release'&&item.state==='stored'&&['security','manager'].includes(actor.role)&&event.claimVerified===true&&id(event.receiptRef))to='returned';
 else return fail('TRANSITION_DENIED');
 return {status:'ready_for_server_transaction',itemId:item.id,eventId:event.id,actorId:actor.id,expectedVersion:item.version,to,at:event.at,reference:event.action==='store'?event.storageRef:event.receiptRef};
}
