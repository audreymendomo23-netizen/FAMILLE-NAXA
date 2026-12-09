// CRM-01/04, SUP-01/02: non-destructive identity links, calendar SLA and immutable issuance.
// No financial/source remapping, legal signature or provider operation.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
export function activeParty(state,partyId){
 const p=state.parties.find(x=>x.id===partyId);need(p,'NOT_FOUND');
 need(!(state.partyLinks??[]).some(x=>x.sourceId===partyId&&x.status==='active'),'PARTY_MERGED');return p;
}
export function mergeParties(s,ctx,d){
 need(exact(d,['id','sourceId','targetId','reason'])&&[d.id,d.sourceId,d.targetId].every(id)&&d.sourceId!==d.targetId&&typeof d.reason==='string'&&d.reason.trim()&&d.reason.length<=500);
 const source=activeParty(s,d.sourceId),target=activeParty(s,d.targetId);
 need(source.kind===target.kind,'MERGE_KIND_MISMATCH');
 const links=s.partyLinks??=[];
 need(!links.some(x=>x.id===d.id),'ALREADY_EXISTS');
 // No chains: an existing target group cannot become a source.
 need(!links.some(x=>x.status==='active'&&x.targetId===d.sourceId),'MERGE_CHAIN');
 for(const x of s.portfolioDelegations??[])if(!x.revokedAt&&[d.sourceId,d.targetId].includes(x.partyId)){x.revokedAt=ctx.now;x.revokedBy=ctx.actorId;x.revokeReason='PARTY_MERGED';}
 links.push({...d,status:'active',actorId:ctx.actorId,at:ctx.now});return {status:'MERGED',id:d.id};
}
export function restoreParty(s,ctx,d){
 need(exact(d,['id','reason'])&&id(d.id)&&typeof d.reason==='string'&&d.reason.trim()&&d.reason.length<=500);
 const link=(s.partyLinks??[]).find(x=>x.id===d.id);need(link,'NOT_FOUND');need(link.status==='active','INVALID_TRANSITION');
 link.status='restored';link.restoredBy=ctx.actorId;link.restoredAt=ctx.now;link.restoreReason=d.reason;return {status:'RESTORED',id:d.id};
}
export function partyTimeline(s,partyId){
 const p=activeParty(s,partyId),links=(s.partyLinks??[]).filter(x=>x.targetId===partyId&&x.status==='active'),ids=new Set([p.id,...links.map(x=>x.sourceId)]);
 const parties=s.parties.filter(x=>ids.has(x.id));
 // CRM-readable notes and contacts only. Support/document/financial data require their own capabilities.
 const notes=parties.flatMap(x=>x.notes.map(n=>({...n,partyId:x.id,type:'note'}))).sort((a,b)=>b.at.localeCompare(a.at));
 return {status:'OK',party:p,aliases:parties.filter(x=>x.id!==p.id).map(({id,kind,name,sourceRef})=>({id,kind,name,sourceRef})),contacts:s.contacts.filter(x=>ids.has(x.partyId)),notes};
}
export function validateCalendar(v){
 need(exact(v,['coverageStart','coverageEnd','intervals'])&&iso(v.coverageStart)&&iso(v.coverageEnd)&&v.coverageStart<v.coverageEnd&&Array.isArray(v.intervals)&&v.intervals.length>0&&v.intervals.length<=3660,'INVALID_CALENDAR');
 let end=v.coverageStart;
 for(const r of v.intervals){need(exact(r,['start','end'])&&iso(r.start)&&iso(r.end)&&r.start>=end&&r.start<r.end&&r.end<=v.coverageEnd,'INVALID_CALENDAR');end=r.end}
}
export function workingDeadline(calendar,at,minutes){
 validateCalendar(calendar);need(iso(at)&&Number.isSafeInteger(minutes)&&minutes>0,'INVALID_CALENDAR');
 need(at>=calendar.coverageStart&&at<calendar.coverageEnd,'CALENDAR_COVERAGE_REQUIRED');
 let remaining=minutes*60000;need(Number.isSafeInteger(remaining),'INVALID_CALENDAR');
 for(const r of calendar.intervals){const start=Math.max(Date.parse(at),Date.parse(r.start)),end=Date.parse(r.end);if(end<=start)continue;
 if(remaining<=end-start)return new Date(start+remaining).toISOString();remaining-=end-start}
 throw Error('CALENDAR_COVERAGE_REQUIRED');
}
export function slaStatus(ticket,now){
 need(iso(now),'INVALID_INPUT');
 const evaluate=(actual,deadline)=>actual?(actual<=deadline?'MET':'BREACHED'):now>deadline?'BREACHED':'PENDING';
 return {response:evaluate(ticket.firstResponseAt,ticket.responseDueAt),resolution:evaluate(ticket.closedAt,ticket.resolutionDueAt)};
}
