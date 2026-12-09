import {localBookingDecision} from './booking-policy.mjs';
import {quoteStay} from './stay-pricing.mjs';
// CDC H2. All-or-nothing preparation only; reuses existing scoped availability and pricing. Server exclusion and atomic commit mandatory.
export function groupBookingCore({group,actor,rooms,requests,reservations,rules,online}={},deps={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'rejected',reason});
 if(!group||!['id','organizationId','siteId','customerRef'].every(k=>id(group[k]))||!actor||!id(actor.id)||actor.organizationId!==group.organizationId||actor.siteId!==group.siteId||!['reception','manager','group_sales'].includes(actor.role)||!Array.isArray(rooms)||!Array.isArray(requests)||!requests.length||requests.length>100||!Array.isArray(reservations)||!Array.isArray(rules)||typeof online!=='boolean'||typeof deps.decision!=='function'||typeof deps.quote!=='function')return fail('INVALID_CONTEXT');
 const scope=x=>x&&x.organizationId===group.organizationId&&x.siteId===group.siteId;
 const catalogue=new Map();
 for(const room of rooms){if(!scope(room)||!id(room.id)||catalogue.has(room.id)||!id(room.roomType)||!Number.isSafeInteger(room.capacity)||room.capacity<1||!['active','out_of_service','archived'].includes(room.inventoryStatus))return fail('INVALID_INVENTORY');catalogue.set(room.id,room)}
 if(reservations.some(r=>!scope(r)||!catalogue.has(r.roomId)))return fail('RESERVATION_SCOPE');
 if(rules.some(r=>!scope(r)))return fail('RATE_SCOPE');
 const staged=[...reservations],allocations=[],used=new Set();let total=0;
 for(const req of requests){
  const room=catalogue.get(req?.roomId);
  if(!room||room.inventoryStatus!=='active'||used.has(room.id)||!Number.isSafeInteger(req.guests)||req.guests<1||req.guests>room.capacity)return fail('ROOM_OR_CAPACITY');
  used.add(room.id);
  const request={roomId:room.id,roomType:room.roomType,arrival:req.arrival,departure:req.departure};
  const d=deps.decision(request,staged,online);
  if(!['server_confirmation_required','offline_pending'].includes(d))return fail('BOOKING_'+d.toUpperCase());
  const q=deps.quote(request,rules);
  if(q.status!=='base_quote'||!Number.isSafeInteger(q.baseTotal)||q.baseTotal<0)return fail('RATE_REVIEW');
  total+=q.baseTotal;if(!Number.isSafeInteger(total))return fail('OVERFLOW');
  allocations.push({...request,guests:req.guests,baseTotal:q.baseTotal});staged.push({...request,status:'provisional'});
 }
 return {status:online?'ready_for_atomic_server_transaction':'offline_pending',groupId:group.id,organizationId:group.organizationId,siteId:group.siteId,actorId:actor.id,customerRef:group.customerRef,allocations,baseTotal:total,currency:'XAF',taxesIncluded:false};
}

export const prepareGroupBooking=input=>groupBookingCore(input,{decision:localBookingDecision,quote:quoteStay});
