// H7: breakfast entitlement and served register, no customer names.
export function breakfastRegister({organizationId,siteId,date,stays,served,actor}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(Date.parse(x+'T00:00:00Z')).toISOString().slice(0,10)===x;
 if(!id(organizationId)||!id(siteId)||!day(date)||!actor||actor.organizationId!==organizationId||actor.siteId!==siteId||!['service_agent','manager','reception'].includes(actor.role)||!Array.isArray(stays)||!Array.isArray(served))return fail('INVALID_SCOPE');
 const eligible=new Map(),seen=new Set();
 for(const s of stays){if(!s||!id(s.id)||seen.has(s.id)||s.organizationId!==organizationId||s.siteId!==siteId||!id(s.roomId)||!day(s.arrival)||!day(s.departure)||s.arrival>=s.departure||!['open','confirmed','closed','cancelled'].includes(s.status)||!Number.isSafeInteger(s.breakfastGuests)||s.breakfastGuests<0||typeof s.breakfastIncluded!=='boolean')return fail('INVALID_STAY');seen.add(s.id);if(s.status==='open'&&s.breakfastIncluded&&s.arrival<date&&date<=s.departure)eligible.set(s.id,{stayId:s.id,roomId:s.roomId,entitled:s.breakfastGuests,served:0})}
 const events=new Set();for(const e of served){const r=eligible.get(e?.stayId);if(!r||!id(e.id)||events.has(e.id)||e.organizationId!==organizationId||e.siteId!==siteId||e.date!==date||e.status!=='confirmed'||!Number.isSafeInteger(e.quantity)||e.quantity<1||e.quantity>r.entitled-r.served)return fail('SERVING_REVIEW');events.add(e.id);r.served+=e.quantity}
 return {status:'calculated',date,rows:[...eligible.values()].map(r=>({...r,remaining:r.entitled-r.served})),containsGuestNames:false};
}
