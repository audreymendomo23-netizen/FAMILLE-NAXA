import {marketState,lotAvailability,offerAvailability,lotTrace,deliveredQuantity,substitutionOffers} from './market.mjs';
const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
export function mountMarket(host,state,commit,enabled){
 host.append(el('h1','Marché agricole'),el('p','Carnet commercial local — aucune publication, aucun acheteur connecté, aucun paiement confirmé.'));
 const form=(title,fields,handler)=>{
  const f=el('form');f.className='panel';f.append(el('h2',title));const controls={};
  for(const [key,label,options] of fields){const l=el('label',label),x=el(Array.isArray(options)?'select':'input');if(Array.isArray(options)){for(const [value,name] of options){const o=el('option',name);o.value=value;x.append(o)}}else{x.type=options??'text';x.maxLength=120;if(options==='number'){x.min='1';x.step='1'}}x.required=true;l.append(x);f.append(l);controls[key]=x;}
  const b=el('button','Enregistrer');b.type='submit';b.disabled=!enabled;f.append(b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await handler(Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value])))}finally{b.disabled=!enabled}};host.append(f);
 };
 const send=(kind,farmId,entityId,payload,expectedVersion=0)=>commit({kind,id:crypto.randomUUID(),farmId,entityId,payload,expectedVersion});
 const {offers,orders}=marketState(state);
 const lots=state.events.filter(x=>x.type==='harvest').map(x=>lotAvailability(state,x.farmId,x.id)).filter(x=>x&&x.availableG>0);
 if(lots.length)form('Préparer une offre',[['lotId','Lot de récolte',lots.map(x=>[x.lotId,(state.farms.find(f=>f.id===x.farmId)?.name??'')+' · '+x.availableG+' g disponibles'])],['title','Produit'],['quantityG','Quantité (g)','number'],['priceXafPerKg','Prix FCFA/kg','number']],v=>{const l=lots.find(x=>x.lotId===v.lotId);return send('offer.create',l.farmId,crypto.randomUUID(),{...v,quantityG:Number(v.quantityG),priceXafPerKg:Number(v.priceXafPerKg)})});
 else host.append(el('p','Enregistrez une récolte disponible dans Exploitation pour préparer une offre.'));
 for(const o of offers){const card=el('section');card.className='panel';card.append(el('h2',o.title),el('p',o.state+' · '+offerAvailability(state,o)+' g libres · '+o.priceXafPerKg+' FCFA/kg'));const trace=lotTrace(state,o.farmId,o.lotId);if(trace)card.append(el('p','Origine déclarée : '+(trace.crop??'Culture inconnue')+' · '+trace.harvestDate+(trace.held?' · LOT BLOQUÉ':'')));host.append(card);}
 const open=offers.filter(o=>o.state==='open'&&offerAvailability(state,o)>0);
 if(open.length)form('Réserver une commande locale',[['offerId','Offre',open.map(o=>[o.id,o.title+' · '+offerAvailability(state,o)+' g'])],['buyerAlias','Alias fictif de l’acheteur'],['quantityG','Quantité (g)','number']],v=>{const o=open.find(x=>x.id===v.offerId);return send('order.reserve',o.farmId,crypto.randomUUID(),{...v,quantityG:Number(v.quantityG)},o.version)});
 for(const o of orders){const card=el('section');card.className='panel';card.append(el('h2','Commande locale'),el('p',o.state+' · '+o.quantityG+' g · '+o.totalXaf+' FCFA'),el('p','Paiement non vérifié'));if(['partial','remainder_cancelled'].includes(o.state))card.append(el('p','Livré : '+deliveredQuantity(o)+' g / '+o.quantityG+' g'));if(o.deliveryReference)card.append(el('p','Référence déclarée : '+o.deliveryReference));for(const x of o.substitutions??[])card.append(el('p','Substitution consentie : '+x.fromLotId+' → '+x.toLotId+' · '+x.reference));host.append(card);}
 for(const o of orders){const candidates=substitutionOffers(state,o);if(candidates.length)form('Substituer le lot · '+o.buyerAlias,[['offerId','Offre de remplacement',candidates.map(x=>[x.id,x.title+' · lot '+x.lotId+' · '+x.priceXafPerKg+' FCFA/kg'])],['reference','Référence du consentement'],['confirm','Consentement déclaré',[['no','Non'],['yes','Oui']]]],v=>{const x=candidates.find(x=>x.id===v.offerId);return send('order.substitute',o.farmId,o.id,{offerId:x.id,offerVersion:x.version,reference:v.reference,confirm:v.confirm==='yes'},o.version)});}
 const reserved=orders.filter(o=>o.state==='reserved');
 if(reserved.length){
  const opts=reserved.map(o=>[o.id,o.buyerAlias+' · '+o.quantityG+' g']);
  form('Déclarer une livraison',[['orderId','Commande',opts],['reference','Référence fictive de livraison']],v=>{const o=reserved.find(x=>x.id===v.orderId);return send('order.deliver',o.farmId,o.id,{reference:v.reference},o.version)});
  form('Annuler une réservation',[['orderId','Commande',opts]],v=>{const o=reserved.find(x=>x.id===v.orderId);return send('order.cancel',o.farmId,o.id,{},o.version)});
 }
 const partial=orders.filter(o=>['reserved','partial'].includes(o.state));
 if(partial.length)form('Déclarer une livraison partielle',[['orderId','Commande',partial.map(o=>[o.id,o.buyerAlias+' · '+(o.quantityG-deliveredQuantity(o))+' g restants'])],['quantityG','Quantité livrée (g)','number'],['reference','Référence de livraison partielle']],v=>{const o=partial.find(x=>x.id===v.orderId);return send('order.partial',o.farmId,o.id,{quantityG:Number(v.quantityG),reference:v.reference},o.version)});
 const remainder=orders.filter(o=>o.state==='partial');if(remainder.length)form('Annuler le reliquat',[['orderId','Commande',remainder.map(o=>[o.id,o.buyerAlias+' · '+(o.quantityG-deliveredQuantity(o))+' g restants'])],['reference','Motif d’annulation du reliquat']],v=>{const o=remainder.find(x=>x.id===v.orderId);return send('order.cancelRemainder',o.farmId,o.id,{reference:v.reference},o.version)});
 const closable=offers.filter(o=>o.state==='open'&&!orders.some(x=>x.offerId===o.id&&['reserved','partial'].includes(x.state)));
 if(closable.length)form('Clôturer une offre',[['offerId','Offre',closable.map(o=>[o.id,o.title])],['reference','Référence de clôture']],v=>{const o=closable.find(x=>x.id===v.offerId);return send('offer.close',o.farmId,o.id,{reference:v.reference},o.version)});
 const cancellable=offers.filter(o=>o.state==='open'&&!orders.some(x=>x.offerId===o.id&&x.state!=='cancelled'));
 if(cancellable.length)form('Annuler une offre',[['offerId','Offre',cancellable.map(o=>[o.id,o.title])]],v=>{const o=cancellable.find(x=>x.id===v.offerId);return send('offer.cancel',o.farmId,o.id,{},o.version)});
}
