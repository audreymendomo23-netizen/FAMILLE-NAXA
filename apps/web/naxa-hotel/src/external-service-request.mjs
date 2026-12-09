// §17–18: handoff to NAXA SERVICES, provider remains owner.
export function externalServiceRequest({stay,offer,request,actor,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!stay||!['id','organizationId','siteId'].every(k=>id(stay[k]))||stay.status!=='open'||!offer||!id(offer.id)||!id(offer.providerId)||offer.sourceApp!=='naxa-services'||offer.status!=='published'||offer.providerVerified!==true||offer.hotelSiteId!==stay.siteId||offer.zoneEligible!==true||!Number.isSafeInteger(offer.validUntil)||!Number.isSafeInteger(now)||now>=offer.validUntil||!request||!id(request.id)||request.offerId!==offer.id||request.stayId!==stay.id||!id(request.consentRef)||request.consentVerified!==true||!actor||!id(actor.id)||actor.stayId!==stay.id||actor.verifiedStayAccess!==true)return fail('AUTHORIZED_REQUEST_REQUIRED');
 return {status:'ready_for_partner_request',requestId:request.id,offerId:offer.id,providerId:offer.providerId,hotelSiteId:stay.siteId,opaqueStayRef:stay.id,ownerApp:'naxa-services',acceptedByProvider:false,chargeConfirmed:false};
}
