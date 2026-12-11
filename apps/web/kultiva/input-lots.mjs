// Expiry-controlled local stock. Existing untracked stock is not retroactively certified.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const positive=x=>Number.isSafeInteger(x)&&x>0;
const no=reason=>({ok:false,reason});
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const own=(s,item)=>(s.inputLots??[]).filter(x=>x.farmId===item.farmId&&x.inputId===item.id);
export const untrackedQuantity=(s,item)=>Math.max(0,item.quantity-own(s,item).reduce((n,x)=>n+x.remaining,0));
export function nextLot(s,item,date){return own(s,item).filter(x=>x.remaining>0&&x.received<=date&&date<=x.expiry).sort((a,b)=>a.expiry.localeCompare(b.expiry)||a.received.localeCompare(b.received)||(a.id<b.id?-1:a.id>b.id?1:0))[0]??null}
// Whole remaining lot relocation; no second receipt, issue, or financial posting.
// Reconstruct only from the first location movement, preserving legacy pre-location records.
export function lotLocations(s,lot){
 const all=(s.inputLotMoves??[]).filter(x=>x.farmId===lot.farmId&&x.inputId===lot.inputId&&x.lotId===lot.id);
 const first=all.findIndex(x=>['relocation','transfer'].includes(x.type));
 if(first<0)return [{location:null,quantity:lot.remaining}];
 const rows=all.slice(first),debits=new Set(['issue','loss','distribution']);
 const balances=new Map([[null,lot.remaining+rows.filter(x=>debits.has(x.type)).reduce((n,x)=>n+x.quantity,0)]]);
 for(const m of rows){
  if(['relocation','transfer'].includes(m.type)){
   const q=balances.get(m.origin)??0;if(q<m.quantity)return [];
   balances.set(m.origin,q-m.quantity);balances.set(m.destination,(balances.get(m.destination)??0)+m.quantity);
  }else if(debits.has(m.type)){
   const active=[...balances].filter(([,q])=>q>0);
   const origin=Object.hasOwn(m,'origin')?m.origin:active.length===1?active[0][0]:undefined;
   const q=balances.get(origin)??0;if(q<m.quantity)return [];balances.set(origin,q-m.quantity);
  }
 }
 const result=[...balances].filter(([,q])=>q>0).map(([location,quantity])=>({location,quantity}));
 if(result.reduce((n,x)=>n+x.quantity,0)!==lot.remaining)return [];
 return result.length?result:[{location:rows.filter(x=>['relocation','transfer'].includes(x.type)).at(-1)?.destination??null,quantity:0}];
}
export function lotLocation(s,lot){const rows=lotLocations(s,lot);return rows.length===1?rows[0].location:null}
export function locationWithdrawalAllowed(s,lot,quantity,selected,origin){
 const rows=lotLocations(s,lot);return selected?rows.some(x=>x.location===origin&&x.quantity>=quantity):rows.length===1&&rows[0].quantity>=quantity;
}
// Capacity is a declared limit for tracked intrants, never a claim about physical volume or untracked stock.
const units=['g','ml','piece'];
const warehouseKey=x=>x.trim().toUpperCase();
export function warehouseOccupancy(s,farmId,unit,name){
 let occupied=0n;for(const lot of (s.inputLots??[]).filter(x=>x.farmId===farmId)){
  const item=(s.inputs??[]).find(x=>x.id===lot.inputId&&x.farmId===farmId);if(item?.unit!==unit)continue;
  const positions=lotLocations(s,lot);if(!positions.length)return null;
  for(const p of positions)if(p.location!==null&&warehouseKey(p.location)===warehouseKey(name))occupied+=BigInt(p.quantity);
 }return occupied;
}
export function warehouseCapacity(s,w){
 const used=warehouseOccupancy(s,w.farmId,w.unit,w.name);return {used:used?.toString()??null,free:used===null?null:(BigInt(w.capacity)-used).toString(),verified:false};
}
function applyWarehouse(s,c,p){
 const rows=s.inputWarehouses??[],w=rows.find(x=>x.id===c.entityId&&x.farmId===c.farmId);
 if(!s.farms.some(x=>x.id===c.farmId)||!day(p.date)||!label(p.reference)||p.confirm!==true||!positive(p.capacity))return no('INVALID_WAREHOUSE');
 const latest=(s.inputLotMoves??[]).filter(x=>x.farmId===c.farmId).some(x=>x.date>p.date);
 if(latest||rows.some(x=>x.farmId===c.farmId&&x.reference.toUpperCase()===p.reference.trim().toUpperCase()))return no('WAREHOUSE_DATE_OR_REFERENCE');
 let next;
 if(c.kind==='inputlot.warehouseCreate'){
  if(c.expectedVersion!==0||rows.some(x=>x.id===c.entityId)||!label(p.name)||!units.includes(p.unit)||rows.some(x=>x.farmId===c.farmId&&x.unit===p.unit&&warehouseKey(x.name)===warehouseKey(p.name)))return no('INVALID_WAREHOUSE');
  const used=warehouseOccupancy(s,c.farmId,p.unit,p.name);if(used===null||used>BigInt(p.capacity))return no('WAREHOUSE_CAPACITY');
  next=[...rows,{id:c.entityId,farmId:c.farmId,name:p.name.trim(),unit:p.unit,capacity:p.capacity,version:1,date:p.date,reference:p.reference.trim(),history:[]}];
 }else{
  if(!w||w.version!==c.expectedVersion||!Number.isSafeInteger(w.version+1)||p.date<w.date||p.capacity===w.capacity||w.history.some(h=>h.reference.toUpperCase()===p.reference.trim().toUpperCase()))return no('INVALID_WAREHOUSE');
  const used=warehouseOccupancy(s,w.farmId,w.unit,w.name);if(used===null||used>BigInt(p.capacity))return no('WAREHOUSE_CAPACITY');
  next=rows.map(x=>x.id===w.id?{...x,capacity:p.capacity,version:w.version+1,date:p.date,reference:p.reference.trim(),history:[...w.history,{capacity:w.capacity,date:w.date,reference:w.reference}]}:x);
 }
 return {ok:true,state:{...s,inputWarehouses:next,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function applyInputLots(s,c){
 if(s?.schema!==1||![c?.id,c?.entityId,c?.farmId].every(id))return no('INVALID_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);if(prior)return JSON.stringify(stable(prior.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{};if(['inputlot.warehouseCreate','inputlot.warehouseResize'].includes(c.kind))return applyWarehouse(s,c,p);
 const item=(s.inputs??[]).find(x=>x.id===p.inputId&&x.farmId===c.farmId),lots=s.inputLots??[],moves=s.inputLotMoves??[];
 if(!item||item.version!==c.expectedVersion||!Number.isSafeInteger(item.version+1)||!day(p.date)||!positive(p.quantity)||!label(p.reference)||moves.some(x=>x.farmId===c.farmId&&x.inputId===item.id&&(x.date>p.date||x.reference.toUpperCase()===p.reference.trim().toUpperCase())))return no('INVALID_LOT_MOVEMENT');
 if(['inputlot.relocate','inputlot.transfer'].includes(c.kind)){
  const lot=lots.find(x=>x.id===c.entityId&&x.farmId===c.farmId&&x.inputId===item.id),origin=p.origin;
  if(!lot||p.date<lot.received||(c.kind==='inputlot.relocate'&&p.quantity!==lot.remaining)||p.quantity>item.quantity||!label(p.destination)||p.confirm!==true||!locationWithdrawalAllowed(s,lot,p.quantity,true,origin)||(origin!==null&&origin.toUpperCase()===p.destination.trim().toUpperCase()))return no('INVALID_LOT_RELOCATION');
  const registered=(s.inputWarehouses??[]).filter(x=>x.farmId===c.farmId&&x.unit===item.unit);const target=registered.find(x=>warehouseKey(x.name)===warehouseKey(p.destination));
  if(registered.length){if(!target||p.date<target.date)return no('WAREHOUSE_DESTINATION_REQUIRED');const used=warehouseOccupancy(s,c.farmId,item.unit,target.name);if(used===null||used+BigInt(p.quantity)>BigInt(target.capacity))return no('WAREHOUSE_CAPACITY');}
  const destination=target?.name??lotLocations(s,lot).find(x=>x.location!==null&&x.location.toUpperCase()===p.destination.trim().toUpperCase())?.location??p.destination.trim();
  const movement={id:c.id,farmId:c.farmId,inputId:item.id,lotId:lot.id,type:c.kind==='inputlot.relocate'?'relocation':'transfer',quantity:p.quantity,unit:item.unit,date:p.date,reference:p.reference.trim(),origin,destination};
  return {ok:true,state:{...s,inputs:s.inputs.map(x=>x.id===item.id?{...x,version:x.version+1}:x),inputLotMoves:[...moves,movement],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
 }
 let nextLots,quantity,lotId,cycleId=null,supplier=null,type;
 if(c.kind==='inputlot.receive'){
  if(!label(p.code)||!label(p.supplier)||!day(p.expiry)||p.expiry<p.date||lots.some(x=>x.id===c.entityId||x.farmId===c.farmId&&x.inputId===item.id&&x.code.toUpperCase()===p.code.trim().toUpperCase())||!Number.isSafeInteger(item.quantity+p.quantity))return no('INVALID_LOT_RECEIPT');
  lotId=c.entityId;type='receipt';supplier=p.supplier.trim();quantity=item.quantity+p.quantity;
  nextLots=[...lots,{id:lotId,farmId:c.farmId,inputId:item.id,code:p.code.trim(),received:p.date,expiry:p.expiry,remaining:p.quantity,initial:p.quantity}];
 }else if(['inputlot.issue','inputlot.loss'].includes(c.kind)){
  const lot=lots.find(x=>x.id===c.entityId&&x.farmId===c.farmId&&x.inputId===item.id);
  if(!lot||p.date<lot.received||p.quantity>lot.remaining||p.quantity>item.quantity||!locationWithdrawalAllowed(s,lot,p.quantity,Object.hasOwn(p,'origin'),p.origin))return no('INVALID_LOT');
  type=c.kind==='inputlot.issue'?'issue':'loss';
  if(type==='issue'){const cycle=s.cycles.find(x=>x.id===p.cycleId&&x.farmId===c.farmId&&x.status==='active'&&p.date>=x.start);if(!cycle||nextLot(s,item,p.date)?.id!==lot.id)return no('EXPIRED_OR_FEFO_REQUIRED');cycleId=cycle.id;}
  lotId=lot.id;quantity=item.quantity-p.quantity;nextLots=lots.map(x=>x.id===lot.id?{...x,remaining:x.remaining-p.quantity}:x);
 }else return no('UNKNOWN_KIND');
 const movement={id:c.id,farmId:c.farmId,inputId:item.id,lotId,type,quantity:p.quantity,unit:item.unit,date:p.date,reference:p.reference.trim(),cycleId,supplier,...(type!=='receipt'&&Object.hasOwn(p,'origin')?{origin:p.origin}:{})};
 return {ok:true,state:{...s,inputs:s.inputs.map(x=>x.id===item.id?{...x,quantity,version:x.version+1}:x),inputLots:nextLots,inputLotMoves:[...moves,movement],movements:[...(s.movements??[]),movement],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
