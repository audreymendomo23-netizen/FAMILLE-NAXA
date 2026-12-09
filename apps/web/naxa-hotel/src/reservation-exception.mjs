// H2: waiting offer, cancellation and no-show with approved policy.
export function reservationException({reservation,actor,event,policy,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!reservation||!['id','organizationId','siteId'].every(k=>id(reservation[k]))||!Number.isSafeInteger(reservation.version)||reservation.version<0||!actor||!id(actor.id)||actor.siteId!==reservation.siteId||actor.organizationId!==reservation.organizationId||!['reception','manager'].includes(actor.role)||!event||!id(event.id)||event.expectedVersion!==reservation.version||!Number.isSafeInteger(now)||now<0)return fail('INVALID_CONTEXT');
 if(!policy||policy.organizationId!==reservation.organizationId||policy.siteId!==reservation.siteId||policy.status!=='approved'||!id(policy.version)||!Number.isSafeInteger(policy.noShowGraceMs)||policy.noShowGraceMs<0)return fail('POLICY_REQUIRED');
 let to;
 if(event.action==='no_show'&&reservation.state==='confirmed'&&Number.isSafeInteger(reservation.arrivalAt)&&now>=reservation.arrivalAt&&now-reservation.arrivalAt>=policy.noShowGraceMs&&event.arrivalChecked===true)to='no_show';
 else if(event.action==='cancel'&&['confirmed','waitlisted'].includes(reservation.state)&&id(event.reasonRef))to='cancelled';
 else if(event.action==='offer'&&reservation.state==='waitlisted'&&event.availabilityVerified===true&&id(event.offerRef))to='offer_pending';
 else return fail('TRANSITION_DENIED');
 return {status:'ready_for_server_transaction',reservationId:reservation.id,eventId:event.id,actorId:actor.id,expectedVersion:reservation.version,to,policyVersion:policy.version,chargeAutomatically:false};
}
