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
export function lotLocation(s,lot){return (s.inputLotMoves??[]).filter(x=>x.farmId===lot.farmId&&x.inputId===lot.inputId&&x.lotId===lot.id&&x.type==='relocation').at(-1)?.destination??null}
export function applyInputLots(s,c){
 if(s?.schema!==1||![c?.id,c?.entityId,c?.farmId].every(id))return no('INVALID_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);if(prior)return JSON.stringify(stable(prior.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{},item=(s.inputs??[]).find(x=>x.id===p.inputId&&x.farmId===c.farmId),lots=s.inputLots??[],moves=s.inputLotMoves??[];
 if(!item||item.version!==c.expectedVersion||!Number.isSafeInteger(item.version+1)||!day(p.date)||!positive(p.quantity)||!label(p.reference)||moves.some(x=>x.farmId===c.farmId&&x.inputId===item.id&&(x.date>p.date||x.reference.toUpperCase()===p.reference.trim().toUpperCase())))return no('INVALID_LOT_MOVEMENT');
 if(c.kind==='inputlot.relocate'){
  const lot=lots.find(x=>x.id===c.entityId&&x.farmId===c.farmId&&x.inputId===item.id),origin=lot&&lotLocation(s,lot);
  if(!lot||p.date<lot.received||p.quantity!==lot.remaining||p.quantity>item.quantity||!label(p.destination)||p.confirm!==true||p.origin!==origin||(origin!==null&&origin.toUpperCase()===p.destination.trim().toUpperCase()))return no('INVALID_LOT_RELOCATION');
  const movement={id:c.id,farmId:c.farmId,inputId:item.id,lotId:lot.id,type:'relocation',quantity:p.quantity,unit:item.unit,date:p.date,reference:p.reference.trim(),origin,destination:p.destination.trim()};
  return {ok:true,state:{...s,inputs:s.inputs.map(x=>x.id===item.id?{...x,version:x.version+1}:x),inputLotMoves:[...moves,movement],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
 }
 let nextLots,quantity,lotId,cycleId=null,supplier=null,type;
 if(c.kind==='inputlot.receive'){
  if(!label(p.code)||!label(p.supplier)||!day(p.expiry)||p.expiry<p.date||lots.some(x=>x.id===c.entityId||x.farmId===c.farmId&&x.inputId===item.id&&x.code.toUpperCase()===p.code.trim().toUpperCase())||!Number.isSafeInteger(item.quantity+p.quantity))return no('INVALID_LOT_RECEIPT');
  lotId=c.entityId;type='receipt';supplier=p.supplier.trim();quantity=item.quantity+p.quantity;
  nextLots=[...lots,{id:lotId,farmId:c.farmId,inputId:item.id,code:p.code.trim(),received:p.date,expiry:p.expiry,remaining:p.quantity,initial:p.quantity}];
 }else if(['inputlot.issue','inputlot.loss'].includes(c.kind)){
  const lot=lots.find(x=>x.id===c.entityId&&x.farmId===c.farmId&&x.inputId===item.id);
  if(!lot||p.date<lot.received||p.quantity>lot.remaining||p.quantity>item.quantity)return no('INVALID_LOT');
  type=c.kind==='inputlot.issue'?'issue':'loss';
  if(type==='issue'){const cycle=s.cycles.find(x=>x.id===p.cycleId&&x.farmId===c.farmId&&x.status==='active'&&p.date>=x.start);if(!cycle||nextLot(s,item,p.date)?.id!==lot.id)return no('EXPIRED_OR_FEFO_REQUIRED');cycleId=cycle.id;}
  lotId=lot.id;quantity=item.quantity-p.quantity;nextLots=lots.map(x=>x.id===lot.id?{...x,remaining:x.remaining-p.quantity}:x);
 }else return no('UNKNOWN_KIND');
 const movement={id:c.id,farmId:c.farmId,inputId:item.id,lotId,type,quantity:p.quantity,unit:item.unit,date:p.date,reference:p.reference.trim(),cycleId,supplier};
 return {ok:true,state:{...s,inputs:s.inputs.map(x=>x.id===item.id?{...x,quantity,version:x.version+1}:x),inputLots:nextLots,inputLotMoves:[...moves,movement],movements:[...(s.movements??[]),movement],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
