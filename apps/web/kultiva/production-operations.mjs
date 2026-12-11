// Read-only production dossiers over the canonical journals; no invented harvest, sale or certification.
export const LOYABLE_TERRAIN='https://loyable.naxa.cm/marketplace';
export const productionTracks={B01:'Culture végétale',B02:'Élevage',B03:'Aviculture / œufs',B04:'Production laitière',B05:'Pisciculture',B06:'Pêche',B07:'Foncier',B08:'Eau et environnement'};
const own=(s,k,f)=> (s[k]??[]).filter(x=>x.farmId===f);
const label=x=>typeof x==='string'&&x.trim().length>=1&&x.trim().length<=120;
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
export function productionDossiers(s,farmId){
 if(!s.farms.some(x=>x.id===farmId))return [];
 const get=k=>own(s,k,farmId),rows=[];
 const push=(track,x,name,start,groups)=>rows.push({track,targetId:x.id,name,start,checks:groups.map(([key,records])=>({key,ids:[...new Set(records.map(r=>r.id))].sort(),latestDate:records.map(r=>r.date??r.end??r.start??start).sort().at(-1)??start}))});
 for(const x of get('cycles')){
  const links=get('productionLinks').filter(y=>y.cycleId===x.id),events=get('events').filter(y=>y.cycleId===x.id);
  push('B01',x,x.crop,x.start,[['semences',get('varietyDeclarations').filter(y=>y.cycleId===x.id)],['pépinière',links.filter(y=>y.kind==='nurseryTrace')],['intrants',get('fertilizations').filter(y=>y.cycleId===x.id)],['récolte',events.filter(y=>y.type==='harvest')],['classement',links.filter(y=>y.kind==='harvestGrade')]]);
  push('B08',x,x.crop,x.start,[['irrigation',get('irrigations').filter(y=>y.cycleId===x.id)],['budget eau',links.filter(y=>y.kind==='waterBudget')],['rotation',get('rotations').filter(y=>y.previousCycleId===x.id)],['environnement',get('crossWaveLinks').filter(y=>y.kind==='environmentMeasure'&&y.cycleId===x.id)]]);
 }
 for(const x of get('herds')){
  const events=get('animalEvents').filter(y=>y.herdId===x.id),products=get('animalProducts').filter(y=>y.herdId===x.id),health=get('healthLinks').filter(y=>y.herdId===x.id);
  push('B02',x,x.name,x.start,[['identification',get('animals').filter(y=>y.herdId===x.id)],['alimentation',events.filter(y=>y.type==='feed')],['poids',events.filter(y=>y.type==='weight')],['mouvements',events.filter(y=>['birth','arrival','departure','death'].includes(y.type))],['vaccination tracée',health.filter(y=>y.kind==='vaccinationTrace')]]);
  for(const [track,type] of [['B03','eggs'],['B04','milk']])for(const p of products.filter(y=>y.type===type))push(track,p,x.name+' · '+p.quantity+' '+p.unit,p.date,[['production',[p]],['alimentation',events.filter(y=>y.type==='feed'&&y.date<=p.date)],['contrôle qualité',health.filter(y=>y.kind==='animalProductQuality'&&y.targetId===p.id)]]);
 }
 for(const x of get('fishCycles')){const ev=get('fishEvents').filter(y=>y.cycleId===x.id);push('B05',x,x.species,x.start,[['alimentation',ev.filter(y=>y.type==='feed')],['eau',get('waterChecks').filter(y=>y.cycleId===x.id)],['récolte',ev.filter(y=>y.type==='harvest')],['lot pondéré',get('healthLinks').filter(y=>y.kind==='fishLot'&&y.fishCycleId===x.id)]]);}
 for(const x of get('captures'))push('B06',x,x.species+' · '+x.quantityG+' g',x.date,[['capture',[x]],['froid',get('captureCold').filter(y=>y.captureId===x.id)]]);
 for(const x of get('plots'))push('B07',x,x.name,'0001-01-01',[['statut',get('landDeclarations').filter(y=>y.plotId===x.id)],['justificatifs',get('landDocuments').filter(y=>y.plotId===x.id)],['limites',get('boundaries').filter(y=>y.id===x.id)]]);
 return rows;
}
export function landListingUrl(listingId){return validId(listingId)?LOYABLE_TERRAIN+'?annonce='+encodeURIComponent(listingId):null}
export function productionOperation(s,c,p){
 if(['production.outputRegister','production.outputEvent','production.landLeadStep'].includes(c.kind))return productionFollowthrough(s,c,p);
 const no=reason=>({ok:false,reason}),kind=c.kind,rows=kind==='production.landLead'?(s.landLeads??[]):(s.productionReviews??[]);
 if(p.confirm!==true||rows.some(r=>r.id===c.entityId||r.farmId===c.farmId&&r.reference.toUpperCase()===p.reference.trim().toUpperCase()))return no('INVALID_PRODUCTION_REVIEW');
 let record;
 if(kind==='production.landLead'){
  const url=landListingUrl(p.listingId);
  if(!url||!label(p.city)||!['rent','purchase','partner'].includes(p.intent)||rows.some(r=>r.farmId===c.farmId&&r.listingId===p.listingId))return no('INVALID_LAND_LEAD');
  record={source:'loyable',listingId:p.listingId,url,city:p.city.trim(),intent:p.intent,status:'shortlisted_declared',verified:false};
 }else{
  const x=productionDossiers(s,c.farmId).find(r=>r.track===p.track&&r.targetId===p.targetId);
  if(!x||!label(p.note)||p.date<x.start||x.checks.some(r=>r.latestDate>p.date)||!['review','action_required'].includes(p.decision))return no('INVALID_PRODUCTION_REVIEW');
  record={track:x.track,targetId:x.targetId,checks:x.checks,decision:p.decision,note:p.note.trim(),qualified:false};
 }
 const key=kind==='production.landLead'?'landLeads':'productionReviews';
 return {ok:true,state:{...s,[key]:[...rows,{id:c.entityId,farmId:c.farmId,date:p.date,reference:p.reference.trim(),...record}],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}

export function productiveSources(s,farmId){
 return [...own(s,'animalProducts',farmId).map(x=>({kind:x.type,id:x.id,date:x.date,quantity:x.quantity,unit:x.unit})),...own(s,'healthLinks',farmId).filter(x=>x.kind==='fishLot').map(x=>({kind:'fish',id:x.id,date:x.date,quantity:x.quantity,unit:'g'})),...own(s,'captures',farmId).map(x=>({kind:'capture',id:x.id,date:x.date,quantity:x.quantityG,unit:'g'}))];
}
export function landLeadStatus(s,lead){return (s.landLeadSteps??[]).filter(x=>x.farmId===lead.farmId&&x.leadId===lead.id).at(-1)?.action??'shortlisted_declared'}
export function outputBalance(s,row){const events=(s.productiveOutputEvents??[]).filter(x=>x.farmId===row.farmId&&x.outputId===row.id);return {quantity:row.initialQuantity-events.filter(x=>x.action==='loss').reduce((n,e)=>n+e.quantity,0),unit:row.unit,location:events.filter(x=>x.action==='transfer').at(-1)?.location??row.location,version:events.length,commercialAuthorized:false}}
function productionFollowthrough(s,c,p){
 const no=()=>({ok:false,reason:'INVALID_PRODUCTION_FOLLOWTHROUGH'}),kind=c.kind;
 const rows=kind==='production.outputRegister'?(s.productiveOutputs??[]):kind==='production.outputEvent'?(s.productiveOutputEvents??[]):(s.landLeadSteps??[]);
 if(p.confirm!==true||rows.some(r=>r.id===c.entityId||r.farmId===c.farmId&&r.reference.toUpperCase()===p.reference.trim().toUpperCase()))return no();
 let row,key;
 if(kind==='production.outputRegister'){
  const x=productiveSources(s,c.farmId).find(x=>x.kind===p.sourceKind&&x.id===p.sourceId);
  if(!x||!label(p.location)||p.date<x.date||!Number.isSafeInteger(x.quantity)||x.quantity<=0||rows.some(r=>r.farmId===c.farmId&&r.sourceKind===x.kind&&r.sourceId===x.id))return no();
  key='productiveOutputs';row={sourceKind:x.kind,sourceId:x.id,initialQuantity:x.quantity,unit:x.unit,location:p.location.trim(),commercialAuthorized:false};
 }else if(kind==='production.outputEvent'){
  const x=(s.productiveOutputs??[]).find(x=>x.id===p.outputId&&x.farmId===c.farmId),events=rows.filter(r=>r.farmId===c.farmId&&r.outputId===p.outputId);
  if(!x||!label(p.note)||p.date<x.date||events.some(e=>e.date>p.date)||p.version!==events.length)return no();
  const bal=outputBalance(s,x);if(!['count','loss','transfer'].includes(p.action)||bal.quantity<=0)return no();
  if(p.action==='transfer'){if(!label(p.location)||p.location.trim().toUpperCase()===bal.location.toUpperCase())return no();row={location:p.location.trim()}}
  else if(p.action==='count'){if(!Number.isSafeInteger(p.quantity)||p.quantity<0)return no();row={quantity:p.quantity,expectedQuantity:bal.quantity}}
  else {const count=events.at(-1);if(!count||count.action!=='count'||count.expectedQuantity!==bal.quantity||count.quantity>=bal.quantity||p.countReference!==count.reference||p.quantity!==bal.quantity-count.quantity)return no();row={quantity:p.quantity,countReference:count.reference}}
  key='productiveOutputEvents';row={...row,outputId:x.id,action:p.action,note:p.note.trim(),unit:x.unit,commercialAuthorized:false};
 }else{
  const lead=(s.landLeads??[]).find(x=>x.farmId===c.farmId&&x.id===p.leadId),events=rows.filter(x=>x.farmId===c.farmId&&x.leadId===p.leadId);
  if(!lead||p.date<lead.date||events.some(x=>x.date>p.date)||p.version!==events.length||!label(p.note)||!label(p.evidenceReference))return no();
  const prev=landLeadStatus(s,lead),allowed={shortlisted_declared:['visit_planned','rejected'],visit_planned:['visit_declared','rejected'],visit_declared:['reviewed_declared','rejected'],reviewed_declared:['retained_for_verification','rejected']};
  if(!allowed[prev]?.includes(p.action))return no();
  key='landLeadSteps';row={leadId:lead.id,action:p.action,note:p.note.trim(),evidenceReference:p.evidenceReference.trim(),rightsVerified:false};
 }
 return {ok:true,state:{...s,[key]:[...rows,{id:c.entityId,farmId:c.farmId,date:p.date,reference:p.reference.trim(),...row}],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
