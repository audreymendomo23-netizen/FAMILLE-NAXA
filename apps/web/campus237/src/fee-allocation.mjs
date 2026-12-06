// CDC §8: school-configured explicit priority. Pure calculation, no settlement or payment proof.
const money=n=>Number.isSafeInteger(n)&&n>=0;
export function allocateSchoolPayment(amount,items,priority){
 if(!money(amount)||amount===0||!Array.isArray(items)||!Array.isArray(priority)||new Set(priority).size!==priority.length)throw new TypeError('INVALID_ALLOCATION');
 const seen=new Set(),rank=new Map(priority.map((id,i)=>[id,i]));
 for(const item of items){if(!item||typeof item.id!=='string'||!item.id||seen.has(item.id)||!money(item.outstanding)||!rank.has(item.id))throw new TypeError('INVALID_FEE_ITEM');seen.add(item.id);}
 if(priority.length!==items.length)throw new TypeError('INCOMPLETE_PRIORITY');
 let remaining=amount;const allocations=[];
 for(const item of [...items].sort((a,b)=>rank.get(a.id)-rank.get(b.id))){const paid=Math.min(remaining,item.outstanding);if(paid>0)allocations.push({id:item.id,amount:paid});remaining-=paid;}
 return {allocations,unallocated:remaining};
}
