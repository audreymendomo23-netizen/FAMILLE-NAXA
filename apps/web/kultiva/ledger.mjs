import {deliveredAmount} from './market.mjs';
// Local operational journal; not a certified SYSCOHADA ledger or payment confirmation.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const account=x=>typeof x==='string'&&/^[A-Z0-9][A-Z0-9_-]{0,19}$/.test(x);
const no=reason=>({ok:false,reason});
// Source identity is the order and immutable delivery part index, not a user-entered amount.
export function deliverySources(s,farmId){
 const out=[];
 for(const o of (s.orders??[]).filter(x=>x.farmId===farmId&&deliveredAmount(x)>0)){
  const parts=o.deliveryParts?.length?o.deliveryParts:[{amountXaf:deliveredAmount(o),reference:o.deliveryReference}];
  parts.forEach((p,i)=>{if(Number.isSafeInteger(p.amountXaf)&&p.amountXaf>0&&label(p.reference))out.push({orderId:o.id,part:i,reference:p.reference,amountXaf:p.amountXaf,recognized:(s.ledgerEntries??[]).some(e=>e.farmId===farmId&&e.sourceOrderId===o.id&&e.sourcePart===i)})});
 }return out;
}
// Costs are calculated in immutable journal order, not rounded independently.
export function distributionSources(s,farmId){
 const result=[];
 for(const r of (s.procurementReceipts??[]).filter(x=>x.farmId===farmId)){
  if(!Number.isSafeInteger(r.amountXaf)||r.amountXaf<=0||!Number.isSafeInteger(r.quantityG)||r.quantityG<=0)continue;
  let prior=0n;const total=BigInt(r.amountXaf),qty=BigInt(r.quantityG);
  for(const a of (s.procurementAllocations??[]).filter(x=>x.farmId===farmId&&x.receiptId===r.id)){
   if(!Number.isSafeInteger(a.quantityG)||a.quantityG<=0||prior+BigInt(a.quantityG)>qty)break;
   const next=prior+BigInt(a.quantityG),cost=next*total/qty-prior*total/qty;prior=next;
   result.push({allocationId:a.id,date:a.date,reference:a.reference,amountXaf:Number(cost),recognized:(s.ledgerEntries??[]).some(x=>x.farmId===farmId&&x.sourceAllocationId===a.id)});
  }
 }
 return result;
}
export function applyLedger(s,c){
 if(s?.schema!==1||!c||![c.id,c.farmId,c.entityId].every(id)||c.expectedVersion!==0)return no('INVALID_COMMAND');
 const prior=s.outbox.find(e=>e.id===c.id);if(prior)return JSON.stringify(prior.command)===JSON.stringify(c)?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 if(!s.farms.some(f=>f.id===c.farmId))return no('INVALID_FARM');
 const entries=s.ledgerEntries??[],closures=s.ledgerClosures??[],p=c.payload??{};
 const own=entries.filter(e=>e.farmId===c.farmId),closed=closures.filter(e=>e.farmId===c.farmId);
 if(!date(p.date)||!label(p.reference)||own.some(e=>e.reference.toUpperCase()===p.reference.trim().toUpperCase())||closed.some(e=>e.reference.toUpperCase()===p.reference.trim().toUpperCase()))return no('INVALID_REFERENCE_OR_DATE');
 if(closed.some(e=>p.date<=e.date))return no('PERIOD_CLOSED');
 let next;
 if(c.kind==='ledger.close'){
  if(closures.some(e=>e.id===c.entityId)||!own.some(e=>e.date<=p.date))return no('INVALID_CLOSE');
  next={...s,ledgerClosures:[...closures,{id:c.entityId,farmId:c.farmId,date:p.date,reference:p.reference.trim()}]};
 }else{
  if(entries.some(e=>e.id===c.entityId))return no('DUPLICATE_ENTRY');
  let debit,credit,amountXaf,reversalOf=null,source={};
  if(c.kind==='ledger.post'){({debit,credit,amountXaf}=p);if(!account(debit)||!account(credit)||debit===credit||!Number.isSafeInteger(amountXaf)||amountXaf<=0)return no('INVALID_ENTRY');}
  else if(c.kind==='ledger.delivery'){
   const part=deliverySources(s,c.farmId).find(x=>x.orderId===p.orderId&&x.part===p.part);
   if(!part||part.recognized||!account(p.debit)||!account(p.credit)||p.debit===p.credit)return no('INVALID_DELIVERY_SOURCE');
   debit=p.debit;credit=p.credit;amountXaf=part.amountXaf;source={sourceOrderId:part.orderId,sourcePart:part.part};
  }else if(c.kind==='ledger.distribution'){
   const x=distributionSources(s,c.farmId).find(x=>x.allocationId===p.allocationId);
   if(!x||x.recognized||x.amountXaf<=0||p.date<x.date||!account(p.debit)||!account(p.credit)||p.debit===p.credit)return no('INVALID_DISTRIBUTION_SOURCE');
   debit=p.debit;credit=p.credit;amountXaf=x.amountXaf;source={sourceAllocationId:x.allocationId};
  }else if(c.kind==='ledger.reverse'){
   const original=own.find(e=>e.id===p.originalId);
   if(!original||original.reversalOf||own.some(e=>e.reversalOf===original.id)||p.date<original.date)return no('INVALID_REVERSAL');
   debit=original.credit;credit=original.debit;amountXaf=original.amountXaf;reversalOf=original.id;
  }else return no('UNKNOWN_KIND');
  next={...s,ledgerEntries:[...entries,{id:c.entityId,farmId:c.farmId,date:p.date,reference:p.reference.trim(),debit,credit,amountXaf,reversalOf,...source}]};
 }
 return {ok:true,state:{...next,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function ledgerBalances(s,farmId){
 const a=new Map();for(const e of (s.ledgerEntries??[]).filter(e=>e.farmId===farmId)){const n=BigInt(e.amountXaf);a.set(e.debit,(a.get(e.debit)??0n)+n);a.set(e.credit,(a.get(e.credit)??0n)-n)}
 return [...a].sort(([a],[b])=>a.localeCompare(b)).map(([account,netDebit])=>({account,netDebitXaf:String(netDebit)}));
}
