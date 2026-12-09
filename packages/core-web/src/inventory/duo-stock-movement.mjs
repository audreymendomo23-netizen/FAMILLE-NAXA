// Extension of existing BOOTIK-derived duo stock import: same units/profiles and integer milli-quantities. Candidate transaction, no mutation or permission proof.
export function stockMovement({item,event,actor,priorEventIds}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'rejected',reason});
 const profiles={campus237:['school_supplies','office_supplies','maintenance'],'naxa-hotel':['housekeeping','linen','maintenance','food_beverage']};
 if(!item||!Object.hasOwn(profiles,item.appId)||!profiles[item.appId].includes(item.profile)||!['id','organizationId','siteId','sku'].every(k=>id(item[k]))||!Number.isSafeInteger(item.quantityMilli)||item.quantityMilli<0||!Number.isSafeInteger(item.version)||item.version<0)return fail('INVALID_ITEM');
 const units=['piece','bouteille','carton','pack','sac','kg','g','l','ml'];
 if(!units.includes(item.unit)||!actor||!id(actor.id)||!['appId','organizationId','siteId'].every(k=>actor[k]===item[k])||!['stock_manager','manager'].includes(actor.role))return fail('SCOPE_OR_ROLE');
 if(!event||!id(event.id)||event.itemId!==item.id||event.expectedVersion!==item.version||!['receipt','issue','loss','adjustment'].includes(event.kind)||!Number.isSafeInteger(event.deltaMilli)||event.deltaMilli===0||!id(event.reason)||!id(event.reference))return fail('INVALID_EVENT');
 if(!Array.isArray(priorEventIds)||!priorEventIds.every(id)||priorEventIds.includes(event.id))return fail('DUPLICATE_EVENT');
 if(event.kind==='receipt'&&event.deltaMilli<0||['issue','loss'].includes(event.kind)&&event.deltaMilli>0)return fail('INVALID_DIRECTION');
 if(event.kind==='adjustment'&&actor.role!=='manager')return fail('APPROVAL_REQUIRED');
 const indivisible=['piece','bouteille','carton','pack','sac'].includes(item.unit);
 if(indivisible&&(event.deltaMilli%1000!==0||item.quantityMilli%1000!==0))return fail('INDIVISIBLE_UNIT');
 const after=item.quantityMilli+event.deltaMilli;if(!Number.isSafeInteger(after)||after<0)return fail('INSUFFICIENT_STOCK');
 return {status:'ready_for_server_transaction',appId:item.appId,organizationId:item.organizationId,siteId:item.siteId,itemId:item.id,eventId:event.id,expectedVersion:item.version,actorId:actor.id,before:item.quantityMilli,after,deltaMilli:event.deltaMilli,kind:event.kind,reason:event.reason,reference:event.reference};
}
