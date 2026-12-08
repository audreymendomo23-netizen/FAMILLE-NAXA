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
