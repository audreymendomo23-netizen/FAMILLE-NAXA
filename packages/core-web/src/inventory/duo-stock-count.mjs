// H8/Campus §20.4: inventory discrepancy and independent approval.
export function stockCount({item,session,actor,event}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!item||!['id','appId','organizationId','siteId','unit'].every(k=>id(item[k]))||!['naxa-hotel','campus237'].includes(item.appId)||!Number.isSafeInteger(item.version)||item.version<0||!Number.isSafeInteger(item.quantityMilli)||item.quantityMilli<0||!session||!id(session.id)||session.status!=='open'||!actor||!id(actor.id)||!['stock_manager','manager'].includes(actor.role)||!['appId','organizationId','siteId'].every(k=>actor[k]===item[k]&&session[k]===item[k])||!event||!id(event.id)||event.itemId!==item.id||event.expectedVersion!==item.version||!Number.isSafeInteger(event.countedMilli)||event.countedMilli<0)return fail('INVALID_COUNT');
 if(['piece','bouteille','carton','pack','sac'].includes(item.unit)&&(event.countedMilli%1000!==0||item.quantityMilli%1000!==0))return fail('INDIVISIBLE_UNIT');
 const delta=event.countedMilli-item.quantityMilli;
 if(delta!==0&&(!id(event.reasonRef)||!event.approval||event.approval.eventId!==event.id||event.approval.deltaMilli!==delta||event.approval.role!=='manager'||event.approval.approverId===actor.id||!id(event.approval.approverId)||!id(event.approval.ref)||!['appId','organizationId','siteId'].every(k=>event.approval[k]===item[k])))return fail('DISCREPANCY_APPROVAL_REQUIRED');
 return {status:'ready_for_server_adjustment',sessionId:session.id,itemId:item.id,eventId:event.id,expectedVersion:item.version,beforeMilli:item.quantityMilli,countedMilli:event.countedMilli,deltaMilli:delta,approvalRef:event.approval?.ref??null};
}
