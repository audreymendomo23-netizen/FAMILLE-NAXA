// CDC §18: moderated listing, approved configurable commercial policy, confirmed payment; no price invented or publication performed.
export function opportunityPublication({listing,partner,policy,payment,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'review_required',reason});
 if(!listing||!id(listing.id)||!id(listing.partnerId)||listing.state!=='moderated'||listing.humanApproved!==true||!id(listing.reviewRef)||!id(listing.formulaId)||!partner||partner.id!==listing.partnerId||partner.status!=='active'||partner.verified!==true||!Number.isSafeInteger(now)||now<0)return fail('INVALID_CONTEXT');
 if(!policy||policy.status!=='approved'||policy.formulaId!==listing.formulaId||!id(policy.version)||!Number.isSafeInteger(policy.validFrom)||!Number.isSafeInteger(policy.validUntil)||now<policy.validFrom||now>=policy.validUntil||![7,30].includes(policy.durationDays)||!Number.isSafeInteger(policy.priceXaf)||policy.priceXaf<0||typeof policy.sponsored!=='boolean')return fail('COMMERCIAL_POLICY_REQUIRED');
 if(!payment||payment.status!=='confirmed'||payment.currency!=='XAF'||payment.amount!==policy.priceXaf||payment.listingId!==listing.id||payment.partnerId!==partner.id||payment.policyVersion!==policy.version||!id(payment.id)||payment.alreadyConsumed!==false)return fail('PAYMENT_NOT_CONFIRMED');
 const expiresAt=now+policy.durationDays*86400000;if(!Number.isSafeInteger(expiresAt))return fail('INVALID_EXPIRY');
 return {status:'ready_for_server_publication',listingId:listing.id,partnerId:partner.id,policyVersion:policy.version,paymentId:payment.id,startsAt:now,expiresAt,sponsored:policy.sponsored,schoolRankingEffect:false};
}
