import {localBookingDecision} from './booking-policy.mjs';
import {quoteStay} from './stay-pricing.mjs';
// H2/H3: segment availability/pricing, atomic reassignment and folio recompute.
export function stayChangeCore({stay,target,actor,event,reservations,rates,online}={},deps={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!stay||!['id','organizationId','siteId','roomId','arrival','departure'].every(k=>id(stay[k]))||!['confirmed','open'].includes(stay.status)||!Number.isSafeInteger(stay.version)||stay.version<0||!target||!id(target.id)||!id(target.roomType)||target.status!=='active'||!actor||!id(actor.id)||!['reception','manager'].includes(actor.role)||!['organizationId','siteId'].every(k=>stay[k]===target[k]&&stay[k]===actor[k])||!event||!id(event.id)||event.expectedVersion!==stay.version||!Array.isArray(reservations)||!Array.isArray(rates)||typeof online!=='boolean'||typeof deps.decision!=='function'||typeof deps.quote!=='function')return fail('INVALID_SCOPE');
 if(reservations.some(r=>!r||r.siteId!==stay.siteId||r.organizationId!==stay.organizationId)||rates.some(r=>!r||r.siteId!==stay.siteId||r.organizationId!==stay.organizationId))return fail('SCOPE_MISMATCH');
 let arrival,departure;
 if(event.action==='extend'&&target.id===stay.roomId&&event.departure>stay.departure){arrival=stay.departure;departure=event.departure}
 else if(event.action==='move'&&target.id!==stay.roomId&&event.effectiveDate>=stay.arrival&&event.effectiveDate<stay.departure&&target.readyVerified===true){arrival=event.effectiveDate;departure=stay.departure}
 else return fail('INVALID_CHANGE');
 const req={roomId:target.id,roomType:target.roomType,arrival,departure};
 const decision=deps.decision(req,reservations.filter(x=>x.id!==stay.id),online);
 if(!['server_confirmation_required','offline_pending'].includes(decision))return fail('AVAILABILITY_'+decision.toUpperCase());
 const quote=deps.quote(req,rates);if(quote.status!=='base_quote'||!Number.isSafeInteger(quote.baseTotal)||quote.baseTotal<0)return fail('RATE_REVIEW');
 return {status:online?'ready_for_atomic_server_transaction':'offline_pending',stayId:stay.id,eventId:event.id,expectedVersion:stay.version,fromRoomId:stay.roomId,toRoomId:target.id,arrival,departure,baseQuoteXaf:quote.baseTotal,quoteScope:'changed_segment_only',requiresFolioRecalculation:true};
}

export const prepareStayChange=input=>stayChangeCore(input,{decision:localBookingDecision,quote:quoteStay});
