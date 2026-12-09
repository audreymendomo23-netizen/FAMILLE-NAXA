// H14: deterministic 1–30 day on-books projection, excludes out-of-service and provisional reservations. Not AI demand prediction.
export function occupancyForecast({siteId,organizationId,from,days,inventory,reservations,asOf}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'unavailable',reason});
 const day=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const t=Date.parse(s+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?t:NaN};
 const start=day(from);
 if(!id(siteId)||!id(organizationId)||!Number.isFinite(start)||!Number.isInteger(days)||days<1||days>30||!Number.isSafeInteger(asOf)||asOf<0||!Array.isArray(inventory)||!Array.isArray(reservations))return fail('INVALID_CONTEXT');
 const scope=x=>x&&x.siteId===siteId&&x.organizationId===organizationId;
 const rooms=new Set(),blocks=new Map();
 for(const r of inventory){if(!scope(r)||!id(r.roomId)||rooms.has(r.roomId)||!Array.isArray(r.blocks)||r.blocks.some(b=>!b||!(day(b.from)<day(b.until))))return fail('INVALID_INVENTORY');rooms.add(r.roomId);blocks.set(r.roomId,r.blocks)}
 const seen=new Set();
 for(const r of reservations){if(!scope(r)||!id(r.id)||seen.has(r.id)||!rooms.has(r.roomId)||!(day(r.arrival)<day(r.departure))||!['confirmed','provisional','cancelled'].includes(r.status))return fail('INVALID_RESERVATION');seen.add(r.id)}
 const series=[];
 for(let i=0;i<days;i++){
  const d=new Date(start+i*86400000).toISOString().slice(0,10),sellable=new Set([...rooms].filter(r=>!blocks.get(r).some(b=>b.from<=d&&d<b.until))),booked=new Set(),pending=new Set();
  for(const r of reservations){if(r.status==='cancelled'||!(r.arrival<=d&&d<r.departure))continue;if(r.status==='confirmed'){if(!sellable.has(r.roomId)||booked.has(r.roomId))return fail('CONFLICT_REVIEW');booked.add(r.roomId)}else pending.add(r.roomId)}
  series.push({date:d,sellable:sellable.size,confirmed:booked.size,pendingRooms:[...pending].filter(r=>sellable.has(r)&&!booked.has(r)).length,confirmedOccupancy:sellable.size?100*booked.size/sellable.size:null});
 }
 return {status:'on_books_projection',siteId,organizationId,asOf,days:series,method:'confirmed_reservations_only_not_demand_prediction'};
}
