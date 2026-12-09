// Campus §20.5/H14: approved budget and commitment capacity, no automatic spending.
export function budgetCheck({budget,request,actor,commitments}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!budget||!['campus237','naxa-hotel'].includes(budget.appId)||!['id','organizationId','siteId','departmentId','periodId'].every(k=>id(budget[k]))||budget.status!=='approved'||!Number.isSafeInteger(budget.version)||budget.version<0||!Number.isSafeInteger(budget.limitXaf)||budget.limitXaf<0||!request||!id(request.id)||request.budgetId!==budget.id||request.expectedVersion!==budget.version||!Number.isSafeInteger(request.amountXaf)||request.amountXaf<=0||!actor||!id(actor.id)||!['finance_manager','manager'].includes(actor.role)||!['appId','organizationId','siteId'].every(k=>actor[k]===budget[k])||!Array.isArray(commitments))return fail('INVALID_BUDGET');
 let used=0n;const seen=new Set();
 for(const c of commitments){if(!c||!id(c.id)||seen.has(c.id)||c.id===request.id||c.budgetId!==budget.id||!['appId','organizationId','siteId','departmentId','periodId'].every(k=>c[k]===budget[k])||!['committed','spent','cancelled'].includes(c.state)||!Number.isSafeInteger(c.amountXaf)||c.amountXaf<0)return fail('INVALID_COMMITMENT');seen.add(c.id);if(c.state!=='cancelled')used+=BigInt(c.amountXaf)}
 const remaining=BigInt(budget.limitXaf)-used-BigInt(request.amountXaf);
 if(remaining<0n)return fail('BUDGET_EXCEEDED');
 return {status:'ready_for_server_commitment',budgetId:budget.id,requestId:request.id,expectedVersion:budget.version,remainingXaf:Number(remaining),actorId:actor.id};
}
