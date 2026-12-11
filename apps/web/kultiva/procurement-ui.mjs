import {lotLocations} from './input-lots.mjs';
import {procurementSources,procurementProgress} from './procurement.mjs';
export function mountProcurement(root,s,commit,enabled){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t)n.textContent=t;return n};
 const box=el('section');box.className='panel';box.append(el('h2','Réception des achats coopératifs'),el('p','Après approbation locale du dossier : réceptions successives, stock et dette déclarée dans une seule opération par tranche. Aucun paiement confirmé.'));
 const field=(label,type='text')=>{const l=el('label',label),i=el('input');i.type=type;l.append(i);box.append(l);return i};
 const farm=el('select');farm.setAttribute('aria-label','Exploitation des achats');for(const f of s.farms){const o=el('option',f.name);o.value=f.id;farm.append(o)}box.append(farm);
 const purchase=el('select');purchase.setAttribute('aria-label','Achat approuvé');box.append(purchase);
 const item=el('select');item.setAttribute('aria-label','Intrant réceptionné');box.append(item);
 const date=field('Date de réception','date'),supplier=field('Fournisseur'),ref=field('Référence de réception'),amount=field('Montant réel FCFA','number'),debit=field('Compte de stock'),credit=field('Compte fournisseur');
 const lotCode=field('Numéro de lot fournisseur'),expiry=field('Péremption du lot','date');
 const receiptQty=field('Quantité reçue (g)','number');receiptQty.min='1';receiptQty.step='1';
 const b=el('button','Réceptionner et journaliser');b.type='button';box.append(b);
 const list=el('div');box.append(list);
 const quantity=field('Quantité à distribuer (g)','number');
 const renderAllocations=()=>{for(const r of (s.procurementReceipts??[]).filter(x=>x.farmId===farm.value)){
  const p=(s.launchDossiers??[]).find(x=>x.farmId===r.farmId&&x.id===r.purchaseId&&x.domain==='purchase'),x=(s.inputs??[]).find(x=>x.farmId===r.farmId&&x.id===r.inputId);
  if(!p||!x)continue;
  const rows=(s.procurementAllocations??[]).filter(y=>y.farmId===r.farmId&&y.receiptId===r.id),allocated=rows.reduce((n,y)=>n+y.quantityG,0);
  list.append(el('p','Réception '+r.reference+' · '+allocated+'/'+r.quantityG+' g distribués · stock actuel '+x.quantity+' g'+(r.lotId?' · lot tracé':' · stock non tracé')));
  for(const y of rows)list.append(el('p',y.date+' · '+y.quantityG+' g · '+y.reference));
  for(const m of (s.members??[]).filter(m=>m.farmId===r.farmId&&m.groupId===p.fields.f0&&m.status==='active')){
   const physical=(s.inputLots??[]).find(l=>l.id===r.lotId&&l.farmId===r.farmId);const locations=physical?lotLocations(s,physical).filter(z=>z.quantity>0):[{location:null,quantity:x.quantity}];for(const loc of locations){const action=el('button','Distribuer à '+m.alias+(physical?' depuis '+(loc.location??'non renseigné'):''));action.type='button';action.disabled=!enabled||allocated>=r.quantityG||x.quantity<=0;
   action.onclick=()=>commit({id:crypto.randomUUID(),entityId:crypto.randomUUID(),kind:'procurement.allocate',farmId:r.farmId,expectedVersion:0,payload:{receiptId:r.id,memberId:m.id,inputVersion:x.version,quantityG:Number(quantity.value),date:date.value,reference:ref.value,...(physical?{origin:loc.location}:{})}});list.append(action);}
  }
 } };
 const render=()=>{purchase.replaceChildren();item.replaceChildren();list.replaceChildren();for(const p of procurementSources(s,farm.value)){const progress=procurementProgress(s,p);const o=el('option',p.fields.f1+' · restant '+progress.remainingG+' g · budget restant '+progress.remainingXaf+' FCFA');o.value=p.id;purchase.append(o)}for(const x of (s.inputs??[]).filter(x=>x.farmId===farm.value&&x.unit==='g')){const o=el('option',x.name+' · '+x.sku);o.value=x.id;item.append(o)}b.disabled=!enabled||!purchase.value||!item.value;for(const r of (s.procurementReceipts??[]).filter(x=>x.farmId===farm.value))list.append(el('p',r.date+' · '+r.reference+' · '+r.quantityG+' g · '+r.amountXaf+' FCFA · dette déclarée, paiement non vérifié'));renderAllocations();};
 farm.onchange=render;b.onclick=()=>{const x=(s.inputs??[]).find(x=>x.id===item.value&&x.farmId===farm.value);if(!x)return;commit({id:crypto.randomUUID(),entityId:crypto.randomUUID(),kind:'procurement.receive',farmId:farm.value,expectedVersion:0,payload:{purchaseId:purchase.value,inputId:x.id,inputVersion:x.version,date:date.value,supplier:supplier.value,reference:ref.value,quantityG:Number(receiptQty.value),lotCode:lotCode.value,expiry:expiry.value,amountXaf:Number(amount.value),debit:debit.value.trim().toUpperCase(),credit:credit.value.trim().toUpperCase()}})};render();root.append(box);
}
