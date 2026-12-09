// H10: projection client limitée aux séjours soldés et sites autorisés; aucun profilage.
export function customerHistory({customer,actor,stays,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'denied',reason});
 if(!customer||!id(customer.id)||!id(customer.organizationId)||!actor||!id(actor.id)||actor.organizationId!==customer.organizationId||!['reception','manager','group_director','loyalty_manager'].includes(actor.role)||!Array.isArray(actor.siteIds)||!actor.siteIds.every(id)||!Array.isArray(stays)||!Number.isSafeInteger(now)||now<0)return fail('INVALID_SCOPE');
 const seen=new Set(),rows=[];let total=0;
 for(const s of stays){
 if(!s||!id(s.id)||seen.has(s.id)||s.organizationId!==customer.organizationId||s.customerId!==customer.id||!id(s.siteId))return fail('INVALID_HISTORY');
 seen.add(s.id);if(!actor.siteIds.includes(s.siteId))continue;
 if(s.status!=='closed'||s.settlementStatus!=='confirmed')continue;
 if(!Number.isSafeInteger(s.closedAt)||s.closedAt<0||s.closedAt>now||!Number.isSafeInteger(s.settledXaf)||s.settledXaf<0)return fail('INVALID_STAY');
 total+=s.settledXaf;if(!Number.isSafeInteger(total))return fail('OVERFLOW');
 rows.push({stayId:s.id,siteId:s.siteId,closedAt:s.closedAt,settledXaf:s.settledXaf});
 }
 rows.sort((a,b)=>b.closedAt-a.closedAt||a.stayId.localeCompare(b.stayId));
 return {status:'calculated',customerId:customer.id,currency:'XAF',confirmedStays:rows.length,settledXaf:total,lastStayAt:rows[0]?.closedAt??null,stays:rows,scope:'authorized_sites_only'};
}
