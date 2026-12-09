// Hotel H13/Campus §20.5,22.1. Weighted ratios, explicitly authorized sites, freshness/coverage. No raw pupil or guest records.
export function consolidateSites({appId,organizationId,actor,expectedSiteIds,snapshots,period,now,maxAgeMs}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'unavailable',reason});
 if(!['campus237','naxa-hotel'].includes(appId)||!id(organizationId)||!actor||actor.appId!==appId||actor.organizationId!==organizationId||!['group_director','owner','site_manager'].includes(actor.role)||!Array.isArray(actor.siteIds)||!Array.isArray(expectedSiteIds)||!expectedSiteIds.length||!expectedSiteIds.every(id)||new Set(expectedSiteIds).size!==expectedSiteIds.length||expectedSiteIds.some(s=>!actor.siteIds.includes(s))||actor.role==='site_manager'&&expectedSiteIds.length!==1||!id(period)||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<0||!Array.isArray(snapshots))return fail('SCOPE_OR_CONTEXT');
 const keys=appId==='naxa-hotel'?['sellableRooms','occupiedRooms','roomRevenue']:['enrolled','attendanceExpected','attendancePresent','confirmedReceipts'];
 const totals=Object.fromEntries(keys.map(k=>[k,0])),seen=new Set();let oldest=null;
 for(const s of snapshots){
  if(!s||s.appId!==appId||s.organizationId!==organizationId||!expectedSiteIds.includes(s.siteId)||seen.has(s.siteId)||s.period!==period||s.status!=='verified'||!Number.isSafeInteger(s.asOf)||s.asOf<0||s.asOf>now||!keys.every(k=>Number.isSafeInteger(s[k])&&s[k]>=0))return fail('INVALID_SNAPSHOT');
  seen.add(s.siteId);if(appId==='naxa-hotel'&&s.occupiedRooms>s.sellableRooms||appId==='campus237'&&s.attendancePresent>s.attendanceExpected)return fail('INVALID_RATIO');
  for(const k of keys){totals[k]+=s[k];if(!Number.isSafeInteger(totals[k]))return fail('OVERFLOW')}
  oldest=oldest===null?s.asOf:Math.min(oldest,s.asOf);
 }
 const complete=seen.size===expectedSiteIds.length,stale=oldest===null||now-oldest>maxAgeMs;
 const ratio=appId==='naxa-hotel'?(totals.sellableRooms?100*totals.occupiedRooms/totals.sellableRooms:null):(totals.attendanceExpected?100*totals.attendancePresent/totals.attendanceExpected:null);
 return {status:complete&&!stale?'calculated':'partial',appId,organizationId,period,expectedSites:expectedSiteIds.length,receivedSites:seen.size,missingSites:expectedSiteIds.filter(s=>!seen.has(s)),oldest,stale,totals,ratioPercent:ratio,ratioLabel:appId==='naxa-hotel'?'occupancy':'attendance',countBasis:appId==='campus237'?'site_enrolments_not_unique_students':'room_nights'};
}
