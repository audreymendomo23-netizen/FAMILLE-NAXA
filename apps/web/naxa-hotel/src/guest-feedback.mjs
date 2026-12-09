// H10: private feedback, complaint and consensual preferences.
export function guestFeedback({stay,actor,feedback,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!stay||!['id','organizationId','siteId','customerId'].every(k=>id(stay[k]))||stay.status!=='closed'||!actor||actor.organizationId!==stay.organizationId||actor.siteId!==stay.siteId||!id(actor.id)||!['manager','reception','guest_relations'].includes(actor.role)||!feedback||!id(feedback.id)||feedback.stayId!==stay.id||!['review','complaint','preference'].includes(feedback.kind)||!id(feedback.contentRef)||!Number.isSafeInteger(now)||now<0)return fail('INVALID_SCOPE');
 if(feedback.kind==='preference'&&feedback.customerConsentVerified!==true)return fail('CONSENT_REQUIRED');
 if(feedback.kind==='review'&&(!Number.isInteger(feedback.rating)||feedback.rating<1||feedback.rating>5))return fail('INVALID_RATING');
 return {status:'ready_for_server_transaction',feedbackId:feedback.id,stayId:stay.id,customerId:stay.customerId,kind:feedback.kind,contentRef:feedback.contentRef,visibility:'authorized_staff',publicAutomatically:false,at:now};
}
