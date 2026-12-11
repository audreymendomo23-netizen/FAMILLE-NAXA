import {supplyState,passport,foodStorageStatus,foodWarehouseUsed,foodLossLedgerStatus,activeStorageIncident} from './supply.mjs';
import {lotAvailability} from './market.mjs';
const el=(tag,value)=>{const x=document.createElement(tag);if(value!==undefined)x.textContent=value;return x};
const opened=new Set();
export function mountSupply(host,s,commit,enabled){
 if(!s.farms.length)return;
 const n=supplyState(s),opts=(xs,f)=>xs.map(x=>[x.id,f(x)]),farms=opts(s.farms,x=>x.name);
 const section=title=>{const d=el('details');d.className='panel';d.append(el('summary',title));d.open=opened.has(title);d.addEventListener('toggle',()=>{if(d.isConnected){if(d.open)opened.add(title);else opened.delete(title)}});host.append(d);return d};
 const form=(host,title,fields,handler)=>{const f=el('form');f.className='panel';f.append(el('h2',title));const controls={};for(const [key,name,kind] of fields){const l=el('label',name),x=el(Array.isArray(kind)?'select':kind==='textarea'?'textarea':'input');x.setAttribute('aria-label',name);if(Array.isArray(kind)){for(const [v,n] of kind){const o=el('option',n);o.value=v;x.append(o)}}else if(kind!=='textarea'){x.type=kind??'text';if(kind==='number')x.step='1';if(kind==='date')x.value=new Date().toISOString().slice(0,10)}x.required=true;l.append(x);f.append(l);controls[key]=x}const b=el('button','Enregistrer');b.type='submit';b.disabled=!enabled;f.append(b);f.onsubmit=async e=>{e.preventDefault();const owner=f.closest('details');if(owner?.open){const summary=owner.querySelector(':scope > summary');if(summary)opened.add(summary.textContent)}b.disabled=true;try{await handler(Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value])))}catch{const msg=el('p','Saisie invalide.');msg.setAttribute('role','alert');f.append(msg)}finally{b.disabled=!enabled}};host.append(f)};
 const send=(kind,farmId,entityId,payload,expectedVersion=0)=>commit({kind,id:crypto.randomUUID(),farmId,entityId,payload,expectedVersion});
 const create=(kind,v)=>send(kind,v.farmId,crypto.randomUUID(),v);
 const num=(k,t)=>[k,t,'number'],day=(k,t)=>[k,t,'date'];
 const card=(d,t,b)=>{const x=el('section');x.className='panel';x.append(el('h2',t),el('p',b));d.append(x)};
 let d=section('Cartographie des parcelles');
 d.append(el('p','Coordonnées WGS84 manuelles, longitude puis latitude. Calcul estimatif hors ligne, sans carte de fond ni relevé cadastral.'));
 if(s.plots.length)form(d,'Délimiter une parcelle',[['plotId','Parcelle',opts(s.plots,x=>x.name)],['points','Coordonnées JSON [[lon,lat],…]','textarea'],['source','Origine des coordonnées',[['manual','Manuelle'],['gps_declared','GPS déclaré']]],['consent','Consentement',[['yes','Oui'],['no','Non']]]],v=>{const p=s.plots.find(x=>x.id===v.plotId),b=n.boundaries.find(x=>x.id===p.id&&x.farmId===p.farmId);return send('boundary.set',p.farmId,p.id,{points:JSON.parse(v.points),source:v.source,consent:v.consent==='yes'},b?.version??0)});
 for(const b of n.boundaries)card(d,s.plots.find(x=>x.id===b.id)?.name??'Parcelle',b.areaM2+' m² estimés · non cadastral');
 d=section('Transformation, qualité et traçabilité');
 const lots=s.events.filter(x=>x.type==='harvest').map(x=>lotAvailability(s,x.farmId,x.id)).filter(x=>x&&x.availableG>0);
 if(lots.length)form(d,'Transformer une récolte',[['lotId','Lot',opts(lots.map(x=>({...x,id:x.lotId})),x=>x.availableG+' g disponibles')],['product','Produit'],num('inputG','Matière entrante (g)'),num('outputG','Produit sortant (g)'),day('date','Date'),['reference','Référence du lot']],v=>{const l=lots.find(x=>x.lotId===v.lotId);return create('batch.create',{...v,farmId:l.farmId,inputG:Number(v.inputG),outputG:Number(v.outputG)})});
 for(const b of n.batches)card(d,b.product,b.outputG+' g · pertes '+b.lossG+' g · '+b.quality);
 const held=n.batches.filter(x=>x.quality==='held');if(held.length)form(d,'Revue qualité déclarative',[['target','Lot transformé',opts(held,x=>x.product)],['decision','Décision',[['released_declared','Libération déclarée'],['rejected','Rejet']]],['reference','Référence de contrôle']],v=>{const b=held.find(x=>x.id===v.target);return send('batch.review',b.farmId,b.id,v,b.version)});
 const released=n.batches.filter(x=>x.quality==='released_declared');if(released.length)form(d,'Remettre un lot en quarantaine',[['target','Lot transformé',opts(released,x=>x.product)],day('date','Date'),['reference','Motif']],v=>{const b=released.find(x=>x.id===v.target);return send('batch.hold',b.farmId,b.id,v,b.version)});
 if(n.batches.length)form(d,'Relevé de température',[['batchId','Lot transformé',opts(n.batches,x=>x.product)],day('date','Date'),num('temperatureDeciC','Température en dixièmes de °C'),['reference','Référence de mesure']],v=>{const b=n.batches.find(x=>x.id===v.batchId);return create('cold.record',{...v,farmId:b.farmId,temperatureDeciC:Number(v.temperatureDeciC)})});
 for(const x of n.coldEvents)card(d,'Relevé déclaré',(x.temperatureDeciC/10)+' °C · conformité non évaluée');
 for(const h of s.events.filter(x=>x.type==='harvest')){const p=passport(s,h.farmId,h.id);if(!p)continue;const cardEl=el('section');cardEl.className='panel';cardEl.append(el('h2','Passeport local · '+(p.crop??'Récolte')),el('p','Non certifié · aucune identité ni position précise publiée'));const b=el('button','Exporter le passeport JSON');b.type='button';b.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'})),a=el('a');a.href=url;a.download='lot-'+p.lotId+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};cardEl.append(b);d.append(cardEl)}
 d=section('Entreposage des récoltes et produits transformés');
 d.append(el('p','Stock réservé localement ; emplacement déclaré, capacité physique non vérifiée. Les inventaires ne corrigent pas automatiquement les quantités.'));
 for(const farm of s.farms){
  form(d,'Déclarer un magasin alimentaire · '+farm.name,[['name','Nom'],num('capacityG','Capacité déclarée (g)'),day('date','Date'),['reference','Référence'],['confirm','Confirmer',[['no','Non'],['yes','Oui']]]],v=>send('batch.warehouseCreate',farm.id,crypto.randomUUID(),{...v,capacityG:Number(v.capacityG),confirm:v.confirm==='yes'}));
  for(const w of (s.foodWarehouses??[]).filter(x=>x.farmId===farm.id)){const used=foodWarehouseUsed(s,farm.id,w.name);card(d,w.name,used+'/'+w.capacityG+' g · disponible '+(BigInt(w.capacityG)-used)+' g');form(d,'Modifier capacité · '+w.name,[num('capacityG','Capacité (g)'),day('date','Date'),['reference','Référence'],['confirm','Confirmer',[['no','Non'],['yes','Oui']]]],v=>send('batch.warehouseResize',farm.id,w.id,{...v,capacityG:Number(v.capacityG),confirm:v.confirm==='yes'},w.version));}
  const sources=[...s.events.filter(x=>x.farmId===farm.id&&x.type==='harvest'&&(lotAvailability(s,farm.id,x.id)?.availableG??0)>0).map(x=>({id:'harvest:'+x.id,label:x.note+' · récolte'})),...n.batches.filter(x=>x.farmId===farm.id).map(x=>({id:'batch:'+x.id,label:x.product+' · transformé'}))];
  if(sources.length)form(d,'Entreposer · '+farm.name,[['source','Source',opts(sources,x=>x.label)],['location','Emplacement déclaré'],num('quantityG','Quantité (g)'),day('date','Date'),['reference','Référence'],['confirm','Confirmer',[['no','Non'],['yes','Oui']]]],v=>{const [sourceKind,sourceId]=v.source.split(':');return send('batch.storageIn',farm.id,crypto.randomUUID(),{sourceKind,sourceId,location:v.location,quantityG:Number(v.quantityG),date:v.date,reference:v.reference,confirm:v.confirm==='yes'})});
  for(const row of (s.foodStorage??[]).filter(x=>x.farmId===farm.id)){
   const status=foodStorageStatus(s,row);card(d,row.location,row.sourceKind+' · '+row.remainingG+' g réservés · '+(status.blocked?'sortie bloquée':'sortie possible')+' · '+status.quality);
   for(const h of row.history)if(h.type==='count')d.append(el('p',h.date+' · comptage '+h.observedG+' g · écart '+h.differenceG+' g · '+h.reference));
   for(const h of row.history.filter(h=>h.type==='temperature'))d.append(el('p',h.date+' · '+(h.temperatureDeciC/10)+' °C · '+h.observer+' · '+h.evidenceReference+' · '+h.reference+' · conformité non évaluée'));
   if(row.remainingG>0)form(d,'Relevé de température du lot · '+row.location,[num('temperatureDeciC','Température (dixièmes °C)'),['observer','Alias observateur'],['evidenceReference','Référence du relevé'],day('date','Date'),['reference','Référence unique'],['confirm','Confirmer',[['no','Non'],['yes','Oui']]]],v=>send('batch.storageTemperature',farm.id,row.id,{...v,temperatureDeciC:String(v.temperatureDeciC).trim()===''?null:Number(v.temperatureDeciC),confirm:v.confirm==='yes'},row.version));
   const last=row.history.at(-1),incident=activeStorageIncident(row);
   for(const h of row.history.filter(h=>h.type.startsWith('conservation_')))d.append(el('p',h.date+' · '+h.type+' · '+h.reference+' · '+h.reason+' · '+h.evidenceReference));
   if(row.remainingG>0){
    const temperatures=row.history.filter(h=>h.type==='temperature');
    const common=[['actor','Alias responsable'],['reason','Motif / constat'],['evidenceReference','Référence preuve'],day('date','Date'),['reference','Référence décision'],['confirm','Confirmer',[['no','Non'],['yes','Oui']]]];
    const sendIncident=(kind,v,extra)=>send(kind,farm.id,row.id,{...v,...extra,confirm:v.confirm==='yes'},row.version);
    const unused=temperatures.filter(h=>!row.history.some(z=>z.type==='conservation_incident'&&z.temperatureReference===h.reference));
    if(!incident&&unused.length)form(d,'Déclarer incident de conservation et bloquer la sortie',[['temperatureReference','Relevé concerné',opts(unused.map(h=>({...h,id:h.reference})),h=>h.reference+' · '+h.temperatureDeciC/10+' °C')],...common],v=>sendIncident('batch.storageIncident',v,{observer:v.actor}));
    if(incident){
     d.append(el('p','Incident actif '+incident.reference+' · blocage conservatoire · aucune certification.'));
     const fresh=temperatures.filter(h=>row.history.indexOf(h)>row.history.indexOf(incident));
     if(fresh.length)form(d,'Revue humaine de l’incident',[['temperatureReference','Nouveau relevé',opts(fresh.map(h=>({...h,id:h.reference})),h=>h.reference)],['decision','Décision',[['maintain_hold','Maintenir le blocage'],['reviewed_declared','Revue déclarée favorable']]],...common],v=>sendIncident('batch.storageIncidentReview',v,{inspector:v.actor,incidentReference:incident.reference}));
     if(last?.type==='conservation_review'&&last.decision==='reviewed_declared')form(d,'Clôturer le blocage conservatoire local (pas une certification)',common,v=>sendIncident('batch.storageIncidentClose',v,{approver:v.actor,incidentReference:incident.reference,inspectionReference:last.reference}));
    }
   }
   if(row.collectionStopId&&row.quarantine&&row.remainingG>0){
    form(d,'Contrôle qualité déclaré · '+row.location,[['decision','Constat',[['acceptable_declared','Acceptable déclaré'],['rejected_declared','Rejet déclaré']]],['inspector','Alias contrôleur'],['evidenceReference','Référence preuve externe'],['reason','Observations'],day('date','Date'),['reference','Référence contrôle'],['confirm','Confirmer',[['no','Non'],['yes','Oui']]]],v=>send('batch.storageInspect',farm.id,row.id,{...v,quantityG:row.remainingG,confirm:v.confirm==='yes'},row.version));
    if(row.sourceKind==='harvest'&&last?.type==='quality_inspection'&&last.decision==='acceptable_declared')form(d,'Lever localement l’isolement du retour (pas une certification sanitaire)',[['approver','Alias approbateur distinct'],['reason','Motif'],day('date','Date'),['reference','Référence décision'],['confirm','Confirmer',[['no','Non'],['yes','Oui']]]],v=>send('batch.storageReleaseReturn',farm.id,row.id,{...v,inspectionReference:last.reference,confirm:v.confirm==='yes'},row.version));
    if(row.sourceKind==='collection')d.append(el('p','Stock tiers bloqué : transfert de propriété et autorisation non établis.'));
   }
   if(last?.type==='count'&&last.differenceG<0)form(d,'Approuver la perte déclarée · '+(-last.differenceG)+' g',[['reason','Motif'],day('date','Date'),['reference','Référence décision'],['confirm','Confirmer',[['no','Non'],['yes','Oui']]]],v=>send('batch.storageApproveLoss',farm.id,row.id,{...v,countReference:last.reference,confirm:v.confirm==='yes'},row.version));
   if(last?.type==='count'&&last.differenceG>0)d.append(el('p','Surplus à investiguer : aucune création de stock.'));
   for(const loss of row.history.filter(h=>h.type==='loss')){
    const status=foodLossLedgerStatus(s,row,loss);d.append(el('p','Perte '+loss.quantityG+' g · '+loss.reference+' · '+status));
    const entries=(s.ledgerEntries??[]).filter(e=>e.farmId===farm.id&&!e.reversalOf&&e.date>=loss.date&&s.outbox.some(z=>z.command?.kind==='ledger.post'&&z.command.farmId===farm.id&&z.command.entityId===e.id)&&!(s.ledgerEntries??[]).some(z=>z.farmId===farm.id&&z.reversalOf===e.id)&&!(s.foodStorage??[]).some(r=>r.farmId===farm.id&&r.history.some(h=>h.type==='loss_link'&&h.ledgerId===e.id)));
    if(status==='unvalued'&&entries.length)form(d,'Rapprocher une écriture existante · '+loss.reference,[['ledgerId','Écriture',opts(entries,e=>e.reference+' · '+e.amountXaf+' FCFA')],day('date','Date'),['reference','Référence rapprochement'],['confirm','Confirmer',[['no','Non'],['yes','Oui']]]],v=>send('batch.storageLinkLoss',farm.id,row.id,{...v,lossReference:loss.reference,confirm:v.confirm==='yes'},row.version));
   }
   for(const [kind,title] of [['batch.storageOut','Sortir vers stock disponible'],['batch.storageCount','Consigner un inventaire']]){
    if(kind==='batch.storageOut'&&(status.blocked||row.remainingG===0))continue;
    form(d,title+' · '+row.location,[num('quantityG','Quantité (g)'),day('date','Date'),['reference','Référence'],['confirm','Confirmer',[['no','Non'],['yes','Oui']]]],v=>send(kind,farm.id,row.id,{quantityG:Number(v.quantityG),date:v.date,reference:v.reference,confirm:v.confirm==='yes'},row.version));
   }
  }
 }
 d=section('Équipements et maintenance');
 form(d,'Ajouter un équipement',[['farmId','Exploitation',farms],['name','Nom de l’équipement'],['reference','Référence']],v=>create('equipment.create',v));
 for(const e of n.equipment){
  const equipmentCard=el('section');equipmentCard.className='panel';equipmentCard.dataset.equipmentId=e.id;
  const state=el('p',e.status==='maintenance'?'En maintenance':'Disponible');state.dataset.equipmentStatus=e.status;
  equipmentCard.append(el('h2',e.name),state,el('p',e.rateXaf===undefined?'Tarif non renseigné':e.rateXaf+' FCFA / réservation'));
  d.append(equipmentCard);
 }
 const rateable=n.equipment.filter(x=>x.status==='available');if(rateable.length)form(d,'Définir le tarif de location',[['target','Équipement',opts(rateable,x=>x.name)],num('rateXaf','Tarif fixe FCFA par réservation'),['reference','Référence tarifaire']],v=>{const e=rateable.find(x=>x.id===v.target);return send('equipment.rate',e.farmId,e.id,{...v,rateXaf:Number(v.rateXaf)},e.version)});
 const available=n.equipment.filter(x=>x.status==='available');if(available.length)form(d,'Réserver un équipement',[['equipmentId','Équipement',opts(available,x=>x.name)],day('start','Début'),day('end','Fin'),['alias','Alias demandeur']],v=>{const e=available.find(x=>x.id===v.equipmentId);return create('equipment.reserve',{...v,farmId:e.farmId})});
 for(const b of n.bookings)card(d,'Réservation',b.start+' → '+b.end+' · '+b.status+' · '+(b.quotedXaf===undefined?'Tarif non renseigné':b.quotedXaf+' FCFA déclarés')+' · paiement non vérifié');
 for(const f of s.farms){const priced=available.filter(x=>x.farmId===f.id&&Number.isSafeInteger(x.rateXaf)&&x.rateXaf>0);if(priced.length>=2){
  const group=el('section');group.className='panel';group.append(el('h2','Devis groupé · '+f.name),el('p','Tarifs fixes par réservation, devis local sans blocage de stock.'));
  const choices=priced.map(e=>{const l=el('label',e.name+' · '+e.rateXaf+' FCFA'),i=el('input');i.type='checkbox';l.append(i);group.append(l);return [e.id,i]});
  form(group,'Préparer le devis groupé',[day('start','Début'),day('end','Fin'),['alias','Alias demandeur'],['reference','Référence devis'],['confirm','Confirmer le brouillon',[['no','Non'],['yes','Oui']]]],v=>create('equipment.groupQuote',{...v,farmId:f.id,equipmentIds:choices.filter(x=>x[1].checked).map(x=>x[0]),confirm:v.confirm==='yes'}));d.append(group);
 }}
 for(const q of s.equipmentQuotes??[]){const quoteCard=el('section');quoteCard.className='panel';quoteCard.dataset.equipmentQuoteId=q.id;quoteCard.append(el('h2','Devis groupé'),el('p',q.reference+' · '+q.lines.length+' équipements · '+q.totalXaf+' FCFA · brouillon non réservé'));for(const line of q.lines)quoteCard.append(el('p',(n.equipment.find(e=>e.id===line.equipmentId&&e.farmId===q.farmId)?.name??line.equipmentId)+' · '+line.rateXaf+' FCFA'));d.append(quoteCard)}
 const reserved=n.bookings.filter(x=>x.status==='reserved');for(const [kind,title] of [['equipment.cancel','Annuler la réservation'],['equipment.complete','Déclarer le retour']])if(reserved.length)form(d,title,[['target','Réservation',opts(reserved,x=>x.alias+' '+x.start)],['reference','Référence']],v=>{const x=reserved.find(x=>x.id===v.target);return send(kind,x.farmId,x.id,v,x.version)});
 for(const [kind,title,list] of [['equipment.hold','Mettre en maintenance',available],['equipment.release','Déclarer la fin de maintenance',n.equipment.filter(x=>x.status==='maintenance')]])if(list.length)form(d,title,[['target','Équipement',opts(list,x=>x.name)],['reference','Référence de contrôle']],v=>{const x=list.find(x=>x.id===v.target);return send(kind,x.farmId,x.id,v,x.version)});
}
