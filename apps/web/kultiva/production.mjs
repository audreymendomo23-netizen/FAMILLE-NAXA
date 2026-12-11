import {lotTrace,deliveredQuantity,deliveredAmount} from './market.mjs';
import {productionOperation} from './production-operations.mjs';
import {cycleCostSummary} from './cycle-costs.mjs';
import {herdBlocked} from './herd-safety.mjs';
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
export function preventionStatus(s,x,asOf){if(!day(asOf))return 'date_required';if((s.healthLinks??[]).some(y=>y.farmId===x.farmId&&y.kind==='preventionDone'&&y.targetId===x.id&&y.date<=asOf))return 'completed_declared';return asOf>x.until?'overdue_local':'planned_local'}
export function applyProduction(s,c){
 if(s?.schema!==1||![c?.id,c?.farmId,c?.entityId].every(id)||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0||(c.kind!=='production.varietyRevise'&&c.expectedVersion!==0))return no('INVALID_COMMAND');
 const old=s.outbox.find(x=>x.id===c.id);if(old)return JSON.stringify(stable(old.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{},own=(k)=>(s[k]??[]).filter(x=>x.farmId===c.farmId);
 if(!s.farms.some(x=>x.id===c.farmId)||!day(p.date)||!label(p.reference))return no('INVALID_DECLARATION');
 if(['production.landLead','production.trackReview','production.outputRegister','production.outputEvent','production.landLeadStep','production.outputCost','production.outputCommerce'].includes(c.kind))return productionOperation(s,c,p);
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
 }else if(['production.transportProof','production.batchEvidence','production.environmentMeasure','production.financeReview','production.studyEvidence','production.coachReview','production.labReview'].includes(c.kind)){
  k='crossWaveLinks';const kind=c.kind.slice(11);
  if(p.confirm!==true||!label(p.note))return no('CONFIRMATION_REQUIRED');
  const duplicate=target=>own(k).some(x=>x.kind===kind&&x.targetId===target);
  if(kind==='transportProof'){
   const t=own('launchDossiers').find(x=>x.id===p.targetId&&x.domain==='transport'&&x.status==='reviewed_local'&&x.transportStatus==='received'),o=t&&own('orders').find(x=>x.id===t.fields.f0&&x.state==='delivered');
   const last=t?.transportHistory?.at(-1);
   if(!t||!o||!last||p.date<last.date||p.sourceVersion!==t.version||duplicate(t.id)||lotTrace(s,c.farmId,o.lotId)?.held!==false)return no('INVALID_TRANSPORT_PROOF');
   row={kind,targetId:t.id,sourceVersion:t.version,orderId:o.id,lotId:o.lotId,quantity:deliveredQuantity(o),unit:'g',note:p.note.trim()};
  }else if(kind==='batchEvidence'){
   const b=own('batches').find(x=>x.id===p.targetId),trace=b&&lotTrace(s,c.farmId,b.lotId);
   if(!b||!trace||p.date<b.date||b.version!==p.sourceVersion)return no('INVALID_BATCH_EVIDENCE');
   const prior=own(k).filter(x=>x.kind===kind&&x.targetId===b.id&&x.sourceVersion===b.version);
   const available=own('coldEvents').filter(x=>x.batchId===b.id&&x.date<=p.date);
   // Preserve historical implicit selection; explicit readings permit append-only follow-up.
   const explicit=Object.hasOwn(p,'coldId');
   const cold=explicit?available.find(x=>x.id===p.coldId):available.sort((a,b)=>b.date.localeCompare(a.date))[0];
   if(explicit?(!cold||prior.some(x=>x.coldId===cold.id)):prior.length>0)return no('INVALID_BATCH_EVIDENCE');
   row={kind,targetId:b.id,sourceVersion:b.version,lotId:b.lotId,inputG:b.inputG,quantity:b.outputG,unit:'g',lossG:b.inputG-b.outputG,quality:trace.held?'held_by_recall':b.quality,coldId:cold?.id??null,note:p.note.trim()};
  }else if(kind==='environmentMeasure'){
   const units={water:'ml',energy:'Wh',waste:'g',fuel:'ml'};
   if(!cy||p.date<cy.start||(cy.end&&p.date>cy.end)||!Object.hasOwn(units,p.metric)||!Number.isSafeInteger(p.quantity)||p.quantity<0||!['measured_declared','estimated'].includes(p.source))return no('INVALID_ENVIRONMENT_MEASURE');
   row={kind,cycleId:cy.id,metric:p.metric,quantity:p.quantity,unit:units[p.metric],source:p.source,note:p.note.trim()};
  }else if(kind==='financeReview'){
   const value=cy&&cycleCostSummary(s,c.farmId,cy.id);
   if(!value||p.date<cy.start)return no('INVALID_FINANCE_REVIEW');
   row={kind,cycleId:cy.id,summary:value,note:p.note.trim(),posted:false,paymentVerified:false};
  }else if(kind==='studyEvidence'){
   const plan=own('studyPlans').find(x=>x.id===p.targetId&&x.completedDate);
   if(!cy||!plan||p.date<plan.completedDate||p.date<cy.start||!own('planAttempts').some(x=>x.planId===plan.id&&x.correct)||duplicate(plan.id))return no('INVALID_STUDY_EVIDENCE');
   row={kind,cycleId:cy.id,targetId:plan.id,note:p.note.trim(),topic:plan.topic,credential:false};
  }else if(kind==='coachReview'){
   const link=own('coachLinks').find(x=>x.id===p.targetId&&x.cycleId===cy?.id),project=link&&(s.coach??[]).find(x=>x.id===link.projectId&&x.farmId==='personal');
   if(!cy||!link||!project||p.date<link.date||p.date<cy.start)return no('INVALID_COACH_REVIEW');
   row={kind,cycleId:cy.id,targetId:link.id,stage:project.stage,summary:cycleCostSummary(s,c.farmId,cy.id),note:p.note.trim(),automaticAdvance:false};
  }else{
   const e=own('experiments').find(x=>x.id===p.targetId&&x.status==='closed'&&x.cycleId===cy?.id);
   const m=own('fieldTrials').filter(x=>x.experimentId===e?.id&&x.mode==='declared_measurement'&&x.date<=e.closedDate);
   if(!cy||!e||!e.closedDate||p.date<e.closedDate||!['control','variant'].every(a=>m.filter(x=>x.arm===a).length>=2)||duplicate(e.id))return no('INVALID_LAB_REVIEW');
   row={kind,cycleId:cy.id,targetId:e.id,controlCount:m.filter(x=>x.arm==='control').length,variantCount:m.filter(x=>x.arm==='variant').length,note:p.note.trim(),scientificValidation:false,productionEffect:false};
  }
 }else if(c.kind==='production.careEvidence'){
  k='healthLinks';const x=own('cases').find(x=>x.id===p.caseId&&x.status==='open'),e=own('careEvents').find(e=>e.id===p.observationId&&e.caseId===x?.id);
  if(!x||!e||p.date<e.date||!label(p.note)||p.confirm!==true||own(k).some(y=>y.kind==='careEvidence'&&y.targetId===e.id))return no('INVALID_CARE_EVIDENCE');
  row={kind:'careEvidence',caseId:x.id,cycleId:x.cycleId,targetId:e.id,quantity:e.severity,unit:'severity',note:p.note.trim(),mediaStored:false,remoteSent:false};
 }else if(c.kind==='production.prevention'){
  k='healthLinks';const x=own('cases').find(x=>x.id===p.caseId);
  if(!x||p.date<x.date||!day(p.until)||p.until<p.date||!label(p.note)||!['observe','contact_expert','review_document'].includes(p.action)||p.confirm!==true)return no('INVALID_PREVENTION');
  row={kind:'prevention',caseId:x.id,cycleId:x.cycleId,note:p.note.trim(),action:p.action,until:p.until,remoteSent:false,prescription:false};
 }else if(c.kind==='production.preventionDone'){
  k='healthLinks';const x=own(k).find(x=>x.id===p.planId&&x.kind==='prevention');
  if(!x||p.date<x.date||!label(p.note)||p.confirm!==true||own(k).some(y=>y.kind==='preventionDone'&&y.targetId===x.id))return no('INVALID_PREVENTION_COMPLETION');
  row={kind:'preventionDone',caseId:x.caseId,cycleId:x.cycleId,targetId:x.id,note:p.note.trim()};
 }else if(c.kind==='production.vaccinationTrace'){
  k='healthLinks';const e=own('animalEvents').find(e=>e.id===p.eventId&&e.type==='vaccination'),h=e&&own('herds').find(h=>h.id===e.herdId);
  if(!h||p.date<e.date||!label(p.note)||!label(p.professional)||p.confirm!==true||own(k).some(y=>y.kind==='vaccinationTrace'&&y.targetId===e.id))return no('INVALID_VACCINATION_TRACE');
  row={kind:'vaccinationTrace',targetId:e.id,herdId:h.id,quantity:e.quantity,unit:'head',note:p.note.trim(),professional:p.professional.trim(),verified:false};
 }else if(c.kind==='production.animalProductQuality'){
  k='healthLinks';const x=own('animalProducts').find(x=>x.id===p.productId);
  if(!x||p.date<x.date||!label(p.note)||!Number.isSafeInteger(p.temperatureDeciC)||p.temperatureDeciC< -1000||p.temperatureDeciC>1000||p.confirm!==true||own(k).some(y=>y.kind==='animalProductQuality'&&y.targetId===x.id&&y.date>p.date))return no('INVALID_PRODUCT_QUALITY');
  row={kind:'animalProductQuality',targetId:x.id,herdId:x.herdId,quantity:x.quantity,unit:x.unit,note:p.note.trim(),temperatureDeciC:p.temperatureDeciC,held:x.heldAtRecord||herdBlocked(s,c.farmId,x.herdId,x.date)||herdBlocked(s,c.farmId,x.herdId,p.date),saleAuthorized:false};
 }else if(c.kind==='production.fishLot'){
  k='healthLinks';const e=own('fishEvents').find(e=>e.id===p.eventId&&e.type==='harvest'),f=e&&own('fishCycles').find(f=>f.id===e.cycleId),w=p.waterId?own('waterChecks').find(w=>w.id===p.waterId&&w.cycleId===f?.id&&w.date<=e.date):null;
  if(!f||p.date<e.date||!positive(p.weightG)||!label(p.note)||p.confirm!==true||(p.waterId&&!w)||own(k).some(y=>y.kind==='fishLot'&&y.targetId===e.id))return no('INVALID_FISH_LOT');
  row={kind:'fishLot',targetId:e.id,fishCycleId:f.id,fishCount:e.quantity,quantity:p.weightG,unit:'g',note:p.note.trim(),waterId:w?.id??null,saleAuthorized:false,stockEffect:false};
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
