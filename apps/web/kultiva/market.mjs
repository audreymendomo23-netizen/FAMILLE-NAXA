// Adapted from NAXA/BOOTIK stock scoping and duo purchase order integer arithmetic.
// Local-only commerce: no buyer account, public publication, payment, or external order.
const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
const text=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=120;
const positive=v=>Number.isSafeInteger(v)&&v>0;
const no=reason=>({ok:false,reason});
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
export const marketState=s=>({offers:s.offers??[],orders:s.orders??[]});
export function lotAvailability(s,farmId,lotId){
 const harvest=s.events.find(x=>x.id===lotId&&x.farmId===farmId&&x.type==='harvest'&&x.unit==='g');
 if(!harvest)return null;
 const {offers}=marketState(s);
 const allocated=offers.filter(x=>x.farmId===farmId&&x.lotId===lotId&&x.state==='open').reduce((n,x)=>n+BigInt(x.quantityG),0n);
 const transformed=(s.batches??[]).filter(x=>x.farmId===farmId&&x.lotId===lotId).reduce((n,x)=>n+BigInt(x.inputG),0n);
 const free=BigInt(harvest.quantity)-allocated-transformed;
 if(free<0n)return null;
 return {lotId,farmId,harvestG:harvest.quantity,availableG:Number(free),cycleId:harvest.cycleId};
}
export function offerAvailability(s,offer){
 const {orders}=marketState(s);
 const used=orders.filter(x=>x.offerId===offer.id&&x.farmId===offer.farmId&&x.state!=='cancelled').reduce((n,x)=>n+BigInt(x.quantityG),0n);
 const free=BigInt(offer.quantityG)-used;
 return free>=0n?Number(free):null;
}
export function priceTotal(quantityG,priceXafPerKg){
 if(!positive(quantityG)||!positive(priceXafPerKg))return null;
 const n=BigInt(quantityG)*BigInt(priceXafPerKg);
 if(n%1000n!==0n||n/1000n>BigInt(Number.MAX_SAFE_INTEGER))return null;
 return Number(n/1000n);
}
export function applyMarket(s,c){
 if(!s||s.schema!==1||!c||!['id','farmId','entityId'].every(k=>validId(c[k]))||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0)return no('INVALID_COMMAND');
 const prev=s.outbox.find(x=>x.id===c.id);
 if(prev)return JSON.stringify(stable(prev.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 if(!s.farms.some(x=>x.id===c.farmId))return no('UNKNOWN_FARM');
 const p=c.payload??{};let {offers,orders}=marketState(s);
 const offer=offers.find(x=>x.id===(p.offerId??c.entityId)&&x.farmId===c.farmId);
 const order=orders.find(x=>x.id===c.entityId&&x.farmId===c.farmId);
 switch(c.kind){
 case 'offer.create':{
  const lot=lotAvailability(s,c.farmId,p.lotId);
  if(c.expectedVersion!==0||offers.some(x=>x.id===c.entityId)||!lot||!positive(p.quantityG)||p.quantityG>lot.availableG||!text(p.title)||priceTotal(p.quantityG,p.priceXafPerKg)===null)return no('INVALID_OFFER');
  offers=[...offers,{id:c.entityId,farmId:c.farmId,lotId:p.lotId,title:p.title.trim(),quantityG:p.quantityG,priceXafPerKg:p.priceXafPerKg,state:'open',version:1}];break;}
 case 'offer.cancel':
  if(!offer||offer.id!==c.entityId||offer.state!=='open')return no('INVALID_OFFER');
  if(offer.version!==c.expectedVersion)return no('VERSION_CONFLICT');
  if(orders.some(x=>x.offerId===offer.id&&x.state!=='cancelled'))return no('ORDER_EXISTS');
  offers=offers.map(x=>x.id===offer.id?{...x,state:'cancelled',version:x.version+1}:x);break;
 case 'order.reserve':{
  if(!offer||offer.state!=='open'||orders.some(x=>x.id===c.entityId)||!text(p.buyerAlias)||!positive(p.quantityG))return no('INVALID_ORDER');
  if(offer.version!==c.expectedVersion)return no('VERSION_CONFLICT');
  const remaining=offerAvailability(s,offer),total=priceTotal(p.quantityG,offer.priceXafPerKg);
  if(remaining===null||p.quantityG>remaining||total===null)return no('INSUFFICIENT_OR_INVALID_QUANTITY');
  orders=[...orders,{id:c.entityId,farmId:c.farmId,offerId:offer.id,lotId:offer.lotId,buyerAlias:p.buyerAlias.trim(),quantityG:p.quantityG,totalXaf:total,state:'reserved',paymentState:'unverified',version:1}];
  offers=offers.map(x=>x.id===offer.id?{...x,version:x.version+1}:x);break;}
 case 'order.cancel':case 'order.deliver':{
  if(!order||order.state!=='reserved')return no('INVALID_ORDER');
  if(order.version!==c.expectedVersion)return no('VERSION_CONFLICT');
  if(c.kind==='order.deliver'&&!text(p.reference))return no('DELIVERY_REFERENCE_REQUIRED');
  const next=c.kind==='order.cancel'?'cancelled':'delivered';
  orders=orders.map(x=>x.id===order.id?{...x,state:next,version:x.version+1,...(next==='delivered'?{deliveryReference:p.reference.trim()}:{} )}:x);
  if(next==='cancelled')offers=offers.map(x=>x.id===order.offerId?{...x,version:x.version+1}:x);
  break;}
 default:return no('UNKNOWN_KIND');
 }
 return {ok:true,state:{...s,offers,orders,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function lotTrace(s,farmId,lotId){
 const lot=lotAvailability(s,farmId,lotId);if(!lot)return null;
 const harvest=s.events.find(x=>x.id===lotId&&x.farmId===farmId);
 const cycle=s.cycles.find(x=>x.id===lot.cycleId&&x.farmId===farmId);
 const plot=cycle?s.plots.find(x=>x.id===cycle.plotId&&x.farmId===farmId):null;
 const {offers,orders}=marketState(s);
 return {lotId,harvestDate:harvest.date,crop:cycle?.crop??null,plot:plot?.name??null,harvestG:lot.harvestG,availableG:lot.availableG,offers:offers.filter(x=>x.farmId===farmId&&x.lotId===lotId).map(x=>({id:x.id,state:x.state})),deliveries:orders.filter(x=>x.farmId===farmId&&x.lotId===lotId&&x.state==='delivered').map(x=>({id:x.id,quantityG:x.quantityG,reference:x.deliveryReference})),verification:'local_declaration'};
}
