// Campus §24 / common payment: approved dated operator bands, no assumed real rates.
export function operatorFee({payment,policy,now}={}){
 const fail=reason=>({status:'review_required',reason}),id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 if(!payment||!['naxa-hotel','campus237'].includes(payment.appId)||!['organizationId','operator','channel','id'].every(k=>id(payment[k]))||payment.currency!=='XAF'||!Number.isSafeInteger(payment.amountXaf)||payment.amountXaf<=0||!Number.isSafeInteger(now)||now<0)return fail('INVALID_PAYMENT');
 if(!policy||policy.appId!==payment.appId||policy.organizationId!==payment.organizationId||policy.status!=='approved'||!id(policy.version)||!id(policy.sourceRef)||!Number.isSafeInteger(policy.from)||!Number.isSafeInteger(policy.until)||now<policy.from||now>=policy.until||!['customer','organization'].includes(policy.payer)||policy.rounding!=='half_up'||!Array.isArray(policy.bands))return fail('APPROVED_OPERATOR_POLICY_REQUIRED');
 const bands=policy.bands.filter(b=>b&&b.operator===payment.operator&&b.channel===payment.channel);
 if(bands.some(b=>!Number.isSafeInteger(b.minXaf)||!Number.isSafeInteger(b.maxXaf)||b.minXaf<0||b.maxXaf<b.minXaf||!Number.isSafeInteger(b.fixedXaf)||b.fixedXaf<0||!Number.isInteger(b.rateBps)||b.rateBps<0||b.rateBps>10000||!Number.isSafeInteger(b.feeCapXaf)||b.feeCapXaf<0))return fail('INVALID_BAND');
 const sorted=[...bands].sort((a,b)=>a.minXaf-b.minXaf);if(sorted.some((b,i)=>i>0&&b.minXaf<=sorted[i-1].maxXaf))return fail('OVERLAPPING_BANDS');
 const b=bands.find(b=>payment.amountXaf>=b.minXaf&&payment.amountXaf<=b.maxXaf);if(!b)return fail('NO_APPLICABLE_BAND');
 const raw=BigInt(b.fixedXaf)+(BigInt(payment.amountXaf)*BigInt(b.rateBps)+5000n)/10000n,fee=raw>BigInt(b.feeCapXaf)?BigInt(b.feeCapXaf):raw;
 const amount=BigInt(payment.amountXaf),due=policy.payer==='customer'?amount+fee:amount,net=policy.payer==='organization'?amount-fee:amount;
 if(net<0n||due>BigInt(Number.MAX_SAFE_INTEGER))return fail('AMOUNT_REVIEW');
 return {status:'estimated_from_approved_schedule',paymentId:payment.id,feeXaf:Number(fee),customerDueXaf:Number(due),organizationNetXaf:Number(net),policyVersion:policy.version,actualFeeConfirmed:false};
}
