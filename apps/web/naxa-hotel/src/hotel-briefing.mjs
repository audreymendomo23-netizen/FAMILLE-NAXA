// §6: scoped aggregate morning briefing; no automatic send.
export function hotelBriefing({snapshot,actor,now,maxAgeMs}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'unavailable',reason});
 const keys=['arrivals','departures','sellableRooms','occupiedRooms','priorityCleaning','openFaults','unpaidXaf'];
 if(!snapshot||!id(snapshot.siteId)||!id(snapshot.organizationId)||!id(snapshot.date)||snapshot.status!=='verified'||!keys.every(k=>Number.isSafeInteger(snapshot[k])&&snapshot[k]>=0)||snapshot.occupiedRooms>snapshot.sellableRooms||!actor||actor.organizationId!==snapshot.organizationId||!Array.isArray(actor.siteIds)||!actor.siteIds.includes(snapshot.siteId)||!['manager','group_director','owner'].includes(actor.role)||!Number.isSafeInteger(now)||!Number.isSafeInteger(snapshot.asOf)||snapshot.asOf<0||snapshot.asOf>now||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<0)return fail('INVALID_SCOPE_OR_SNAPSHOT');
 const stale=now-snapshot.asOf>maxAgeMs;
 return {status:stale?'stale':'prepared',siteId:snapshot.siteId,date:snapshot.date,asOf:snapshot.asOf,metrics:Object.fromEntries(keys.map(k=>[k,snapshot[k]])),occupancyPercent:snapshot.sellableRooms?100*snapshot.occupiedRooms/snapshot.sellableRooms:null,sendAutomatically:false,containsGuestDetails:false};
}
