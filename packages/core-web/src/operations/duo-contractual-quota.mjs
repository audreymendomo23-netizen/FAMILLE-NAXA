// Hotel §24.9/Campus A-029/A-036: evidence-based contractual capacity, no default quota.
export function contractualQuota({contract,usage,request,now}={}){
 const fail=reason=>({status:'review_required',reason}),id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 if(!contract||!['naxa-hotel','campus237'].includes(contract.appId)||!id(contract.id)||!id(contract.organizationId)||contract.status!=='approved'||!id(contract.version)||!id(contract.costEvidenceRef)||!Number.isSafeInteger(contract.from)||!Number.isSafeInteger(contract.until)||!Number.isSafeInteger(now)||now<contract.from||now>=contract.until||!request||!id(request.metric)||!Number.isSafeInteger(request.delta)||request.delta<=0||!usage||usage.appId!==contract.appId||usage.organizationId!==contract.organizationId||usage.contractId!==contract.id||usage.metric!==request.metric||usage.status!=='verified'||!Number.isSafeInteger(usage.count)||usage.count<0||!Number.isSafeInteger(usage.version)||usage.version<0||!contract.limits||!Object.hasOwn(contract.limits,request.metric))return fail('CONTRACTUAL_LIMIT_REQUIRED');
 const limit=contract.limits[request.metric];if(!Number.isSafeInteger(limit)||limit<0)return fail('INVALID_LIMIT');
 if(BigInt(usage.count)+BigInt(request.delta)>BigInt(limit))return fail('CAPACITY_REVIEW_REQUIRED');
 return {status:'ready_for_atomic_capacity_check',contractId:contract.id,metric:request.metric,expectedVersion:usage.version,remaining:limit-usage.count-request.delta,automaticUpgrade:false,essentialAccessRevoked:false};
}
