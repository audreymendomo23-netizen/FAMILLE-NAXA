// Kiosko prompts 1.2/1.3. Pure candidate, never changes balances or validates payments.
const money = n => Number.isSafeInteger(n) && n >= 0;
const directions = Object.freeze({deposit:-1,withdrawal:1,float_supply:1});
export function checkFloatTransition({previous,amount,reported,kind} = {}) {
  if(!money(previous)||!money(amount)||amount===0||!money(reported)||!Object.hasOwn(directions,kind)) return 'manual_review';
  const expected=previous+directions[kind]*amount;
  return money(expected)&&expected===reported?'consistent':'manual_review';
}
const fields=['organizationId','locationId','walletId','provider','reference'];
const clean=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s;
export function reconcileExtractedEvents(events) {
  if(!Array.isArray(events)) throw new TypeError('INVALID_EVENTS');
  const groups=new Map(),review=[];
  for(const e of events){
    if(!e||!fields.every(k=>clean(e[k]))||!money(e.amount)||e.amount===0||!money(e.reported)||!clean(e.kind)||!Number.isSafeInteger(e.occurredAt)||e.occurredAt<=0){review.push({reason:'invalid_event'});continue;}
    const key=JSON.stringify(fields.map(k=>e[k]));
    const safe=Object.fromEntries([...fields,'amount','reported','kind','occurredAt'].map(k=>[k,e[k]]));
    const existing=groups.get(key);
    if(!existing)groups.set(key,{event:safe,conflict:false});
    else if(JSON.stringify(existing.event)!==JSON.stringify(safe))existing.conflict=true;
  }
  const ordered=[];
  for(const {event,conflict} of groups.values()) {
    if(conflict)review.push({reason:'conflicting_duplicate',reference:event.reference});
    else ordered.push(event);
  }
  ordered.sort((a,b)=>a.occurredAt-b.occurredAt||JSON.stringify(fields.map(k=>a[k])).localeCompare(JSON.stringify(fields.map(k=>b[k]))));
  return {ordered,review};
}
