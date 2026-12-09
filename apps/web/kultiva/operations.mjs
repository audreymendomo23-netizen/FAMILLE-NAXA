import {untrackedQuantity} from './input-lots.mjs';
import {deliveredAmount} from './market.mjs';
// BOOTIK-derived movement guards + DUO work-order transition patterns.
// Local journal only: no supplier payment, stock valuation or remote authority.
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const positive=x=>Number.isSafeInteger(x)&&x>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const no=reason=>({ok:false,reason});
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const operationState=s=>({inputs:s.inputs??[],movements:s.movements??[],plans:s.plans??[]});
export function applyOperations(s,c){
 if(!s||s.schema!==1||!c||!['id','farmId','entityId'].every(k=>id(c[k]))||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0)return no('INVALID_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);
 if(prior)return JSON.stringify(canonical(prior.command))===JSON.stringify(canonical(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 if(!s.farms.some(f=>f.id===c.farmId))return no('UNKNOWN_FARM');
 const p=c.payload??{};let {inputs,movements,plans}=operationState(s);
 const item=inputs.find(x=>x.id===c.entityId&&x.farmId===c.farmId);
 const plan=plans.find(x=>x.id===c.entityId&&x.farmId===c.farmId);
 switch(c.kind){
 case 'input.create':
  if(c.expectedVersion!==0||inputs.some(x=>x.id===c.entityId)||!label(p.name)||!label(p.sku)||!['seed','fertilizer','feed','other'].includes(p.category)||!['g','ml','piece'].includes(p.unit)||inputs.some(x=>x.farmId===c.farmId&&x.sku===p.sku.trim().toUpperCase()))return no('INVALID_INPUT');
  inputs=[...inputs,{id:c.entityId,farmId:c.farmId,name:p.name.trim(),sku:p.sku.trim().toUpperCase(),category:p.category,unit:p.unit,quantity:0,version:1}];break;
 case 'input.move':{
  if(!item||!positive(p.quantity)||!day(p.date)||!label(p.reference)||!['receipt','issue','loss'].includes(p.type))return no('INVALID_MOVEMENT');
  if(item.version!==c.expectedVersion)return no('VERSION_CONFLICT');
  const cycle=p.type==='issue'?s.cycles.find(x=>x.id===p.cycleId&&x.farmId===c.farmId&&x.status==='active'):null;
  if(p.type==='issue'&&(!cycle||p.date<cycle.start))return no('INVALID_CYCLE');
  if(p.type==='receipt'&&!label(p.supplier))return no('SUPPLIER_REQUIRED');
  if(p.type!=='receipt'&&p.quantity>untrackedQuantity(s,item))return no('TRACKED_LOT_REQUIRED');
  const next=item.quantity+(p.type==='receipt'?p.quantity:-p.quantity);
  if(!Number.isSafeInteger(next)||next<0)return no('INSUFFICIENT_STOCK');
  inputs=inputs.map(x=>x.id===item.id?{...x,quantity:next,version:x.version+1}:x);
  movements=[...movements,{id:c.id,farmId:c.farmId,inputId:item.id,type:p.type,quantity:p.quantity,unit:item.unit,date:p.date,reference:p.reference.trim(),cycleId:cycle?.id??null,supplier:p.type==='receipt'?p.supplier.trim():null}];break;}
 case 'plan.create':{
  const cycle=s.cycles.find(x=>x.id===p.cycleId&&x.farmId===c.farmId&&x.status==='active');
  if(c.expectedVersion!==0||plans.some(x=>x.id===c.entityId)||!cycle||!label(p.title)||!day(p.due)||p.due<cycle.start||!['soil','sowing','irrigation','inspection','harvest','other'].includes(p.category))return no('INVALID_PLAN');
  plans=[...plans,{id:c.entityId,farmId:c.farmId,cycleId:cycle.id,title:p.title.trim(),due:p.due,category:p.category,status:'planned',version:1}];break;}
 case 'plan.complete':case 'plan.cancel':
  if(!plan||plan.status!=='planned'||!day(p.date)||!label(p.reference))return no('INVALID_PLAN');
  if(plan.version!==c.expectedVersion)return no('VERSION_CONFLICT');
  {const cycle=s.cycles.find(x=>x.id===plan.cycleId&&x.farmId===c.farmId);if(!cycle||p.date<cycle.start||cycle.end&&p.date>cycle.end)return no('INVALID_DATE');}
  plans=plans.map(x=>x.id===plan.id?{...x,status:c.kind==='plan.complete'?'completed':'cancelled',closedDate:p.date,reference:p.reference.trim(),version:x.version+1}:x);break;
 default:return no('UNKNOWN_KIND');
 }
 return {ok:true,state:{...s,inputs,movements,plans,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function cycleEconomics(s,farmId,cycleId){
 const cycle=s.cycles.find(x=>x.id===cycleId&&x.farmId===farmId);if(!cycle)return null;
 const events=s.events.filter(x=>x.farmId===farmId&&x.cycleId===cycleId);
 const sum=xs=>xs.reduce((a,x)=>a+BigInt(x),0n);
 const harvest=events.filter(x=>x.type==='harvest');
 const lots=new Set(harvest.map(x=>x.id));
 const quantity=sum(harvest.map(x=>x.quantity)),expenses=sum(events.filter(x=>x.type==='expense').map(x=>x.quantity));
 const delivered=sum((s.orders??[]).filter(x=>x.farmId===farmId&&lots.has(x.lotId) ).map(deliveredAmount));
 return {cycleId,harvestG:quantity.toString(),declaredExpensesXaf:expenses.toString(),declaredDeliveredXaf:delivered.toString(),indicativeDifferenceXaf:(delivered-expenses).toString(),verifiedProfitXaf:null,breakEvenXafPerKg:quantity>0n?((expenses*1000n+quantity-1n)/quantity).toString():null,limitations:['Dépenses déclarées seulement','Livraisons non encaissées par preuve','Pas de valorisation des stocks ni amortissement']};
}
