// Campus §23.4 A-005/A-006/A-015: no default convention; exact XAF allocation.
export function premiumDistribution({payment,convention,allocations,actor,priorRefs,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!payment||!['id','familyId','periodId','currency'].every(k=>id(payment[k]))||payment.currency!=='XAF'||payment.kind!=='family_premium'||payment.status!=='settled'||!Number.isSafeInteger(payment.grossXaf)||payment.grossXaf<=0||!Number.isSafeInteger(payment.operatorFeesXaf)||payment.operatorFeesXaf<0||payment.operatorFeesXaf>payment.grossXaf||!actor||actor.role!=='finance_manager'||actor.appId!=='campus237'||!id(actor.id)||!Array.isArray(priorRefs)||priorRefs.includes(payment.id)||!Number.isSafeInteger(now)||now<0)return fail('INVALID_PAYMENT');
 if(!convention||convention.status!=='approved'||convention.familyId!==payment.familyId||convention.periodId!==payment.periodId||!id(convention.version)||!id(convention.approvalRef)||!Number.isSafeInteger(convention.validFrom)||!Number.isSafeInteger(convention.validUntil)||now<convention.validFrom||now>=convention.validUntil||!['retained','replaced','disabled'].includes(convention.mode)||!Number.isInteger(convention.schoolShareBps)||convention.schoolShareBps<0||convention.schoolShareBps>10000||convention.mode==='retained'&&convention.schoolShareBps!==2000||convention.mode==='disabled'&&convention.schoolShareBps!==0||!['monthly','quarterly'].includes(convention.payoutCadence)||convention.rounding!=='largest_remainder')return fail('APPROVED_CONVENTION_REQUIRED');
 if(!Array.isArray(allocations))return fail('ALLOCATION_REQUIRED');
 const seen=new Set();let totalWeight=0n;
 for(const a of allocations){if(!a||!id(a.schoolId)||seen.has(a.schoolId)||!id(a.beneficiaryRef)||!id(a.conventionRef)||a.beneficiaryVerified!==true||a.eligibleFamilyLinkVerified!==true||!Number.isSafeInteger(a.weight)||a.weight<=0)return fail('INVALID_BENEFICIARY');seen.add(a.schoolId);totalWeight+=BigInt(a.weight)}
 const net=BigInt(payment.grossXaf-payment.operatorFeesXaf),fund=net*BigInt(convention.schoolShareBps)/10000n;
 if(fund>0n&&totalWeight===0n)return fail('ALLOCATION_REQUIRED');
 const rows=fund===0n?[]:allocations.map(a=>({schoolId:a.schoolId,beneficiaryRef:a.beneficiaryRef,amount:fund*BigInt(a.weight)/totalWeight,remainder:fund*BigInt(a.weight)%totalWeight}));
 let rest=fund-rows.reduce((s,r)=>s+r.amount,0n);
 rows.sort((a,b)=>a.remainder===b.remainder?(a.schoolId<b.schoolId?-1:a.schoolId>b.schoolId?1:0):a.remainder>b.remainder?-1:1);
 for(const row of rows){if(rest>0n){row.amount++;rest--}}
 return {status:'ready_for_reversal_and_payout_review',paymentId:payment.id,conventionVersion:convention.version,netXaf:Number(net),campusXaf:Number(net-fund),schoolFundXaf:Number(fund),allocations:rows.map(r=>({schoolId:r.schoolId,beneficiaryRef:r.beneficiaryRef,amountXaf:Number(r.amount)})),payoutCadence:convention.payoutCadence,payoutConfirmed:false};
}
