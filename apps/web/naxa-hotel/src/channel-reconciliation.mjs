// H11: normalized calendar ingestion candidate. No raw iCal parser/network; missing entries never cancel reservations.
export function reconcileChannel({channel,feed,prior,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=200,fail=reason=>({status:'review_required',reason});
 const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(Date.parse(s+'T00:00:00Z')).toISOString().slice(0,10)===s;
 if(!channel||!['id','organizationId','siteId','roomId'].every(k=>id(channel[k]))||channel.active!==true||!feed||feed.channelId!==channel.id||feed.verifiedSource!==true||!Number.isSafeInteger(feed.fetchedAt)||!Number.isSafeInteger(now)||feed.fetchedAt<0||feed.fetchedAt>now||!Array.isArray(feed.events)||feed.events.length>10000||!Array.isArray(prior))return fail('INVALID_FEED');
 const map=new Map(),seen=new Set(),changes=[];
 const valid=x=>x&&id(x.uid)&&Number.isSafeInteger(x.sequence)&&x.sequence>=0&&day(x.arrival)&&day(x.departure)&&x.arrival<x.departure&&['active','cancelled'].includes(x.status);
 for(const p of prior){if(!valid(p)||p.channelId!==channel.id||p.roomId!==channel.roomId||map.has(p.uid))return fail('INVALID_PRIOR');map.set(p.uid,p)}
 for(const e of feed.events){if(!valid(e)||seen.has(e.uid))return fail('INVALID_EVENT');seen.add(e.uid);const old=map.get(e.uid);if(old&&e.sequence<old.sequence)continue;if(old&&e.sequence===old.sequence){if(['arrival','departure','status'].some(k=>old[k]!==e[k]))return fail('SEQUENCE_CONFLICT');continue}if(!old&&e.status==='cancelled')continue;changes.push({uid:e.uid,sequence:e.sequence,arrival:e.arrival,departure:e.departure,status:e.status,operation:e.status==='cancelled'?'review_cancellation':'review_block'});}
 return {status:'ready_for_server_reconciliation',channelId:channel.id,organizationId:channel.organizationId,siteId:channel.siteId,roomId:channel.roomId,fetchedAt:feed.fetchedAt,changes,missingPriorUids:[...map.keys()].filter(uid=>!seen.has(uid)),autoCancelMissing:false,realTime:false};
}
