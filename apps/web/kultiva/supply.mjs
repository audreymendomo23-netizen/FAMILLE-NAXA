import {boundary} from './geo.mjs';
import {lotAvailability,lotTrace,lotHeld,formalLotRecall,conservationLotHeld,activeStorageIncident,incidentOrigin} from './market.mjs';
export {activeStorageIncident} from './market.mjs';
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const pos=x=>Number.isSafeInteger(x)&&x>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const no=reason=>({ok:false,reason});
export const supplyState=s=>({boundaries:s.boundaries??[],batches:s.batches??[],coldEvents:s.coldEvents??[],equipment:s.equipment??[],bookings:s.bookings??[]});
// Food store is a reservation of canonical harvest/output, not another receipt or sale.
export function foodStorageStatus(s,row){
 const origin=incidentOrigin(s,row);
 if(formalLotRecall(s,row.originFarmId??row.farmId,row.originLotId??origin??row.sourceId))return {blocked:true,quality:'held_by_recall'};
 if(activeStorageIncident(row)||conservationLotHeld(s,row.originFarmId??row.farmId,row.originLotId??origin))return {blocked:true,quality:'held_by_conservation_incident'};
 if(row.sourceKind==='collection'||row.quarantine===true)return {blocked:true,quality:lotHeld(s,row.originFarmId??row.farmId,row.originLotId??row.sourceId)?'held_by_recall':row.history.filter(h=>h.type==='quality_inspection').at(-1)?.decision==='acceptable_declared'?'reviewed_declared_still_held':'receipt_quarantine_declared'};
 const batch=row.sourceKind==='batch'?(s.batches??[]).find(x=>x.id===row.sourceId&&x.farmId===row.farmId):null;
 const held=lotHeld(s,row.farmId,batch?.lotId??row.sourceId);
 return {blocked:held||row.sourceKind==='batch'&&batch?.quality!=='released_declared',quality:held?'held_by_recall':batch?.quality??'not_certified'};
}
const foodKey=x=>x.trim().toUpperCase();
export function foodWarehouseUsed(s,farmId,name){return (s.foodStorage??[]).filter(x=>x.farmId===farmId&&foodKey(x.location)===foodKey(name)).reduce((n,x)=>n+BigInt(x.remainingG),0n)}
function applyFoodWarehouse(s,c,p){
 const rows=s.foodWarehouses??[],w=rows.find(x=>x.id===c.entityId&&x.farmId===c.farmId);
 if(!day(p.date)||!label(p.reference)||!pos(p.capacityG)||p.confirm!==true||(s.foodStorage??[]).some(x=>x.farmId===c.farmId&&x.lastDate>p.date)||rows.some(x=>x.farmId===c.farmId&&(foodKey(x.reference)===foodKey(p.reference)||x.history.some(h=>foodKey(h.reference)===foodKey(p.reference)))))return no('INVALID_FOOD_WAREHOUSE');
 let next;
 if(c.kind==='batch.warehouseCreate'){
  if(c.expectedVersion!==0||rows.some(x=>x.id===c.entityId)||!label(p.name)||rows.some(x=>x.farmId===c.farmId&&foodKey(x.name)===foodKey(p.name))||foodWarehouseUsed(s,c.farmId,p.name)>BigInt(p.capacityG))return no('FOOD_CAPACITY');
  next=[...rows,{id:c.entityId,farmId:c.farmId,name:p.name.trim(),capacityG:p.capacityG,date:p.date,reference:p.reference.trim(),version:1,history:[]}];
 }else{
  if(!w||w.version!==c.expectedVersion||!Number.isSafeInteger(w.version+1)||p.date<w.date||p.capacityG===w.capacityG||foodWarehouseUsed(s,c.farmId,w.name)>BigInt(p.capacityG))return no('FOOD_CAPACITY');
  next=rows.map(x=>x.id===w.id?{...x,capacityG:p.capacityG,date:p.date,reference:p.reference.trim(),version:x.version+1,history:[...x.history,{capacityG:x.capacityG,date:x.date,reference:x.reference}]}:x);
 }
 return {ok:true,state:{...s,foodWarehouses:next,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function foodLossLedgerStatus(s,row,loss){
 const link=row.history.find(h=>h.type==='loss_link'&&h.lossReference===loss.reference);
 if(!link)return 'unvalued';
 const entries=(s.ledgerEntries??[]).filter(x=>x.farmId===row.farmId);
 return entries.some(x=>x.id===link.ledgerId)&&!entries.some(x=>x.reversalOf===link.ledgerId)?'linked_declared':'reversed_or_missing';
}
function applyFoodStorage(s,c,p){
 const rows=s.foodStorage??[],x=rows.find(r=>r.id===c.entityId&&r.farmId===c.farmId);
 if(!day(p.date)||!label(p.reference)||p.confirm!==true||rows.some(r=>r.farmId===c.farmId&&(r.reference.toUpperCase()===p.reference.trim().toUpperCase()||r.history.some(h=>h.reference.toUpperCase()===p.reference.trim().toUpperCase()))))return no('INVALID_STORAGE');
 let next;
 if(c.kind==='batch.storageIn'){
  if(c.expectedVersion!==0||rows.some(r=>r.id===c.entityId)||!['harvest','batch'].includes(p.sourceKind)||!label(p.location)||!pos(p.quantityG))return no('INVALID_STORAGE_IN');
  const source=p.sourceKind==='harvest'?s.events.find(r=>r.id===p.sourceId&&r.farmId===c.farmId&&r.type==='harvest'&&r.unit==='g'):(s.batches??[]).find(r=>r.id===p.sourceId&&r.farmId===c.farmId);
  if(!source||p.date<source.date||rows.some(r=>r.farmId===c.farmId&&r.sourceKind===p.sourceKind&&r.sourceId===p.sourceId&&r.lastDate>p.date))return no('STORAGE_SOURCE');
  const available=p.sourceKind==='harvest'?BigInt(lotAvailability(s,c.farmId,source.id)?.availableG??0):BigInt(source.outputG)-rows.filter(r=>r.farmId===c.farmId&&r.sourceKind==='batch'&&r.sourceId===source.id).reduce((n,r)=>n+BigInt(r.remainingG)+BigInt(r.lossG??0),0n);
  const registered=(s.foodWarehouses??[]).filter(r=>r.farmId===c.farmId),warehouse=registered.find(r=>foodKey(r.name)===foodKey(p.location));
  if(registered.length&&(!warehouse||p.date<warehouse.date||foodWarehouseUsed(s,c.farmId,warehouse.name)+BigInt(p.quantityG)>BigInt(warehouse.capacityG)))return no('FOOD_CAPACITY');
  if(BigInt(p.quantityG)>available)return no('STORAGE_QUANTITY');
  next=[...rows,{id:c.entityId,farmId:c.farmId,sourceKind:p.sourceKind,sourceId:source.id,location:warehouse?.name??p.location.trim(),initialG:p.quantityG,remainingG:p.quantityG,date:p.date,lastDate:p.date,reference:p.reference.trim(),version:1,history:[]}];
 }else{
  if(!x||x.version!==c.expectedVersion||!Number.isSafeInteger(x.version+1)||p.date<x.lastDate||rows.some(r=>r.farmId===c.farmId&&r.sourceKind===x.sourceKind&&r.sourceId===x.sourceId&&r.lastDate>p.date))return no('STORAGE_VERSION_OR_DATE');
  let remainingG=x.remainingG,entry,lossG=x.lossG??0,quarantine=x.quarantine;
  if(c.kind==='batch.storageOut'){
   if(!pos(p.quantityG)||p.quantityG>x.remainingG||foodStorageStatus(s,x).blocked)return no('STORAGE_OUT_BLOCKED');
   remainingG-=p.quantityG;entry={type:'out',quantityG:p.quantityG};
  }else if(c.kind==='batch.storageTemperature'){
   if(x.remainingG<=0||!Number.isSafeInteger(p.temperatureDeciC)||p.temperatureDeciC< -1000||p.temperatureDeciC>1000||!label(p.observer)||!label(p.evidenceReference))return no('INVALID_STORAGE_TEMPERATURE');
   entry={type:'temperature',quantityG:x.remainingG,temperatureDeciC:p.temperatureDeciC,observer:p.observer.trim(),evidenceReference:p.evidenceReference.trim(),source:'declared',compliance:'not_assessed'};
  }else if(c.kind==='batch.storageIncident'){
   const measurement=x.history.find(h=>h.type==='temperature'&&h.reference===p.temperatureReference);
   if(x.remainingG<=0||activeStorageIncident(x)||!measurement||x.history.some(h=>h.type==='conservation_incident'&&h.temperatureReference===measurement.reference)||!label(p.observer)||!label(p.reason)||!label(p.evidenceReference))return no('INVALID_CONSERVATION_INCIDENT');
   entry={type:'conservation_incident',quantityG:x.remainingG,temperatureReference:measurement.reference,temperatureDeciC:measurement.temperatureDeciC,observer:p.observer.trim(),reason:p.reason.trim(),evidenceReference:p.evidenceReference.trim(),originLotId:incidentOrigin(s,x)??x.originLotId??null,originFarmId:x.originFarmId??x.farmId};
  }else if(c.kind==='batch.storageIncidentReview'){
   const incident=activeStorageIncident(x),measurement=x.history.find(h=>h.type==='temperature'&&h.reference===p.temperatureReference);
   if(!incident||p.incidentReference!==incident.reference||!measurement||x.history.indexOf(measurement)<=x.history.indexOf(incident)||!['maintain_hold','reviewed_declared'].includes(p.decision)||!label(p.inspector)||foodKey(p.inspector)===foodKey(incident.observer)||!label(p.reason)||!label(p.evidenceReference)||x.remainingG<=0)return no('INVALID_CONSERVATION_REVIEW');
   entry={type:'conservation_review',quantityG:x.remainingG,incidentReference:incident.reference,temperatureReference:measurement.reference,decision:p.decision,inspector:p.inspector.trim(),reason:p.reason.trim(),evidenceReference:p.evidenceReference.trim()};
  }else if(c.kind==='batch.storageIncidentClose'){
   const incident=activeStorageIncident(x),review=x.history.at(-1);
   if(!incident||p.incidentReference!==incident.reference||review?.type!=='conservation_review'||review.incidentReference!==incident.reference||review.reference!==p.inspectionReference||review.decision!=='reviewed_declared'||review.quantityG!==x.remainingG||!label(p.approver)||[incident.observer,review.inspector].some(v=>foodKey(v)===foodKey(p.approver))||!label(p.reason)||!label(p.evidenceReference)||x.remainingG<=0)return no('INVALID_CONSERVATION_CLOSE');
   entry={type:'conservation_close',quantityG:x.remainingG,incidentReference:incident.reference,inspectionReference:review.reference,approver:p.approver.trim(),reason:p.reason.trim(),evidenceReference:p.evidenceReference.trim(),compliance:'not_assessed'};
  }else if(c.kind==='batch.storageInspect'){
   if(!x.collectionStopId||!x.quarantine||x.remainingG<=0||p.quantityG!==x.remainingG||!['acceptable_declared','rejected_declared'].includes(p.decision)||!label(p.inspector)||!label(p.evidenceReference)||!label(p.reason))return no('QUALITY_INSPECTION_REQUIRED');
   entry={type:'quality_inspection',quantityG:x.remainingG,decision:p.decision,inspector:p.inspector.trim(),evidenceReference:p.evidenceReference.trim(),reason:p.reason.trim()};
  }else if(c.kind==='batch.storageReleaseReturn'){
   const review=x.history.at(-1);
   if(x.sourceKind!=='harvest'||!x.collectionStopId||!x.quarantine||x.originFarmId!==x.farmId||x.originLotId!==x.sourceId||!review||review.type!=='quality_inspection'||review.decision!=='acceptable_declared'||review.quantityG!==x.remainingG||review.reference!==p.inspectionReference||!label(p.approver)||p.approver.trim().toUpperCase()===review.inspector.toUpperCase()||!label(p.reason)||lotHeld(s,x.farmId,x.sourceId))return no('RETURN_RELEASE_BLOCKED');
   quarantine=false;entry={type:'quality_release_declared',quantityG:x.remainingG,inspectionReference:review.reference,approver:p.approver.trim(),reason:p.reason.trim()};
  }else if(c.kind==='batch.storageCount'){
   if(!Number.isSafeInteger(p.quantityG)||p.quantityG<0)return no('INVALID_COUNT');
   entry={type:'count',observedG:p.quantityG,expectedG:x.remainingG,differenceG:p.quantityG-x.remainingG};
  }else if(c.kind==='batch.storageApproveLoss'){
   const count=x.history.at(-1);
   if(!count||count.type!=='count'||count.reference!==p.countReference||count.expectedG!==x.remainingG||count.differenceG>=0||!label(p.reason))return no('LOSS_COUNT_REQUIRED');
   const quantityG=-count.differenceG;remainingG-=quantityG;lossG+=quantityG;
   entry={type:'loss',quantityG,countReference:count.reference,reason:p.reason.trim(),valuation:'unvalued'};
  }else if(c.kind==='batch.storageLinkLoss'){
   const loss=x.history.find(h=>h.type==='loss'&&h.reference===p.lossReference);
   const ledger=(s.ledgerEntries??[]).find(e=>e.farmId===c.farmId&&e.id===p.ledgerId);
   const manual=s.outbox.some(e=>e.command?.kind==='ledger.post'&&e.command.farmId===c.farmId&&e.command.entityId===p.ledgerId);
   if(!loss||!ledger||!manual||ledger.reversalOf||ledger.date<loss.date||p.date<ledger.date||!pos(ledger.amountXaf)||(s.ledgerEntries??[]).some(e=>e.farmId===c.farmId&&e.reversalOf===ledger.id)||rows.some(r=>r.farmId===c.farmId&&r.history.some(h=>h.type==='loss_link'&&(h.ledgerId===ledger.id||r.id===x.id&&h.lossReference===loss.reference))))return no('LOSS_LEDGER_SOURCE');
   entry={type:'loss_link',lossReference:loss.reference,ledgerId:ledger.id,amountXaf:ledger.amountXaf,verification:'declared_match'};
  }else return no('INVALID_STORAGE');
  next=rows.map(r=>r.id===x.id?{...r,remainingG,...(c.kind==='batch.storageApproveLoss'?{lossG}:{}),...(c.kind==='batch.storageReleaseReturn'?{quarantine}:{}),lastDate:p.date,version:r.version+1,history:[...r.history,{...entry,date:p.date,reference:p.reference.trim()}]}:r);
 }
 return {ok:true,state:{...s,foodStorage:next,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function applySupply(s,c){
 if(!s||s.schema!==1||!c||!['id','farmId','entityId'].every(k=>id(c[k]))||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0)return no('INVALID_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);if(prior)return JSON.stringify(canon(prior.command))===JSON.stringify(canon(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 if(!s.farms.some(x=>x.id===c.farmId))return no('UNKNOWN_FARM');
 const p=c.payload??{};if(['batch.warehouseCreate','batch.warehouseResize'].includes(c.kind))return applyFoodWarehouse(s,c,p);
 if(['batch.storageIn','batch.storageOut','batch.storageCount','batch.storageApproveLoss','batch.storageLinkLoss','batch.storageInspect','batch.storageReleaseReturn','batch.storageTemperature','batch.storageIncident','batch.storageIncidentReview','batch.storageIncidentClose'].includes(c.kind))return applyFoodStorage(s,c,p);
 const n=supplyState(s);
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
