// Adapted from NAXA/BOOTIK stock scoping and duo purchase order integer arithmetic.
// Local-only commerce: no buyer account, public publication, payment, or external order.
const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
const text=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=120;
const positive=v=>Number.isSafeInteger(v)&&v>0;
const no=reason=>({ok:false,reason});
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
export const formalLotRecall=(s,farmId,lotId)=>(s.launchDossiers??[]).some(x=>x.farmId===farmId&&x.domain==='recall'&&x.fields.f0===lotId&&x.status==='reviewed_local');
export const activeStorageIncident=row=>row.history.filter(h=>h.type==='conservation_incident'&&!row.history.some(r=>r.type==='conservation_close'&&r.incidentReference===h.reference)).at(-1);
export const incidentOrigin=(s,row)=>row.sourceKind==='harvest'?row.sourceId:row.sourceKind==='batch'?(s.batches??[]).find(b=>b.farmId===row.farmId&&b.id===row.sourceId)?.lotId:null;
export const conservationLotHeld=(s,farmId,lotId)=>typeof lotId==='string'&&(s.foodStorage??[]).some(row=>row.farmId===farmId&&incidentOrigin(s,row)===lotId&&!!activeStorageIncident(row));
export const lotHeld=(s,farmId,lotId)=>formalLotRecall(s,farmId,lotId)||conservationLotHeld(s,farmId,lotId);
export const deliveredQuantity=o=>o.deliveredG??(o.state==='delivered'?o.quantityG:0);
export const deliveredAmount=o=>o.deliveredXaf??(o.state==='delivered'?o.totalXaf:0);
export const allocatedQuantity=o=>o.state==='remainder_cancelled'?deliveredQuantity(o):o.quantityG;
export const marketState=s=>({offers:s.offers??[],orders:s.orders??[]});
export function lotAvailability(s,farmId,lotId){
 const harvest=s.events.find(x=>x.id===lotId&&x.farmId===farmId&&x.type==='harvest'&&x.unit==='g');
 if(!harvest)return null;
 const {offers}=marketState(s);
 const allocated=offers.filter(x=>x.farmId===farmId&&x.lotId===lotId).reduce((n,x)=>n+(x.state==='open'?BigInt(x.quantityG):x.state==='closed'?(s.orders??[]).filter(o=>o.farmId===farmId&&o.offerId===x.id).reduce((a,o)=>a+BigInt(deliveredQuantity(o)),0n):0n),0n);
 const transformed=(s.batches??[]).filter(x=>x.farmId===farmId&&x.lotId===lotId).reduce((n,x)=>n+BigInt(x.inputG),0n);
 const stored=(s.foodStorage??[]).filter(x=>x.farmId===farmId&&x.sourceKind==='harvest'&&x.sourceId===lotId).reduce((n,x)=>n+BigInt(x.remainingG)+BigInt(x.lossG??0),0n);
 const collected=(s.collectionRoutes??[]).flatMap(x=>x.stops).filter(x=>x.sourceFarmId===farmId&&x.lotId===lotId).reduce((n,x)=>n+BigInt(x.collectedG??0)-BigInt(x.returnedG??0),0n);
 const free=BigInt(harvest.quantity)-allocated-transformed-stored-collected;
 if(free<0n)return null;
 return {lotId,farmId,harvestG:harvest.quantity,availableG:lotHeld(s,farmId,lotId)?0:Number(free),held:lotHeld(s,farmId,lotId),cycleId:harvest.cycleId};
}
export function offerAvailability(s,offer){
 if(offer.state!=='open'||lotHeld(s,offer.farmId,offer.lotId))return 0;
 const {orders}=marketState(s);
 const used=orders.filter(x=>x.offerId===offer.id&&x.farmId===offer.farmId&&x.state!=='cancelled').reduce((n,x)=>n+BigInt(allocatedQuantity(x)),0n);
 const free=BigInt(offer.quantityG)-used;
 return free>=0n?Number(free):null;
}
export function substitutionOffers(s,o){
 if(o.state!=='reserved'||deliveredQuantity(o)!==0)return [];
 const old=(s.offers??[]).find(x=>x.id===o.offerId&&x.farmId===o.farmId&&x.state==='open');if(!old)return [];
 const crop=lot=>{const h=s.events.find(x=>x.id===lot&&x.farmId===o.farmId&&x.type==='harvest');return h?s.cycles.find(x=>x.id===h.cycleId&&x.farmId===o.farmId)?.crop.trim().toLowerCase():null};
 const original=crop(o.lotId);if(!original)return [];
 return (s.offers??[]).filter(x=>x.farmId===o.farmId&&x.id!==old.id&&x.lotId!==old.lotId&&x.priceXafPerKg===old.priceXafPerKg&&x.title.trim().toLowerCase()===old.title.trim().toLowerCase()&&crop(x.lotId)===original&&(offerAvailability(s,x)??0)>=o.quantityG);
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
 case 'offer.close':
  if(!offer||offer.id!==c.entityId||offer.state!=='open'||offer.version!==c.expectedVersion||orders.some(x=>x.offerId===offer.id&&['reserved','partial'].includes(x.state))||!text(p.reference))return no('OFFER_NOT_READY');
  offers=offers.map(x=>x.id===offer.id?{...x,state:'closed',version:x.version+1,closeReference:p.reference.trim()}:x);break;
 case 'order.reserve':{
  if(!offer||offer.state!=='open'||orders.some(x=>x.id===c.entityId)||!text(p.buyerAlias)||!positive(p.quantityG))return no('INVALID_ORDER');
  if(offer.version!==c.expectedVersion)return no('VERSION_CONFLICT');
  const remaining=offerAvailability(s,offer),total=priceTotal(p.quantityG,offer.priceXafPerKg);
  if(remaining===null||p.quantityG>remaining||total===null)return no('INSUFFICIENT_OR_INVALID_QUANTITY');
  orders=[...orders,{id:c.entityId,farmId:c.farmId,offerId:offer.id,lotId:offer.lotId,buyerAlias:p.buyerAlias.trim(),quantityG:p.quantityG,totalXaf:total,state:'reserved',paymentState:'unverified',version:1}];
  offers=offers.map(x=>x.id===offer.id?{...x,version:x.version+1}:x);break;}
 case 'order.substitute':{
  const old=order&&offers.find(x=>x.id===order.offerId&&x.farmId===c.farmId),target=order&&substitutionOffers(s,order).find(x=>x.id===p.offerId);
  if(!order||!old||!target||order.version!==c.expectedVersion||target.version!==p.offerVersion||p.confirm!==true||!text(p.reference)||!Number.isSafeInteger(old.version+1)||!Number.isSafeInteger(target.version+1)||!Number.isSafeInteger(order.version+1)||order.paymentState!=='unverified'||priceTotal(order.quantityG,target.priceXafPerKg)!==order.totalXaf||(order.substitutions??[]).some(x=>x.reference.toLowerCase()===p.reference.trim().toLowerCase()))return no('INVALID_SUBSTITUTION');
  orders=orders.map(x=>x.id===order.id?{...x,offerId:target.id,lotId:target.lotId,version:x.version+1,substitutions:[...(x.substitutions??[]),{fromOfferId:old.id,fromLotId:old.lotId,toOfferId:target.id,toLotId:target.lotId,quantityG:x.quantityG,totalXaf:x.totalXaf,reference:p.reference.trim()}]}:x);
  offers=offers.map(x=>x.id===old.id||x.id===target.id?{...x,version:x.version+1}:x);break;}
 case 'order.partial':{
  if(!order||!['reserved','partial'].includes(order.state)||order.version!==c.expectedVersion||lotHeld(s,c.farmId,order.lotId)||!positive(p.quantityG)||!text(p.reference))return no('INVALID_PARTIAL_DELIVERY');
  const offer=offers.find(x=>x.id===order.offerId&&x.farmId===c.farmId),prior=deliveredQuantity(order),remaining=order.quantityG-prior;
  const amount=offer?priceTotal(p.quantityG,offer.priceXafPerKg):null;
  if(p.quantityG>remaining||amount===null||!Number.isSafeInteger(deliveredAmount(order)+amount)||(order.deliveryParts??[]).some(x=>x.reference===p.reference.trim()))return no('INVALID_PARTIAL_QUANTITY');
  const deliveredG=prior+p.quantityG,deliveredXaf=deliveredAmount(order)+amount;
  orders=orders.map(x=>x.id===order.id?{...x,state:deliveredG===order.quantityG?'delivered':'partial',deliveredG,deliveredXaf,deliveryReference:p.reference.trim(),deliveryParts:[...(x.deliveryParts??[]),{quantityG:p.quantityG,amountXaf:amount,reference:p.reference.trim()}],version:x.version+1}:x);break;}
 case 'order.cancelRemainder':{
  if(!order||order.state!=='partial'||order.version!==c.expectedVersion||!text(p.reference)||deliveredQuantity(order)<=0||deliveredQuantity(order)>=order.quantityG)return no('INVALID_REMAINDER');
  orders=orders.map(x=>x.id===order.id?{...x,state:'remainder_cancelled',remainderCancelReference:p.reference.trim(),version:x.version+1}:x);
  offers=offers.map(x=>x.id===order.offerId&&x.farmId===c.farmId?{...x,version:x.version+1}:x);break;}
 case 'order.cancel':case 'order.deliver':{
  if(!order||order.state!=='reserved')return no('INVALID_ORDER');
  if(order.version!==c.expectedVersion)return no('VERSION_CONFLICT');
  if(c.kind==='order.deliver'&&(lotHeld(s,c.farmId,order.lotId)||!text(p.reference)))return no('DELIVERY_REFERENCE_REQUIRED');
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
 return {lotId,harvestDate:harvest.date,crop:cycle?.crop??null,plot:plot?.name??null,harvestG:lot.harvestG,availableG:lot.availableG,offers:offers.filter(x=>x.farmId===farmId&&x.lotId===lotId).map(x=>({id:x.id,state:x.state})),deliveries:orders.filter(x=>x.farmId===farmId&&x.lotId===lotId&&deliveredQuantity(x)>0).map(x=>({id:x.id,quantityG:deliveredQuantity(x),reference:x.deliveryReference})),held:lot.held,verification:'local_declaration'};
}
