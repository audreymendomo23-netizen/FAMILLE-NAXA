// Read-only exact integer projection; cost source is the original physical purchase receipt.
// Never assign invented cost to untracked stock, standalone lots or indirect expenses.
import {untrackedQuantity,lotLocations} from './input-lots.mjs';
export function stockValue(s,farmId){
 const lots=[],locationRows=[];let total=0n,unknownLots=0,invalidLots=0;
 const tracked=(s.inputLots??[]).filter(x=>x.farmId===farmId);
 for(const l of tracked){
  const sources=(s.procurementReceipts??[]).filter(r=>r.farmId===farmId&&r.lotId===l.id);
  if(!sources.length){if(l.remaining>0)unknownLots++;continue}
  const r=sources[0];
  if(sources.length!==1||r.inputId!==l.inputId||!Number.isSafeInteger(r.amountXaf)||r.amountXaf<=0||!Number.isSafeInteger(r.quantityG)||r.quantityG<=0||l.initial!==r.quantityG||!Number.isSafeInteger(l.remaining)||l.remaining<0||l.remaining>l.initial){invalidLots++;continue}
  const cost=BigInt(r.amountXaf),q=BigInt(l.initial),remaining=BigInt(l.remaining);
  const value=cost-(q-remaining)*cost/q;const positions=lotLocations(s,l);if(!positions.length){invalidLots++;continue}total+=value;
  let cumulative=0n,assigned=0n;for(const x of positions){cumulative+=BigInt(x.quantity);const next=remaining?value*cumulative/remaining:0n;locationRows.push({location:x.location,remainingXaf:(next-assigned).toString(),lotId:l.id});assigned=next;}
  lots.push({lotId:l.id,reference:r.reference,location:positions.length===1?positions[0].location:null,remaining:l.remaining,remainingXaf:value.toString(),consumedXaf:(cost-value).toString()});
 }
 const byLocation=[];for(const location of new Set(locationRows.map(x=>x.location))){const rows=locationRows.filter(x=>x.location===location);byLocation.push({location,remainingXaf:rows.reduce((n,x)=>n+BigInt(x.remainingXaf),0n).toString(),lotCount:rows.length});}
 return {lots,byLocation,remainingXaf:total.toString(),unknownLots,invalidLots,untrackedItems:(s.inputs??[]).filter(x=>x.farmId===farmId&&untrackedQuantity(s,x)>0).length,verified:false};
}
