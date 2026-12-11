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
