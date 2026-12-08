// Candidate contract for the future transactional B2B RPC. Not an authorization system.
// Quantities use PostgreSQL numeric(20,6) decimal strings, never binary floats.
const amount=v=>{if(typeof v!=='string'||!/^(?:0|[1-9][0-9]{0,13})(?:\.[0-9]{1,6})?$/.test(v))throw Error('INVALID_QUANTITY');const [a,b='']=v.split('.');return BigInt(a)*1000000n+BigInt(b.padEnd(6,'0'))};
const format=v=>{const a=v/1000000n,b=(v%1000000n).toString().padStart(6,'0').replace(/0+$/,'');return a.toString()+(b?'.'+b:'')};
export function fulfillmentBalance({accepted,shipped,received}){
 const a=amount(accepted),s=amount(shipped),r=amount(received);
 if(a<=0n||s>a||r>s)throw Error('INVALID_FULFILLMENT');
 return {toShip:format(a-s),inTransit:format(s-r),received:format(r),complete:r===a};
}
const edges={
 draft:{submitted:'buyer'},queued_offline:{submitted:'buyer'},submitted:{waiting_supplier_approval:'seller'},waiting_supplier_approval:{supplier_accepted:'seller',supplier_rejected:'seller'},supplier_accepted:{waiting_buyer_confirmation:'seller',confirmed:'seller'},waiting_buyer_confirmation:{confirmed:'buyer'},confirmed:{preparing:'seller'},preparing:{partially_shipped:'seller',shipped:'seller'},partially_shipped:{partially_shipped:'seller',shipped:'seller',partially_delivered:'buyer'},shipped:{partially_delivered:'buyer',delivered:'buyer'},partially_delivered:{partially_shipped:'seller',shipped:'seller',partially_delivered:'buyer',delivered:'buyer'}
};
// For normal forward fulfillment only. Cancellation, dispute, returns and accounting require separate audited contracts.
// Facts must originate in locked server transaction; no authority comes from client input.
export function validateForwardTrade({from,to,side,linkActive,supplierApproval,buyerApproval,termsChanged,lines}){
 if(linkActive!==true||!Object.hasOwn(edges,from)||!Object.hasOwn(edges[from],to)||edges[from][to]!==side)return false;
 if(typeof termsChanged!=='boolean')return false;
 if(to==='waiting_buyer_confirmation'&&!termsChanged)return false;
 if(to==='confirmed'&&(supplierApproval!==true||(termsChanged&&(buyerApproval!==true||side!=='buyer'))||(!termsChanged&&side!=='seller')))return false;
 if(['preparing','partially_shipped','shipped','partially_delivered','delivered'].includes(to)){
  if(supplierApproval!==true||(termsChanged&&buyerApproval!==true)||!Array.isArray(lines)||!lines.length)return false;
  try{const b=lines.map(fulfillmentBalance);if(to==='delivered'&&!b.every(x=>x.complete))return false;if(to==='shipped'&&!b.every(x=>x.toShip==='0'))return false;if(to==='partially_shipped'&&(!b.some(x=>x.toShip!=='0')||!b.some(x=>x.inTransit!=='0'||x.received!=='0')))return false;if(to==='partially_delivered'&&(!b.some(x=>x.received!=='0')||b.every(x=>x.complete)))return false}catch{return false}
 }
 return true;
}


// C05/P2: pure, integer-count planning for one consigned-container logistics leg.
// Server must bind snapshots and order to authorized scopes, lock rows, persist receipts
// and apply both sides atomically. This function neither grants rights nor writes stock.
const containerCount=v=>{if(!Number.isSafeInteger(v)||v<0||v>1000000000)throw Error('INVALID_CONTAINER_COUNT');return v};
const containerText=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=160;
function containerKey(c){
 if(!c||!['gas_cylinders','beverages'].includes(c.family)||!['full','empty'].includes(c.state)||![c.brand,c.capacity,c.ownerRef,c.packagingRef].every(containerText))throw Error('INVALID_CONTAINER_IDENTITY');
 return JSON.stringify([c.family,c.brand,c.capacity,c.ownerRef,c.packagingRef,c.state]);
}
function containerStock(s){
 if(!s||!containerText(s.balanceId))throw Error('INVALID_CONTAINER_BALANCE');
 const key=containerKey(s.container);
 const onHand=containerCount(s.onHand),reserved=containerCount(s.reserved),quarantine=containerCount(s.quarantine);
 if(reserved+quarantine>onHand)throw Error('INVALID_CONTAINER_BALANCE');
 return {key,onHand,reserved,quarantine};
}
export function consignedLegBalance(leg){
 if(!leg)throw Error('INVALID_CONTAINER_LEG');
 const accepted=containerCount(leg.accepted),reserved=containerCount(leg.reserved),shipped=containerCount(leg.shipped),received=containerCount(leg.received),released=containerCount(leg.released);
 if(accepted===0||received>shipped||reserved+shipped+released>accepted)throw Error('INVALID_CONTAINER_LEG');
 return {unallocated:accepted-reserved-shipped-released,reserved,inTransit:shipped-received,received,released,complete:received+released===accepted};
}
export function planConsignedLeg({action,quantity,damagedQuantity=0,leg,source,destination}){
 const q=containerCount(quantity),damaged=containerCount(damagedQuantity);
 const a=containerStock(source),b=containerStock(destination),before=consignedLegBalance(leg);
 if(source.balanceId===destination.balanceId||a.key!==b.key||containerKey(leg.container)!==a.key)throw Error('CONTAINER_MAPPING_REQUIRED');
 if(q===0||damaged>q||(action!=='receive'&&damaged!==0)||before.reserved>a.reserved)throw Error('INVALID_CONTAINER_MOVEMENT');
 const next={...leg},from={onHand:a.onHand,reserved:a.reserved,quarantine:a.quarantine},to={onHand:b.onHand,reserved:b.reserved,quarantine:b.quarantine};
 switch(action){
  case 'reserve':
   if(q>before.unallocated||q>a.onHand-a.reserved-a.quarantine)throw Error('CONTAINER_STOCK_INSUFFICIENT');
   from.reserved+=q;next.reserved+=q;break;
  case 'ship':
   if(q>before.reserved||q>a.reserved)throw Error('CONTAINER_RESERVATION_INSUFFICIENT');
   from.onHand-=q;from.reserved-=q;next.reserved-=q;next.shipped+=q;break;
  case 'receive':
   if(q>before.inTransit)throw Error('CONTAINER_OVERRECEIPT');
   to.onHand+=q;to.quarantine+=damaged;next.received+=q;break;
  case 'release':
   if(q>before.reserved||q>a.reserved)throw Error('CONTAINER_RESERVATION_INSUFFICIENT');
   from.reserved-=q;next.reserved-=q;next.released+=q;break;
  case 'cancel-unallocated':
   if(q>before.unallocated)throw Error('INVALID_CONTAINER_MOVEMENT');
   next.released+=q;break;
  default:throw Error('INVALID_CONTAINER_ACTION');
 }
 const after=consignedLegBalance(next);
 containerStock({...source,...from});containerStock({...destination,...to});
 if(a.onHand+b.onHand+before.inTransit!==from.onHand+to.onHand+after.inTransit)throw Error('CONTAINER_CONSERVATION_FAILED');
 return {leg:next,source:{...source,...from},destination:{...destination,...to},balance:after};
}
