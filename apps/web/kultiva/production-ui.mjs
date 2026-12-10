import {rotationSummary,currentVarieties} from './production.mjs';
export function mountProduction(root,s,commit,enabled){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t)n.textContent=t;return n};
 const box=el('section');box.className='panel';box.append(el('h2','Foncier, semences, rotations et pêche'),el('p','Déclarations locales ; aucun titre, semence, autorisation de pêche ou conformité sanitaire certifiés.'));
 const field=(name,type='text')=>{const l=el('label',name),i=el('input');i.type=type;l.append(i);box.append(l);return i};
 const select=(name,values)=>{const l=el('label',name),i=el('select');for(const [v,t] of values){const o=el('option',t);o.value=v;i.append(o)}l.append(i);box.append(l);return i};
 const date=field('Date','date'),ref=field('Référence'),confirm=field('Confirmer la déclaration','checkbox');
 const status=select('Statut foncier',[['owned','Possédé'],['rent','Location'],['partner','Partenariat'],['search','Recherche']]);
 const variety=field('Variété'),supplier=field('Fournisseur'),seedLot=field('Lot de semences'),expiry=field('Échéance semences','date'),nextCrop=field('Culture suivante'),action=select('Action',[['rotation','Rotation'],['compost','Compost'],['agroforestry','Agroforesterie'],['erosion','Érosion']]);
 const documentKind=select('Type de justificatif',[['title','Titre déclaré'],['lease','Bail'],['partnership','Partenariat'],['other','Autre']]),documentAlias=field('Alias du justificatif (sans données sensibles)'),validUntil=field('Validité du justificatif','date');
 const zone=field('Zone de pêche'),species=field('Espèce'),qty=field('Capture (g)','number'),ice=field('Glace (g)','number'),temperature=field('Température (dixièmes °C)','number');
 const send=(farmId,kind,p,version=0)=>commit({id:crypto.randomUUID(),entityId:crypto.randomUUID(),farmId,kind,expectedVersion:version,payload:{date:date.value,reference:ref.value,...p}});
 const btn=(name,fn)=>{const b=el('button',name);b.type='button';b.disabled=!enabled;b.onclick=fn;box.append(b)};
 for(const f of s.farms){box.append(el('h3',f.name));
  for(const p of s.plots.filter(x=>x.farmId===f.id)){box.append(el('p',p.name));btn('Consigner le statut foncier de '+p.name,()=>send(f.id,'production.land',{plotId:p.id,status:status.value,confirm:confirm.checked}));
   const b=(s.boundaries??[]).find(x=>x.farmId===f.id&&x.id===p.id);box.append(el('p','Surface déclarée : '+p.areaM2+' m² · '+(b?b.areaM2+' m² estimés, version '+b.version:'Aucune limite déclarée')));
   for(const r of (s.landDeclarations??[]).filter(x=>x.farmId===f.id&&x.plotId===p.id)){box.append(el('p',r.date+' · '+r.status+' · '+r.reference));btn('Associer un justificatif '+r.reference,()=>send(f.id,'production.landDocument',{plotId:p.id,landId:r.id,documentKind:documentKind.value,documentAlias:documentAlias.value,validUntil:validUntil.value,boundaryVersion:b?.version??0,confirm:confirm.checked}));}
   for(const d of (s.landDocuments??[]).filter(x=>x.farmId===f.id&&x.plotId===p.id))box.append(el('p',d.documentKind+' · '+d.documentAlias+' · '+(d.validUntil??'Sans échéance déclarée')+' · version limite '+d.boundaryVersion+' · non vérifié'));
   const hist=rotationSummary(s,f.id,p.id);for(const cy of hist.history){box.append(el('p',cy.crop+' · '+cy.start+' → '+(cy.end??'actif')));if(cy.end)btn('Planifier après '+cy.crop,()=>send(f.id,'production.rotation',{plotId:p.id,cycleId:cy.cycleId,nextCrop:nextCrop.value,action:action.value}));else btn('Déclarer une variété pour '+cy.crop,()=>send(f.id,'production.variety',{cycleId:cy.cycleId,variety:variety.value,supplier:supplier.value,seedLot:seedLot.value,expiry:expiry.value}));
    for(const v of (s.varietyDeclarations??[]).filter(x=>x.farmId===f.id&&x.cycleId===cy.cycleId)){const current=currentVarieties(s,f.id,cy.cycleId).some(x=>x.id===v.id);box.append(el('p',v.variety+' · '+v.seedLot+' · '+v.expiry+' · v'+(v.version??1)+' · '+(current?'Actuel':'Historique')));if(!cy.end&&current)btn('Réviser le lot '+v.seedLot,()=>send(f.id,'production.varietyRevise',{cycleId:cy.cycleId,previousId:v.id,variety:variety.value,supplier:supplier.value,expiry:expiry.value,confirm:confirm.checked},v.version??1));}}
   for(const r of hist.plans)box.append(el('p',r.action+' · '+r.nextCrop+' · '+r.date+' · plan déclaré'));
  }
  btn('Consigner une capture',()=>send(f.id,'production.capture',{zone:zone.value,species:species.value,quantityG:Number(qty.value),iceG:ice.value===''?0:Number(ice.value),confirm:confirm.checked}));
  for(const x of (s.captures??[]).filter(x=>x.farmId===f.id)){box.append(el('p',x.species+' · '+x.quantityG+' g · glace '+x.iceG+' g · '+x.zone+' · '+x.reference));btn('Relever la température '+x.reference,()=>send(f.id,'production.captureCold',{captureId:x.id,temperatureDeciC:Number(temperature.value||NaN)}));for(const r of (s.captureCold??[]).filter(r=>r.farmId===f.id&&r.captureId===x.id))box.append(el('p',r.date+' · '+r.temperatureDeciC/10+' °C · conformité non évaluée'));}
 }root.append(box);
}
