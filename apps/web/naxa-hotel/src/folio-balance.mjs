// CDC H4. Read-only projection of ordered, authenticated ledger entries; deposit kept separate. Reuses receipt invariant of confirmed status, scope, integer XAF. No fiscal invoice or confirmation.
export function folioBalance({stay,entries}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'review_required',reason});
 if(!stay||!['open','checkout_authorized','closed'].includes(stay.status)||!['id','organizationId','siteId'].every(k=>id(stay[k]))||!Array.isArray(entries))return fail('INVALID_STAY');
 const seen=new Set(),refs=new Set(),charges=new Map(),credits=new Map();
 let gross=0,payments=0,refunds=0,discounts=0,depositHeld=0,depositReturned=0;
 for(const e of entries){
  if(!e||!id(e.id)||seen.has(e.id)||e.stayId!==stay.id||e.organizationId!==stay.organizationId||e.siteId!==stay.siteId||e.currency!=='XAF'||!Number.isSafeInteger(e.amount)||e.amount<=0||!id(e.actorId)||!id(e.departmentId))return fail('INVALID_OR_DUPLICATE_ENTRY');
  seen.add(e.id);
  if(e.status==='pending')continue;
  if(e.status!=='confirmed')return fail('INVALID_STATUS');
  if(!id(e.sourceRef)||!id(e.sourceApp))return fail('MISSING_SOURCE');
  const key=JSON.stringify([e.sourceApp,e.sourceRef]);
  if(refs.has(key))return fail('DUPLICATE_SOURCE');refs.add(key);
  switch(e.kind){
   case 'charge':gross+=e.amount;charges.set(e.id,e.amount);break;
   case 'payment':payments+=e.amount;credits.set(e.id,e.amount);break;
   case 'discount':if(!id(e.approvalId)||!id(e.reason)||!charges.has(e.targetId)||e.amount>charges.get(e.targetId))return fail('INVALID_DISCOUNT');charges.set(e.targetId,charges.get(e.targetId)-e.amount);discounts+=e.amount;break;
   case 'refund':if(!id(e.approvalId)||!id(e.reason)||!credits.has(e.targetId)||e.amount>credits.get(e.targetId))return fail('INVALID_REFUND');credits.set(e.targetId,credits.get(e.targetId)-e.amount);refunds+=e.amount;break;
   case 'deposit_held':depositHeld+=e.amount;break;
   case 'deposit_returned':if(!id(e.approvalId)||!id(e.reason)||e.amount>depositHeld-depositReturned)return fail('INVALID_DEPOSIT_RETURN');depositReturned+=e.amount;break;
   default:return fail('INVALID_KIND');
  }
  if(![gross,payments,refunds,discounts,depositHeld,depositReturned].every(Number.isSafeInteger))return fail('OVERFLOW');
 }
 const balance=gross-discounts-(payments-refunds);
 if(!Number.isSafeInteger(balance))return fail('OVERFLOW');
 return {status:'calculated',currency:'XAF',gross,discounts,netCharges:gross-discounts,payments,refunds,balance,amountDue:Math.max(balance,0),credit:Math.max(-balance,0),depositOutstanding:depositHeld-depositReturned};
}
