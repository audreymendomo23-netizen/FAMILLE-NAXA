// H6/Campus §16.6: dated approved preventive plan, replay prevention.
export function preventiveMaintenance({asset,plan,actor,now,priorRefs}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!asset||!['id','appId','organizationId','siteId'].every(k=>id(asset[k]))||!['campus237','naxa-hotel'].includes(asset.appId)||asset.status!=='active'||!plan||!id(plan.id)||plan.assetId!==asset.id||plan.status!=='approved'||!Number.isSafeInteger(plan.nextDueAt)||plan.nextDueAt<0||!Number.isSafeInteger(plan.intervalMs)||plan.intervalMs<=0||!actor||!id(actor.id)||!['appId','organizationId','siteId'].every(k=>actor[k]===asset[k]&&plan[k]===asset[k])||!['maintenance_manager','manager'].includes(actor.role)||!Number.isSafeInteger(now)||now<0||!Array.isArray(priorRefs))return fail('INVALID_PLAN');
 const ref=plan.id+':'+plan.nextDueAt;
 if(priorRefs.includes(ref))return fail('ALREADY_CREATED');
 if(now<plan.nextDueAt)return {status:'not_due',dueAt:plan.nextDueAt};
 const nextDueAt=plan.nextDueAt+plan.intervalMs;if(!Number.isSafeInteger(nextDueAt))return fail('OVERFLOW');
 return {status:'ready_for_server_transaction',assetId:asset.id,planId:plan.id,occurrenceRef:ref,dueAt:plan.nextDueAt,nextDueAt,roomAvailability:'unchanged',actorId:actor.id};
}
