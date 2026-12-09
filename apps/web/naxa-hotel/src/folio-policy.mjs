// CDC §19.4. ZIPPLE owns orders; Hotel owns folio. Pure proposal gate only.
// Authorization, source authenticity and transactional uniqueness are server responsibilities.
const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
const money=x=>Number.isSafeInteger(x)&&x>0;
const fail=reason=>({status:'rejected',reason});
export function prepareFolioCharge({stay,order,authorization,existingOrderRefs}={}){
 if(!stay||stay.status!=='open'||!['id','organizationId','siteId','roomId'].every(k=>id(stay[k])))return fail('OPEN_STAY_REQUIRED');
 if(!order||order.sourceApp!=='zipple'||order.status!=='confirmed'||order.paymentStatus!=='unpaid'||order.currency!=='XAF'||!money(order.amount)||!id(order.orderRef)||!id(order.servicePointId)||order.organizationId!==stay.organizationId||order.hotelSiteId!==stay.siteId)return fail('ORDER_NOT_ELIGIBLE');
 if(!authorization||authorization.allowed!==true||!id(authorization.authorizationId)||!id(authorization.staffId)||authorization.stayId!==stay.id||authorization.roomId!==stay.roomId||authorization.organizationId!==stay.organizationId||authorization.siteId!==stay.siteId||authorization.orderRef!==order.orderRef||authorization.servicePointId!==order.servicePointId||authorization.amount!==order.amount)return fail('SCOPE_OR_AUTHORIZATION_MISMATCH');
 if(!Array.isArray(existingOrderRefs)||!existingOrderRefs.every(id))return fail('INVALID_FOLIO_REFERENCES');
 if(existingOrderRefs.includes(order.orderRef))return fail('DUPLICATE_ORDER');
 return {status:'ready_for_server_transaction',stayId:stay.id,organizationId:stay.organizationId,siteId:stay.siteId,roomId:stay.roomId,sourceApp:'zipple',orderRef:order.orderRef,servicePointId:order.servicePointId,amount:order.amount,currency:'XAF',authorizationId:authorization.authorizationId,staffId:authorization.staffId};
}
