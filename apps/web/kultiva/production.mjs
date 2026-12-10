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
