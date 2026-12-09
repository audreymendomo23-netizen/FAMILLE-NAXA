// Independent approval and reconciliations before close.
export function periodClosure({period,actor,balance,review,controls}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!period||!['naxa-hotel','campus237'].includes(period.appId)||!['id','organizationId','siteId'].every(k=>id(period[k]))||period.status!=='open'||!Number.isSafeInteger(period.version)||period.version<0||!actor||!id(actor.id)||actor.role!=='finance_manager'||!['appId','organizationId','siteId'].every(k=>actor[k]===period[k])||!balance||balance.periodId!==period.id||balance.status!=='calculated_trial_balance'||balance.closingBalanced!==true||!id(balance.snapshotRef))return fail('CLOSURE_PREREQUISITES');
 if(!review||review.periodId!==period.id||review.balanceRef!==balance.snapshotRef||review.approverId===actor.id||!id(review.approverId)||review.authorityVerified!==true||review.status!=='approved'||!['appId','organizationId','siteId'].every(k=>review[k]===period[k])||!id(review.ref))return fail('INDEPENDENT_REVIEW_REQUIRED');
 const required=['bankReconciled','cashReconciled','supplierReconciled','customerReconciled','taxReviewed','depreciationReviewed','noUnpostedEntries'];
 if(!controls||controls.periodId!==period.id||controls.balanceRef!==balance.snapshotRef||!id(controls.ref)||!required.every(k=>controls[k]===true))return fail('UNRESOLVED_CONTROLS');
 return {status:'ready_for_atomic_period_closure',periodId:period.id,expectedVersion:period.version,balanceRef:balance.snapshotRef,reviewRef:review.ref,controlsRef:controls.ref,to:'closed',blockRetroactivePosting:true,officialFilingConfirmed:false};
}
