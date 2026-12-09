// H2: réservation de salle événementielle provisoire ou candidate atomique.
export function eventReservation({venue,actor,request,existing,online}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 const interval=x=>x&&Number.isSafeInteger(x.start)&&x.start>=0&&Number.isSafeInteger(x.end)&&x.end>x.start;
 if(!venue||!['id','organizationId','siteId'].every(k=>id(venue[k]))||venue.status!=='active'||!Number.isSafeInteger(venue.capacity)||venue.capacity<1||!actor||!id(actor.id)||actor.organizationId!==venue.organizationId||actor.siteId!==venue.siteId||!['manager','group_sales','reception'].includes(actor.role)||!interval(request)||!id(request.id)||!id(request.customerRef)||request.venueId!==venue.id||!Number.isSafeInteger(request.attendees)||request.attendees<1||request.attendees>venue.capacity||!Array.isArray(existing)||typeof online!=='boolean')return fail('INVALID_CONTEXT');
 const seen=new Set();for(const x of existing){if(!interval(x)||!id(x.id)||seen.has(x.id)||x.organizationId!==venue.organizationId||x.siteId!==venue.siteId||x.venueId!==venue.id||!['confirmed','provisional','blocked','cancelled'].includes(x.status))return fail('INVALID_CALENDAR');seen.add(x.id);if(x.status!=='cancelled'&&x.start<request.end&&request.start<x.end)return fail('CONFLICT')}
 if(seen.has(request.id))return fail('DUPLICATE');
 return {status:online?'ready_for_server_transaction':'offline_pending',reservationId:request.id,venueId:venue.id,organizationId:venue.organizationId,siteId:venue.siteId,actorId:actor.id,start:request.start,end:request.end,attendees:request.attendees,customerRef:request.customerRef};
}
