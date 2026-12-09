// H7: local service workflow; ZIPPLE remains owner of its orders.
export function roomService({stay,order,actor,event}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!stay||stay.status!=='open'||!['id','siteId','organizationId','roomId'].every(k=>id(stay[k]))||!order||!id(order.id)||order.stayId!==stay.id||!['siteId','organizationId','roomId'].every(k=>order[k]===stay[k])||!['breakfast','minibar','room_service'].includes(order.kind)||!Number.isSafeInteger(order.version)||order.version<0||!actor||!id(actor.id)||!['siteId','organizationId'].every(k=>actor[k]===stay[k])||!['service_agent','reception','manager'].includes(actor.role)||!event||!id(event.id)||event.expectedVersion!==order.version)return fail('INVALID_SCOPE');
 const rules={accept:['requested','accepted'],prepare:['accepted','preparing'],deliver:['preparing','delivered'],cancel:['requested','cancelled']};
 if(!Object.hasOwn(rules,event.action)||rules[event.action][0]!==order.state)return fail('TRANSITION_DENIED');
 if(event.action==='deliver'&&(!id(event.deliveryRef)||event.deliveryVerified!==true||order.priceVerified!==true))return fail('DELIVERY_PROOF_REQUIRED');
 if(order.sourceApp==='zipple')return fail('ZIPPLE_OWNS_ORDER');
 return {status:'ready_for_server_transaction',orderId:order.id,stayId:stay.id,eventId:event.id,actorId:actor.id,expectedVersion:order.version,to:rules[event.action][1],chargeCandidate:event.action==='deliver'&&order.included!==true,chargeConfirmed:false};
}
