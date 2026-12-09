// H10: verified closed stay, configurable points policy, scope and replay guard. No actual points posted; no CRM donor code retrieved.
export function loyaltyCredit({account,stay,policy,actor,priorStayRefs,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'review_required',reason});
 if(!account||!id(account.id)||!id(account.organizationId)||!id(account.customerId)||account.status!=='active'||!Number.isSafeInteger(account.points)||account.points<0||!Number.isSafeInteger(account.version)||account.version<0||!stay||!id(stay.id)||!id(stay.siteId)||stay.organizationId!==account.organizationId||stay.customerId!==account.customerId||stay.status!=='closed'||stay.settlementStatus!=='confirmed'||!Number.isSafeInteger(stay.eligibleSpendXaf)||stay.eligibleSpendXaf<0||!actor||!id(actor.id)||actor.organizationId!==account.organizationId||!Array.isArray(actor.siteIds)||!actor.siteIds.includes(stay.siteId)||!['manager','loyalty_manager'].includes(actor.role)||!Array.isArray(priorStayRefs)||priorStayRefs.includes(stay.id)||!Number.isSafeInteger(now)||now<0)return fail('INVALID_SCOPE_OR_STAY');
 if(!policy||policy.organizationId!==account.organizationId||policy.status!=='approved'||!id(policy.version)||!Number.isSafeInteger(policy.validFrom)||!Number.isSafeInteger(policy.validUntil)||now<policy.validFrom||now>=policy.validUntil||!Number.isSafeInteger(policy.xafPerPoint)||policy.xafPerPoint<=0||!Number.isSafeInteger(policy.maxPointsPerStay)||policy.maxPointsPerStay<0)return fail('POLICY_REQUIRED');
 const points=Math.min(Math.floor(stay.eligibleSpendXaf/policy.xafPerPoint),policy.maxPointsPerStay),after=account.points+points;
 if(!Number.isSafeInteger(after))return fail('OVERFLOW');
 return {status:'ready_for_server_transaction',accountId:account.id,organizationId:account.organizationId,stayId:stay.id,actorId:actor.id,expectedVersion:account.version,policyVersion:policy.version,points,balanceAfter:after};
}
