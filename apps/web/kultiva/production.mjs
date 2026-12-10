// Local declarations only: no legal title, seed certification, fishing authorization or cold-chain certification.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const positive=x=>Number.isSafeInteger(x)&&x>0;
const same=(a,b)=>a.trim().toLowerCase()===b.trim().toLowerCase();
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const no=reason=>({ok:false,reason});
export function rotationSummary(s,farmId,plotId){
 if(!s.plots.some(x=>x.farmId===farmId&&x.id===plotId))return null;
 const history=s.cycles.filter(x=>x.farmId===farmId&&x.plotId===plotId).slice().sort((a,b)=>a.start.localeCompare(b.start));
 return {history:history.map(x=>({cycleId:x.id,crop:x.crop,start:x.start,end:x.end??null})),plans:(s.rotations??[]).filter(x=>x.farmId===farmId&&x.plotId===plotId),assessment:'not_assessed'};
}
export function currentVarieties(s,farmId,cycleId){const rows=(s.varietyDeclarations??[]).filter(x=>x.farmId===farmId&&x.cycleId===cycleId);return rows.filter(x=>!rows.some(y=>y.previousId===x.id))}
export function waterBudget(s,plan){const used=(s.irrigations??[]).filter(x=>x.farmId===plan.farmId&&x.cycleId===plan.cycleId&&x.date>=plan.date&&x.date<=plan.until).reduce((n,x)=>n+BigInt(x.ml),0n);return {usedMl:used.toString(),remainingMl:(BigInt(plan.quantity)-used).toString(),assessment:'not_assessed'}}
export function applyProduction(s,c){
 if(s?.schema!==1||![c?.id,c?.farmId,c?.entityId].every(id)||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0||(c.kind!=='production.varietyRevise'&&c.expectedVersion!==0))return no('INVALID_COMMAND');
 const old=s.outbox.find(x=>x.id===c.id);if(old)return JSON.stringify(stable(old.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{},own=(k)=>(s[k]??[]).filter(x=>x.farmId===c.farmId);
 if(!s.farms.some(x=>x.id===c.farmId)||!day(p.date)||!label(p.reference))return no('INVALID_DECLARATION');
 let k,row;const plot=s.plots.find(x=>x.id===p.plotId&&x.farmId===c.farmId),cy=s.cycles.find(x=>x.id===p.cycleId&&x.farmId===c.farmId);
 if(c.kind==='production.land'){
  k='landDeclarations';if(!plot||!['owned','rent','partner','search'].includes(p.status)||p.confirm!==true||own(k).some(x=>x.plotId===plot.id&&x.date>p.date))return no('INVALID_LAND');
  row={plotId:plot.id,status:p.status};
 }else if(c.kind==='production.variety'){
  k='varietyDeclarations';if(!cy||cy.status!=='active'||p.date<cy.start||!label(p.variety)||!label(p.supplier)||!label(p.seedLot)||!day(p.expiry)||p.expiry<p.date||own(k).some(x=>x.cycleId===cy.id&&same(x.seedLot,p.seedLot)))return no('INVALID_VARIETY');
  row={cycleId:cy.id,crop:cy.crop,variety:p.variety.trim(),supplier:p.supplier.trim(),seedLot:p.seedLot.trim(),expiry:p.expiry};
 }else if(c.kind==='production.landDocument'){
  k='landDocuments';const land=own('landDeclarations').find(x=>x.id===p.landId&&x.plotId===plot?.id);const b=(s.boundaries??[]).find(x=>x.farmId===c.farmId&&x.id===plot?.id);
  if(!plot||!land||p.date<land.date||p.confirm!==true||!['title','lease','partnership','other'].includes(p.documentKind)||!label(p.documentAlias)||(p.validUntil!==undefined&&p.validUntil!==''&&(!day(p.validUntil)||p.validUntil<p.date))||p.boundaryVersion!==(b?.version??0))return no('INVALID_LAND_DOCUMENT');
  row={plotId:plot.id,landId:land.id,documentKind:p.documentKind,documentAlias:p.documentAlias.trim(),validUntil:p.validUntil||null,declaredAreaM2:plot.areaM2,boundaryVersion:b?.version??0,estimatedAreaM2:b?.areaM2??null,verified:false};
 }else if(c.kind==='production.varietyRevise'){
  k='varietyDeclarations';const prev=currentVarieties(s,c.farmId,p.cycleId).find(x=>x.id===p.previousId);
  if(!cy||cy.status!=='active'||!prev||c.expectedVersion!==(prev.version??1)||!Number.isSafeInteger(c.expectedVersion+1)||p.date<prev.date||p.confirm!==true||!label(p.variety)||!label(p.supplier)||!day(p.expiry)||p.expiry<p.date)return no('INVALID_VARIETY_REVISION');
  row={cycleId:cy.id,crop:cy.crop,variety:p.variety.trim(),supplier:p.supplier.trim(),seedLot:prev.seedLot,expiry:p.expiry,previousId:prev.id,version:c.expectedVersion+1};
 }else if(c.kind==='production.nurseryTrace'){
  k='productionLinks';const n=own('nurseries').find(x=>x.id===p.nurseryId),m=n?.moves?.[p.moveIndex],v=own('varietyDeclarations').find(x=>x.id===p.varietyId&&x.cycleId===cy?.id);
  if(!cy||!n||!m||!v||!Number.isSafeInteger(p.moveIndex)||p.moveIndex<0||m.cycleId!==cy.id||!same(n.seedLot,v.seedLot)||!same(n.crop,cy.crop)||v.date>m.date||n.date>v.expiry||p.date<m.date||p.confirm!==true||own(k).some(x=>x.kind==='nurseryTrace'&&x.targetId===n.id&&x.moveIndex===p.moveIndex))return no('INVALID_NURSERY_TRACE');
  row={kind:'nurseryTrace',cycleId:cy.id,targetId:n.id,moveIndex:p.moveIndex,varietyId:v.id,quantity:m.count,unit:'plant',sourceReference:m.reference};
 }else if(c.kind==='production.harvestGrade'){
  k='productionLinks';const e=s.events.find(x=>x.id===p.harvestId&&x.farmId===c.farmId&&x.cycleId===cy?.id&&x.type==='harvest'&&x.unit==='g');
  if(!cy||!e||p.date<e.date||!label(p.grade)||p.confirm!==true||own(k).some(x=>x.kind==='harvestGrade'&&x.targetId===e.id))return no('INVALID_HARVEST_GRADE');
  row={kind:'harvestGrade',cycleId:cy.id,targetId:e.id,quantity:e.quantity,unit:'g',note:p.grade.trim(),verified:false};
 }else if(c.kind==='production.fertilizerTrace'){
  k='productionLinks';const m=own('inputLotMoves').find(x=>x.id===p.moveId&&x.type==='issue'&&x.cycleId===cy?.id),item=m&&(s.inputs??[]).find(x=>x.id===m.inputId&&x.farmId===c.farmId);
  if(!cy||!m||!item||item.category!=='fertilizer'||!['g','ml'].includes(item.unit)||p.date<m.date||p.confirm!==true||own(k).some(x=>x.kind==='fertilizerTrace'&&x.targetId===m.id))return no('INVALID_FERTILIZER_TRACE');
  row={kind:'fertilizerTrace',cycleId:cy.id,targetId:m.id,lotId:m.lotId,quantity:m.quantity,unit:m.unit,sourceReference:m.reference,prescription:false};
 }else if(c.kind==='production.waterBudget'){
  k='productionLinks';if(!cy||cy.status!=='active'||p.date<cy.start||!day(p.until)||p.until<p.date||!positive(p.quantity)||p.confirm!==true||own(k).some(x=>x.kind==='waterBudget'&&x.cycleId===cy.id&&x.date<=p.until&&x.until>=p.date))return no('INVALID_WATER_BUDGET');
  row={kind:'waterBudget',cycleId:cy.id,quantity:p.quantity,unit:'ml',until:p.until,assessment:'not_assessed'};
 }else if(c.kind==='production.rotationLink'){
  k='productionLinks';const plan=own('rotations').find(x=>x.id===p.rotationId),prior=plan&&s.cycles.find(x=>x.id===plan.previousCycleId&&x.farmId===c.farmId);
  if(!cy||!plan||!prior?.end||cy.id===prior.id||cy.plotId!==plan.plotId||!same(cy.crop,plan.nextCrop)||cy.start<prior.end||cy.start<plan.date||p.date<cy.start||p.confirm!==true||own(k).some(x=>x.kind==='rotationLink'&&x.targetId===plan.id))return no('INVALID_ROTATION_LINK');
  row={kind:'rotationLink',cycleId:cy.id,targetId:plan.id,sourceReference:plan.reference};
 }else if(c.kind==='production.equipmentUse'){
  k='productionLinks';const b=own('bookings').find(x=>x.id===p.bookingId&&x.status==='completed_declared');
  if(!cy||!b||b.version!==p.bookingVersion||p.date<b.start||p.date>b.end||p.date<cy.start||(cy.end&&p.date>cy.end)||!Number.isSafeInteger(p.fuelMl)||p.fuelMl<0||!Number.isSafeInteger(p.depreciationXaf)||p.depreciationXaf<0||p.confirm!==true||own(k).some(x=>x.kind==='equipmentUse'&&x.targetId===b.id))return no('INVALID_EQUIPMENT_USE');
  row={kind:'equipmentUse',cycleId:cy.id,targetId:b.id,bookingVersion:b.version,quantity:p.fuelMl,unit:'ml',amountXaf:p.depreciationXaf,quotedXaf:b.quotedXaf??null,accountingEffect:false};
 }else if(c.kind==='production.scenario'){
  k='productionLinks';if(!plot||!label(p.crop)||!positive(p.areaM2)||p.areaM2>plot.areaM2||!positive(p.revenueXaf)||!Number.isSafeInteger(p.costXaf)||p.costXaf<0||p.confirm!==true)return no('INVALID_SCENARIO');
  row={kind:'scenario',plotId:plot.id,note:p.crop.trim(),quantity:p.areaM2,unit:'m2',revenueXaf:p.revenueXaf,amountXaf:p.costXaf,indicativeDifferenceXaf:p.revenueXaf-p.costXaf,productionEffect:false};
 }else if(c.kind==='production.rotation'){
  k='rotations';const prev=cy;
  if(!plot||!prev||prev.plotId!==plot.id||prev.status!=='closed'||!day(prev.end)||p.date<prev.end||!label(p.nextCrop)||!['rotation','compost','agroforestry','erosion'].includes(p.action)||own(k).some(x=>x.plotId===plot.id&&x.previousCycleId===prev.id&&x.action===p.action))return no('INVALID_ROTATION');
  row={plotId:plot.id,previousCycleId:prev.id,nextCrop:p.nextCrop.trim(),action:p.action,status:'planned_local'};
 }else if(c.kind==='production.capture'){
  k='captures';if(!label(p.zone)||!label(p.species)||!positive(p.quantityG)||!Number.isSafeInteger(p.iceG)||p.iceG<0||p.confirm!==true)return no('INVALID_CAPTURE');
  row={zone:p.zone.trim(),species:p.species.trim(),quantityG:p.quantityG,iceG:p.iceG,authorizationVerified:false};
 }else if(c.kind==='production.captureCold'){
  k='captureCold';const capture=own('captures').find(x=>x.id===p.captureId);
  if(!capture||p.date<capture.date||!Number.isSafeInteger(p.temperatureDeciC)||p.temperatureDeciC< -1000||p.temperatureDeciC>1000||own(k).some(x=>x.captureId===capture.id&&x.date>p.date))return no('INVALID_COLD_MEASUREMENT');
  row={captureId:capture.id,temperatureDeciC:p.temperatureDeciC,compliance:'not_assessed'};
 }else return no('UNKNOWN_KIND');
 if((s[k]??[]).some(x=>x.id===c.entityId||x.farmId===c.farmId&&same(x.reference,p.reference)))return no('DUPLICATE_DECLARATION');
 return {ok:true,state:{...s,[k]:[...(s[k]??[]),{id:c.entityId,farmId:c.farmId,date:p.date,reference:p.reference.trim(),...row}],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
