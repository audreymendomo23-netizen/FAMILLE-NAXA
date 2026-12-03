// Candidate server-side arithmetic only. No authentication, payment or entitlement mutation.
// Inputs must be resolved from trusted product billing and versioned policy, never from client prices.
const MAX=BigInt(Number.MAX_SAFE_INTEGER);
function integer(n,min=0){if(!Number.isSafeInteger(n)||n<min)throw new RangeError('INVALID_AMOUNT');return BigInt(n)}
function asNumber(n){if(n<0n||n>MAX)throw new RangeError('INVALID_AMOUNT');return Number(n)}
function divide(n,d,rounding){if(n%d===0n)return n/d;if(rounding==='floor')return n/d;if(rounding==='half_up')return (n+d/2n)/d;throw new RangeError('ROUNDING_REQUIRED')}
export function quoteAmbassador({baseFcfa,rule,rounding}){
 const base=integer(baseFcfa,1);
 if(!rule||typeof rule.version!=='string'||!rule.version.trim()||!['fixed_discount','percentage_discount','preferred_price'].includes(rule.kind))throw new RangeError('INVALID_RULE');
 if(rounding!==undefined&&!['floor','half_up'].includes(rounding))throw new RangeError('INVALID_ROUNDING');
 const value=integer(rule.value,1);
 let price;
 if(rule.kind==='fixed_discount')price=base-value;
 else if(rule.kind==='preferred_price')price=value;
 else {if(value>=10000n)throw new RangeError('INVALID_DISCOUNT');price=base-divide(base*value,10000n,rounding)}
 if(price<=0n||price>=base)throw new RangeError('INVALID_DISCOUNT');
 const commission=divide(price*1000n,10000n,rounding);
 return Object.freeze({ruleVersion:rule.version,baseFcfa:asNumber(base),payableFcfa:asNumber(price),discountFcfa:asNumber(base-price),commissionFcfa:asNumber(commission),naxaBeforeChargesFcfa:asNumber(price-commission)});
}
