// CDC H9: preparatory cash reconciliation and night audit, no closure without server transaction.
export function nightAudit({session,actor,expectedCash,countedCash,openExceptions,expectedVersion,at}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const no=reason=>({status:'review_required',reason});
 if(!session||!['id','siteId','organizationId','businessDate'].every(k=>id(session[k]))||session.state!=='open'||!Number.isSafeInteger(session.version)||session.version<0||session.version!==expectedVersion||!actor||!id(actor.id)||actor.siteId!==session.siteId||actor.organizationId!==session.organizationId||!['night_reception','manager'].includes(actor.role)||!Number.isSafeInteger(at)||at<0)return no('SCOPE_OR_VERSION');
 const day=Date.parse(session.businessDate+'T00:00:00Z');if(!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==session.businessDate)return no('INVALID_DATE');
 if(![expectedCash,countedCash].every(v=>Number.isSafeInteger(v)&&v>=0)||!Array.isArray(openExceptions)||!openExceptions.every(x=>id(x)))return no('INVALID_RECONCILIATION');
 const difference=countedCash-expectedCash;
 return {status:difference!==0||openExceptions.length?'review_required':'ready_for_server_transaction',sessionId:session.id,siteId:session.siteId,organizationId:session.organizationId,businessDate:session.businessDate,actorId:actor.id,expectedVersion,expectedCash,countedCash,difference,exceptionCount:new Set(openExceptions).size,at};
}
