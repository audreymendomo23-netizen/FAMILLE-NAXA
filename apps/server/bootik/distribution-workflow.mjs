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


// C05/P3: candidate adapter for native ZIPPLE purchase/stock contracts, not a public endpoint.
// All context, consent and mappings MUST be loaded by an authenticated server, not supplied by clients.
// No direct writes to ZIPPLE tables, no token forwarding, no automatic payment or stock receipt.
const bridgeUuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const bridgeIds=(...v)=>v.every(bridgeUuid);
export function planZipplePurchase({buyer,seller,relationship,order,mappings}){
 if(!buyer||!seller||!relationship||!order||!Array.isArray(mappings))throw Error('BRIDGE_CONTEXT_REQUIRED');
 if(buyer.app!=='ZIPPLE'||seller.app!=='BOOTIK'||buyer.configured!==true||buyer.business_access!==true||
    !(buyer.space==='snack_bar'||(buyer.space==='restaurant'&&buyer.bar_enabled===true))||
    seller.profile!=='boissons_brasseries'||seller.universe!=='distributor'||
    seller.stockAccess!==true||buyer.purchaseAccess!==true||
    !bridgeIds(buyer.organizationId,buyer.siteId,buyer.memberId,seller.organizationId,seller.siteId,seller.activityId,relationship.id)||
    !bridgeIds(relationship.buyerOrganizationId,relationship.buyerSiteId,relationship.sellerOrganizationId,relationship.sellerSiteId,relationship.sellerActivityId)||
    relationship.buyerOrganizationId!==buyer.organizationId||relationship.buyerSiteId!==buyer.siteId||
    relationship.sellerOrganizationId!==seller.organizationId||relationship.sellerSiteId!==seller.siteId||relationship.sellerActivityId!==seller.activityId||
    relationship.active!==true||relationship.buyerConsent!==true||relationship.sellerConsent!==true||relationship.family!=='beverages')throw Error('BRIDGE_SCOPE_DENIED');
 if(!bridgeIds(order.id,order.requestId)||order.buyerOrganizationId!==buyer.organizationId||order.buyerSiteId!==buyer.siteId||
    !Array.isArray(order.lines)||order.lines.length<1||order.lines.length>20)throw Error('BRIDGE_ORDER_INVALID');
 const seen=new Set();const lines=order.lines.map(line=>{
  if(!line||!bridgeUuid(line.ingredientId)||seen.has(line.ingredientId)||
     !Number.isSafeInteger(line.qtyMilli)||line.qtyMilli<1||line.qtyMilli>1000000000||
     !Number.isSafeInteger(line.totalXaf)||line.totalXaf<1||line.totalXaf>2147483647)throw Error('BRIDGE_ORDER_INVALID');
  seen.add(line.ingredientId);
  const matching=mappings.filter(m=>m&&m.ingredientId===line.ingredientId&&m.relationshipId===relationship.id&&m.active===true);
  if(matching.length!==1)throw Error('BRIDGE_MAPPING_REQUIRED');
  const m=matching[0];
  if(!bridgeIds(m.bootikBalanceId,m.bootikItemId)||m.buyerSiteId!==buyer.siteId||m.sellerSiteId!==seller.siteId||
     m.sellerActivityId!==seller.activityId||m.family!=='beverages'||
     typeof m.zippleUnit!=='string'||!m.zippleUnit||typeof m.bootikBaseUnit!=='string'||!m.bootikBaseUnit||
     line.unit!==m.zippleUnit||!Number.isSafeInteger(m.zippleMilliPerBootikUnit)||m.zippleMilliPerBootikUnit<1||
     !Number.isSafeInteger(m.priceFcfa)||m.priceFcfa<0||m.priceFcfa>999999999999)throw Error('BRIDGE_MAPPING_REQUIRED');
  const milli=BigInt(line.qtyMilli),ratio=BigInt(m.zippleMilliPerBootikUnit);
  // Full packages/containers only, with an exact agreed price; never round fractions.
  if(milli%ratio!==0n)throw Error('BRIDGE_FRACTIONAL_PACKAGE');
  const quantity=milli/ratio,total=quantity*BigInt(m.priceFcfa);
  if(quantity<1n||quantity>999999999n||total!==BigInt(line.totalXaf))throw Error('BRIDGE_PRICE_MISMATCH');
  return {ingredientId:line.ingredientId,bootikBalanceId:m.bootikBalanceId,bootikItemId:m.bootikItemId,
   quantity:quantity.toString(),unit:m.bootikBaseUnit,price_fcfa:String(m.priceFcfa),total_fcfa:total.toString(),zipple_qty_milli:line.qtyMilli};
 });
 if(new Set(lines.map(l=>l.bootikBalanceId)).size!==lines.length)throw Error('BRIDGE_MAPPING_REQUIRED');
 return {version:1,buyerApp:'ZIPPLE',sellerApp:'BOOTIK',relationshipId:relationship.id,sourceOrderId:order.id,requestId:order.requestId,
  buyerOrganizationId:buyer.organizationId,buyerSiteId:buyer.siteId,sellerOrganizationId:seller.organizationId,sellerSiteId:seller.siteId,sellerActivityId:seller.activityId,
  state:'requires_supplier_approval',lines};
}
