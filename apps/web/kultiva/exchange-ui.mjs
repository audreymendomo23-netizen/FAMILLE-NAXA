import {publicLocalPassport,localPriceSummary} from './exchange.mjs';
export function mountExchange(root,s,commit,enabled){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t)n.textContent=t;return n};
 const box=el('section');box.className='panel';box.append(el('h2','Négociations, litiges, interventions et communauté'),el('p','Registres locaux. Aucun contrat, paiement, publication externe ou médiation officielle.'));
 const field=(name,type='text')=>{const l=el('label',name),i=el('input');i.type=type;l.append(i);box.append(l);return i};
 const date=field('Date','date'),ref=field('Référence'),note=field('Objet / motif / observation'),buyer=field('Alias acheteur'),qty=field('Quantité (g)','number'),price=field('Prix FCFA/kg','number'),expiry=field('Validité du devis','date'),confirm=field('Confirmation explicite','checkbox'),operator=field('Alias opérateur');
 const condition=el('select');condition.setAttribute('aria-label','État déclaré du matériel');for(const [value,label] of [['unassessed','Non évalué'],['good','Bon état déclaré'],['damaged','Dégradation déclarée']]){const o=el('option',label);o.value=value;condition.append(o)}const conditionLabel=el('label','État déclaré du matériel');conditionLabel.append(condition);box.append(conditionLabel);
 const send=(farmId,kind,entityId,expectedVersion,p)=>commit({id:crypto.randomUUID(),farmId,kind,entityId,expectedVersion,payload:{date:date.value,reference:ref.value,confirm:confirm.checked,...p}});
 const terms=()=>({quantityG:Number(qty.value),priceXafPerKg:Number(price.value),expiry:expiry.value});
 const btn=(title,fn)=>{const b=el('button',title);b.type='button';b.disabled=!enabled;b.onclick=fn;box.append(b)};
 for(const f of s.farms){
  box.append(el('h3',f.name));
  const today=new Date().toISOString().slice(0,10);
  box.append(el('p','Observatoire : relevés examinés, datés et sourcés ; médiane entière indicative, aucune prévision.'));
  for(const x of localPriceSummary(s,f.id,today))box.append(el('p',x.product+' · '+x.market+' · '+x.count+' relevés · '+x.min+'–'+x.max+' FCFA/kg · médiane '+x.medianXaf+' · '+x.firstDate+' à '+x.lastDate+' · sources '+x.sources.join(', ')));
  for(const h of s.events.filter(x=>x.farmId===f.id&&x.type==='harvest'&&x.unit==='g')){
   const p=publicLocalPassport(s,f.id,h.id);if(p){box.append(el('p','Passeport local '+p.lotId+' · '+p.crop+' · '+p.harvestDate+' · '+p.harvestG+' g · livré '+p.deliveredG+' g'+(p.held?' · RAPPEL':'')+' · non certifié'));for(const b of p.batches)box.append(el('p',b.product+' · '+b.outputG+' g · '+b.quality));}
   btn('Préparer un devis pour '+h.id,()=>send(f.id,'exchange.quote',crypto.randomUUID(),0,{lotId:h.id,title:note.value,buyerAlias:buyer.value,...terms()}));
  }
  for(const q of (s.exchangeQuotes??[]).filter(x=>x.farmId===f.id)){box.append(el('p',q.title+' · '+q.quantityG+' g · '+q.priceXafPerKg+' FCFA/kg · '+q.status+' · '+q.history.length+' révisions'));if(q.status==='proposed'){
   btn('Contre-offre',()=>send(f.id,'exchange.counter',q.id,q.version,terms()));btn('Accepter et réserver',()=>send(f.id,'exchange.accept',q.id,q.version,{offerId:crypto.randomUUID(),orderId:crypto.randomUUID()}));btn('Refuser',()=>send(f.id,'exchange.reject',q.id,q.version,{}));}}
  for(const o of (s.orders??[]).filter(x=>x.farmId===f.id&&x.state!=='cancelled'))btn('Ouvrir un litige '+o.id,()=>send(f.id,'exchange.dispute',crypto.randomUUID(),0,{orderId:o.id,reason:note.value}));
  for(const x of (s.exchangeDisputes??[]).filter(x=>x.farmId===f.id)){box.append(el('p',x.reason+' · '+x.status));if(x.status==='open'){btn('Accord déclaré',()=>send(f.id,'exchange.resolve',x.id,x.version,{outcome:'agreement_declared'}));btn('Clore sans accord',()=>send(f.id,'exchange.resolve',x.id,x.version,{outcome:'unresolved_closed'}));}}
  for(const b of (s.bookings??[]).filter(x=>x.farmId===f.id&&['reserved','completed_declared'].includes(x.status)))btn('Consigner une intervention '+b.id,()=>send(f.id,'exchange.intervention',crypto.randomUUID(),0,{bookingId:b.id,note:note.value,operator:operator.value,condition:condition.value}));
  for(const x of (s.exchangeInterventions??[]).filter(x=>x.farmId===f.id)){box.append(el('p',x.date+' · '+x.note+' · '+x.reference+' · '+(x.operator??'Opérateur non renseigné')+' · '+(x.condition??'État non évalué')+' · '+(x.disputeStatus??'Sans litige')));if(!x.disputeStatus)btn('Ouvrir un litige matériel',()=>send(f.id,'exchange.interventionDispute',x.id,x.version,{reason:note.value}));if(x.disputeStatus==='open'){btn('Accord matériel déclaré',()=>send(f.id,'exchange.interventionResolve',x.id,x.version,{outcome:'agreement_declared'}));btn('Clore le litige sans accord',()=>send(f.id,'exchange.interventionResolve',x.id,x.version,{outcome:'unresolved_closed'}));}}
  btn('Ajouter une publication locale',()=>send(f.id,'exchange.post',crypto.randomUUID(),0,{note:note.value}));
  for(const x of (s.exchangePosts??[]).filter(x=>x.farmId===f.id)){box.append(el('p',x.status==='hidden_local'?'Publication masquée':x.note));if(x.status==='visible_local')btn('Signaler',()=>send(f.id,'exchange.report',crypto.randomUUID(),0,{postId:x.id,reason:note.value}));}
  for(const x of (s.exchangeReports??[]).filter(x=>x.farmId===f.id)){box.append(el('p',x.reason+' · '+x.status));if(x.status==='pending'){btn('Masquer localement',()=>send(f.id,'exchange.moderate',x.id,x.version,{outcome:'hide'}));btn('Classer le signalement',()=>send(f.id,'exchange.moderate',x.id,x.version,{outcome:'dismiss'}));}if(x.status==='hide')btn('Contester le masquage',()=>send(f.id,'exchange.appeal',x.id,x.version,{reason:note.value}));if(x.status==='appealed'){btn('Restaurer après réexamen',()=>send(f.id,'exchange.appealReview',x.id,x.version,{outcome:'restore'}));btn('Maintenir le masquage',()=>send(f.id,'exchange.appealReview',x.id,x.version,{outcome:'uphold'}));}}
 }root.append(box);
}
