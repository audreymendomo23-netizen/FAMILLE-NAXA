// Candidate server-side arithmetic. No payment or entitlement mutation.
// All new BA renewals use the frozen universal policy; resolve base from trusted product billing.
export const BA_RENEWAL_POLICY=Object.freeze({version:'ba-renewal-15pct-20261203-v1',kind:'percentage_discount',value:1500});
const MAX=BigInt(Number.MAX_SAFE_INTEGER);
function integer(n,min=0){if(!Number.isSafeInteger(n)||n<min)throw new RangeError('INVALID_AMOUNT');return BigInt(n)}
function asNumber(n){if(n<0n||n>MAX)throw new RangeError('INVALID_AMOUNT');return Number(n)}
function divide(n,d,rounding){if(n%d===0n)return n/d;if(rounding==='floor')return n/d;if(rounding==='half_up')return (n+d/2n)/d;throw new RangeError('ROUNDING_REQUIRED')}
export function quoteAmbassador({baseFcfa,rule=BA_RENEWAL_POLICY,rounding}){
 const base=integer(baseFcfa,1);
 if(!rule||rule.version!==BA_RENEWAL_POLICY.version||rule.kind!==BA_RENEWAL_POLICY.kind||rule.value!==BA_RENEWAL_POLICY.value)throw new RangeError('BA_POLICY_MISMATCH');
 if(rounding!==undefined&&!['floor','half_up'].includes(rounding))throw new RangeError('INVALID_ROUNDING');
 // The rounded quantity, if an approved rounding policy is supplied, is the amount payable.
 const price=divide(base*8500n,10000n,rounding);
 if(price<=0n||price>=base)throw new RangeError('INVALID_DISCOUNT');
 const commission=divide(price*1000n,10000n,rounding);
 return Object.freeze({ruleVersion:BA_RENEWAL_POLICY.version,baseFcfa:asNumber(base),payableFcfa:asNumber(price),discountFcfa:asNumber(base-price),commissionFcfa:asNumber(commission),naxaBeforeChargesFcfa:asNumber(price-commission)});
}
