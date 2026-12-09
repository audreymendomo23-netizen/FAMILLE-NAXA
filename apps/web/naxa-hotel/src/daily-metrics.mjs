// CDC H14. Snapshot-based room-night revenue metrics, excludes out-of-service inventory. Accounting recognition policy and period completeness require server verification.
export function hotelDailyMetrics({siteId,organizationId,date,rooms,roomRevenueEntries,asOf}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const no=reason=>({status:'unavailable',reason});
 if(!id(siteId)||!id(organizationId)||typeof date!=='string'||!Array.isArray(rooms)||!Array.isArray(roomRevenueEntries)||!Number.isSafeInteger(asOf)||asOf<0)return no('INVALID_CONTEXT');
 const t=Date.parse(date+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==date)return no('INVALID_DATE');
 const ids=new Set(),occupied=new Set();let sellable=0,out=0,dirty=0;
 for(const room of rooms){if(!room||!id(room.roomId)||ids.has(room.roomId)||room.siteId!==siteId||room.organizationId!==organizationId||room.date!==date||!['available','occupied','out_of_service'].includes(room.inventoryStatus)||typeof room.dirty!=='boolean')return no('INVALID_ROOM_SNAPSHOT');ids.add(room.roomId);if(room.inventoryStatus==='out_of_service'){out++;continue}sellable++;if(room.dirty)dirty++;if(room.inventoryStatus==='occupied')occupied.add(room.roomId);}
 const seen=new Set();let revenue=0;
 for(const e of roomRevenueEntries){if(!e||!id(e.id)||seen.has(e.id)||e.siteId!==siteId||e.organizationId!==organizationId||e.date!==date||!occupied.has(e.roomId)||e.kind!=='recognized_room_revenue'||e.currency!=='XAF'||!Number.isSafeInteger(e.amount)||e.amount<0)return no('INVALID_REVENUE');seen.add(e.id);if(e.status==='pending')continue;if(e.status!=='confirmed')return no('INVALID_REVENUE');revenue+=e.amount;if(!Number.isSafeInteger(revenue))return no('OVERFLOW');}
 return {status:'calculated',date,asOf,currency:'XAF',sellableRooms:sellable,occupiedRooms:occupied.size,outOfServiceRooms:out,dirtyRooms:dirty,roomRevenue:revenue,occupancyPercent:sellable?100*occupied.size/sellable:null,adr:occupied.size?revenue/occupied.size:null,revpar:sellable?revenue/sellable:null};
}
