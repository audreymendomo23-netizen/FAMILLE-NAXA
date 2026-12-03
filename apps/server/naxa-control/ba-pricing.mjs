// Candidate server-side arithmetic. No payment or entitlement mutation.
// Tier and price must come from the verified product catalog, not a browser or BA.
export const BA_RENEWAL_POLICY=Object.freeze({version:'ba-renewal-caps-20261203-v2',kind:'capped_percentage',value:1500,commissionBps:1000});
export const BA_TIERS=Object.freeze({access:Object.freeze({discountCapFcfa:500,commissionCapFcfa:300}),premium:Object.freeze({discountCapFcfa:1000,commissionCapFcfa:600})});
const MAX=BigInt(Number.MAX_SAFE_INTEGER);
function integer(n,min=0){if(!Number.isSafeInteger(n)||n<min)throw new RangeError('INVALID_AMOUNT');return BigInt(n)}
function asNumber(n){if(n<0n||n>MAX)throw new RangeError('INVALID_AMOUNT');return Number(n)}
function divide(n,d,rounding){if(n%d===0n)return n/d;if(rounding==='floor')return n/d;if(rounding==='half_up')return (n+d/2n)/d;throw new RangeError('ROUNDING_REQUIRED')}
const capped=(n,cap,rounding)=>n>=cap*10000n?cap:divide(n,10000n,rounding);
export function quoteAmbassador({baseFcfa,tier,rule=BA_RENEWAL_POLICY,rounding}){
 const base=integer(baseFcfa,1);
 if(!rule||rule.version!==BA_RENEWAL_POLICY.version||rule.kind!==BA_RENEWAL_POLICY.kind||rule.value!==BA_RENEWAL_POLICY.value||rule.commissionBps!==BA_RENEWAL_POLICY.commissionBps)throw new RangeError('BA_POLICY_MISMATCH');
 if(typeof tier!=='string'||!Object.hasOwn(BA_TIERS,tier))throw new RangeError('BA_TIER_UNAPPROVED');
 if(rounding!==undefined&&!['floor','half_up'].includes(rounding))throw new RangeError('INVALID_ROUNDING');
 const caps=BA_TIERS[tier];
 const discount=capped(base*1500n,BigInt(caps.discountCapFcfa),rounding);
 const price=base-discount;
 if(price<=0n||discount<=0n)throw new RangeError('INVALID_DISCOUNT');
 const commission=capped(price*1000n,BigInt(caps.commissionCapFcfa),rounding);
 return Object.freeze({ruleVersion:BA_RENEWAL_POLICY.version,tier,baseFcfa:asNumber(base),payableFcfa:asNumber(price),discountFcfa:asNumber(discount),commissionFcfa:asNumber(commission),naxaBeforeChargesFcfa:asNumber(price-commission)});
}
