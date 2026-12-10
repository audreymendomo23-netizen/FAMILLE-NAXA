import {boundary} from './geo.mjs';
import {lotAvailability,lotTrace,lotHeld} from './market.mjs';
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const pos=x=>Number.isSafeInteger(x)&&x>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const no=reason=>({ok:false,reason});
export const supplyState=s=>({boundaries:s.boundaries??[],batches:s.batches??[],coldEvents:s.coldEvents??[],equipment:s.equipment??[],bookings:s.bookings??[]});
export function applySupply(s,c){
 if(!s||s.schema!==1||!c||!['id','farmId','entityId'].every(k=>id(c[k]))||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0)return no('INVALID_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);if(prior)return JSON.stringify(canon(prior.command))===JSON.stringify(canon(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 if(!s.farms.some(x=>x.id===c.farmId))return no('UNKNOWN_FARM');
 const p=c.payload??{},n=supplyState(s);
 const get=(k,eid=c.entityId)=>n[k].find(x=>x.id===eid&&x.farmId===c.farmId);
 const fresh=k=>c.expectedVersion===0&&!n[k].some(x=>x.id===c.entityId);
 const add=(k,v)=>{n[k]=[...n[k],{id:c.entityId,farmId:c.farmId,version:1,...v}]};
 const patch=(k,x,v)=>{n[k]=n[k].map(y=>y.id===x.id&&y.farmId===x.farmId?{...y,...v,version:y.version+1}:y)};
 const match=x=>x&&x.version===c.expectedVersion;
 switch(c.kind){
 case 'boundary.set':{
  const plot=s.plots.find(x=>x.id===c.entityId&&x.farmId===c.farmId),prev=get('boundaries');
  const result=boundary(p.points);if(!plot||!result||p.consent!==true||!['manual','gps_declared'].includes(p.source)||c.expectedVersion!==(prev?.version??0))return no('INVALID_BOUNDARY');
  const value={...result,source:p.source,consent:true};if(prev)patch('boundaries',prev,value);else add('boundaries',value);break;}
 case 'batch.create':{
  const lot=lotAvailability(s,c.farmId,p.lotId),event=s.events.find(x=>x.id===p.lotId&&x.farmId===c.farmId&&x.type==='harvest');
  if(!fresh('batches')||!lot||!event||!label(p.product)||!day(p.date)||p.date<event.date||!pos(p.inputG)||p.inputG>lot.availableG||!pos(p.outputG)||p.outputG>p.inputG||!label(p.reference))return no('INVALID_BATCH');
  add('batches',{lotId:p.lotId,product:p.product.trim(),date:p.date,inputG:p.inputG,outputG:p.outputG,lossG:p.inputG-p.outputG,reference:p.reference.trim(),quality:'held',verification:'local_declaration'});break;}
 case 'batch.review':{
  const b=get('batches');if(!match(b))return no('SCOPE_OR_VERSION');
  if(b.quality!=='held'||p.decision==='released_declared'&&lotHeld(s,c.farmId,b.lotId)||!['released_declared','rejected'].includes(p.decision)||!label(p.reference))return no('INVALID_REVIEW');
  patch('batches',b,{quality:p.decision,reviewReference:p.reference.trim()});break;}
 case 'batch.hold':{
  const b=get('batches');if(!match(b)||b.quality!=='released_declared'||!label(p.reference)||!day(p.date)||p.date<b.date)return no('INVALID_BATCH_HOLD');
  patch('batches',b,{quality:'held',holdReference:p.reference.trim(),holdDate:p.date});break;}
 case 'cold.record':{
  const b=get('batches',p.batchId);if(!fresh('coldEvents')||!b||!day(p.date)||p.date<b.date||!Number.isSafeInteger(p.temperatureDeciC)||p.temperatureDeciC< -1000||p.temperatureDeciC>1000||!label(p.reference))return no('INVALID_COLD_EVENT');
  add('coldEvents',{batchId:b.id,date:p.date,temperatureDeciC:p.temperatureDeciC,reference:p.reference.trim(),source:'declared',compliance:'not_assessed'});break;}
 case 'equipment.create':
  if(!fresh('equipment')||!label(p.name)||!label(p.reference))return no('INVALID_EQUIPMENT');
  add('equipment',{name:p.name.trim(),reference:p.reference.trim(),status:'available'});break;
 case 'equipment.rate':{
  const e=get('equipment');if(!match(e)||!pos(p.rateXaf)||!label(p.reference)||e.status!=='available')return no('INVALID_RENTAL_RATE');
  patch('equipment',e,{rateXaf:p.rateXaf,rateReference:p.reference.trim()});break;}
 case 'equipment.groupQuote':{
  const ids=p.equipmentIds,quotes=s.equipmentQuotes??[];
  if(c.expectedVersion!==0||!Array.isArray(ids)||ids.length<2||ids.length>20||ids.some(x=>!id(x))||new Set(ids).size!==ids.length||quotes.some(x=>x.id===c.entityId)||!day(p.start)||!day(p.end)||p.end<p.start||!label(p.alias)||!label(p.reference)||p.confirm!==true)return no('INVALID_GROUP_QUOTE');
  const items=ids.map(x=>get('equipment',x));
  if(items.some(e=>!e||e.status!=='available'||!pos(e.rateXaf)||n.bookings.some(b=>b.farmId===c.farmId&&b.equipmentId===e.id&&b.status==='reserved'&&b.start<=p.end&&b.end>=p.start)))return no('UNAVAILABLE_QUOTE_ITEM');
  const total=items.reduce((sum,e)=>sum+BigInt(e.rateXaf),0n);if(total>BigInt(Number.MAX_SAFE_INTEGER))return no('QUOTE_TOTAL_OVERFLOW');
  const quote={id:c.entityId,farmId:c.farmId,alias:p.alias.trim(),start:p.start,end:p.end,reference:p.reference.trim(),lines:items.map(e=>({equipmentId:e.id,rateXaf:e.rateXaf,version:e.version})),totalXaf:Number(total),status:'draft_local',paymentState:'unverified'};
  return {ok:true,state:{...s,equipmentQuotes:[...quotes,quote],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
 }
 case 'equipment.reserve':{
  const e=get('equipment',p.equipmentId);if(!fresh('bookings')||!e||e.status!=='available'||!day(p.start)||!day(p.end)||p.end<p.start||!label(p.alias))return no('INVALID_BOOKING');
  if(n.bookings.some(x=>x.farmId===c.farmId&&x.equipmentId===e.id&&x.status==='reserved'&&x.start<=p.end&&x.end>=p.start))return no('BOOKING_CONFLICT');
  add('bookings',{equipmentId:e.id,start:p.start,end:p.end,alias:p.alias.trim(),status:'reserved',paymentState:'unverified',...(e.rateXaf===undefined?{}:{quotedXaf:e.rateXaf,rateVersion:e.version})});break;}
 case 'equipment.cancel':case 'equipment.complete':{
  const b=get('bookings');if(!match(b))return no('SCOPE_OR_VERSION');
  if(b.status!=='reserved'||!label(p.reference))return no('INVALID_BOOKING');
  patch('bookings',b,{status:c.kind==='equipment.cancel'?'cancelled':'completed_declared',reference:p.reference.trim()});break;}
 case 'equipment.hold':case 'equipment.release':{
  const e=get('equipment');if(!match(e))return no('SCOPE_OR_VERSION');
  if(!label(p.reference)||c.kind==='equipment.hold'&&(e.status!=='available'||n.bookings.some(x=>x.farmId===c.farmId&&x.equipmentId===e.id&&x.status==='reserved'))||c.kind==='equipment.release'&&e.status!=='maintenance')return no('MAINTENANCE_CONFLICT');
  patch('equipment',e,{status:c.kind==='equipment.hold'?'maintenance':'available',maintenanceReference:p.reference.trim()});break;}
 default:return no('UNKNOWN_KIND');
 }
 return {ok:true,state:{...s,...n,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function passport(s,farmId,lotId){
 const t=lotTrace(s,farmId,lotId);if(!t)return null;
 return {schema:'kultiva.local.passport.v1',lotId:t.lotId,crop:t.crop,harvestDate:t.harvestDate,harvestG:t.harvestG,availableG:t.availableG,batches:(s.batches??[]).filter(x=>x.farmId===farmId&&x.lotId===lotId).map(x=>({id:x.id,product:x.product,inputG:x.inputG,outputG:x.outputG,lossG:x.lossG,quality:lotHeld(s,farmId,lotId)?'held_by_recall':x.quality})),deliveries:t.deliveries,held:t.held,verification:'local_declaration',certified:false};
}
