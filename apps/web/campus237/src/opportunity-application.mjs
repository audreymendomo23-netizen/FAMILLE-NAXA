// §18.5: consentement tuteur et dossier minimisé, aucun contact mineur direct.
export function opportunityApplication({listing,actor,application,consent,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!listing||listing.status!=='published'||!id(listing.id)||!id(listing.partnerId)||listing.partnerVerified!==true||!Number.isSafeInteger(listing.expiresAt)||!Number.isSafeInteger(now)||now<0||listing.expiresAt<=now||!actor||!id(actor.id)||!application||!id(application.id)||application.listingId!==listing.id||application.partnerId!==listing.partnerId||!id(application.candidateRef)||!id(application.minimizedDocumentRef)||typeof application.isMinor!=='boolean'||application.ageVerified!==true)return fail('INVALID_CONTEXT');
 if(application.isMinor){if(actor.role!=='parent'||!consent||consent.parentId!==actor.id||consent.candidateRef!==application.candidateRef||consent.listingId!==listing.id||consent.partnerId!==listing.partnerId||consent.authorityVerified!==true||consent.approved!==true||!id(consent.ref))return fail('GUARDIAN_REQUIRED')}
 else if(actor.role!=='candidate'||actor.id!==application.candidateRef)return fail('CANDIDATE_REQUIRED');
 return {status:'ready_for_server_transaction',applicationId:application.id,listingId:listing.id,partnerId:listing.partnerId,candidateRef:application.candidateRef,minimizedDocumentRef:application.minimizedDocumentRef,actorId:actor.id,consentRef:application.isMinor?consent.ref:null,directMinorContactAllowed:false};
}
