import {deliveredAmount} from './market.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const no=reason=>({ok:false,reason});
function eligible(s,e){
 return !e.reversalOf&&!e.sourceOrderId&&!e.sourceAllocationId&&Number.isSafeInteger(e.amountXaf)&&e.amountXaf>0&&
 !s.ledgerEntries.some(x=>x.farmId===e.farmId&&x.reversalOf===e.id)&&
 s.outbox.some(x=>x.command?.kind==='ledger.post'&&x.command.farmId===e.farmId&&x.command.entityId===e.id);
}
export function costSources(s,farmId){
 return (s.ledgerEntries??[]).filter(e=>e.farmId===farmId&&eligible(s,e)).map(e=>{
  const used=[...(s.costAllocations??[]),...(s.productiveCostAllocations??[])].filter(x=>x.farmId===farmId&&x.entryId===e.id).reduce((n,x)=>n+BigInt(x.amountXaf),0n);
  return {id:e.id,reference:e.reference,date:e.date,remainingXaf:(BigInt(e.amountXaf)-used).toString()};
 });
}
export function applyCostAllocation(s,c){
 if(s?.schema!==1||![c?.id,c?.farmId,c?.entityId].every(id)||c.kind!=='costallocation.assign'||c.expectedVersion!==0)return no('INVALID_COMMAND');
 const old=s.outbox.find(x=>x.id===c.id);if(old)return JSON.stringify(stable(old.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{},rows=s.costAllocations??[],source=costSources(s,c.farmId).find(x=>x.id===p.entryId),cy=s.cycles.find(x=>x.farmId===c.farmId&&x.id===p.cycleId);
 if(!source||!cy||p.confirmDistinct!==true||!day(p.date)||p.date<source.date||p.date<cy.start||!Number.isSafeInteger(p.amountXaf)||p.amountXaf<=0||BigInt(p.amountXaf)>BigInt(source.remainingXaf)||!label(p.reference)||rows.some(x=>x.id===c.entityId||x.farmId===c.farmId&&x.reference.toUpperCase()===p.reference.trim().toUpperCase()))return no('INVALID_COST_ALLOCATION');
 const row={id:c.entityId,farmId:c.farmId,entryId:source.id,cycleId:cy.id,amountXaf:p.amountXaf,date:p.date,reference:p.reference.trim(),distinctDeclared:true};
 return {ok:true,state:{...s,costAllocations:[...rows,row],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function cycleCostSummary(s,farmId,cycleId){
 if(!s.cycles.some(x=>x.id===cycleId&&x.farmId===farmId))return null;
 const events=s.events.filter(x=>x.farmId===farmId&&x.cycleId===cycleId),harvest=events.filter(x=>x.type==='harvest'&&x.unit==='g'),lots=new Set(harvest.map(x=>x.id));
 const sum=rows=>rows.reduce((n,x)=>n+BigInt(x),0n);
 const direct=sum(events.filter(x=>x.type==='expense'&&x.unit==='XAF').map(x=>x.quantity)),delivered=sum((s.orders??[]).filter(x=>x.farmId===farmId&&lots.has(x.lotId)).map(deliveredAmount));
 const rows=(s.costAllocations??[]).filter(x=>x.farmId===farmId&&x.cycleId===cycleId),valid=new Set(costSources(s,farmId).map(x=>x.id));
 const indirect=sum(rows.filter(x=>valid.has(x.entryId)).map(x=>x.amountXaf));
 return {harvestG:sum(harvest.map(x=>x.quantity)).toString(),deliveredXaf:delivered.toString(),directXaf:direct.toString(),indirectXaf:indirect.toString(),indicativeDifferenceXaf:(delivered-direct-indirect).toString(),excludedAllocations:rows.filter(x=>!valid.has(x.entryId)).length,verified:false};
}
