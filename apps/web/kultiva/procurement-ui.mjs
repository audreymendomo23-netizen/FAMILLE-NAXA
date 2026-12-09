import {procurementSources} from './procurement.mjs';
export function mountProcurement(root,s,commit,enabled){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t)n.textContent=t;return n};
 const box=el('section');box.className='panel';box.append(el('h2','Réception des achats coopératifs'),el('p','Après approbation locale du dossier : réception complète, stock et dette déclarée dans une seule opération. Aucun paiement confirmé.'));
 const field=(label,type='text')=>{const l=el('label',label),i=el('input');i.type=type;l.append(i);box.append(l);return i};
 const farm=el('select');farm.setAttribute('aria-label','Exploitation des achats');for(const f of s.farms){const o=el('option',f.name);o.value=f.id;farm.append(o)}box.append(farm);
 const purchase=el('select');purchase.setAttribute('aria-label','Achat approuvé');box.append(purchase);
 const item=el('select');item.setAttribute('aria-label','Intrant réceptionné');box.append(item);
 const date=field('Date de réception','date'),supplier=field('Fournisseur'),ref=field('Référence de réception'),amount=field('Montant réel FCFA','number'),debit=field('Compte de stock'),credit=field('Compte fournisseur');
 const b=el('button','Réceptionner et journaliser');b.type='button';box.append(b);
 const list=el('div');box.append(list);
 const render=()=>{purchase.replaceChildren();item.replaceChildren();list.replaceChildren();for(const p of procurementSources(s,farm.value)){const o=el('option',p.fields.f1+' · '+p.fields.f2+' g · plafond '+p.fields.f3+' FCFA');o.value=p.id;purchase.append(o)}for(const x of (s.inputs??[]).filter(x=>x.farmId===farm.value&&x.unit==='g')){const o=el('option',x.name+' · '+x.sku);o.value=x.id;item.append(o)}b.disabled=!enabled||!purchase.value||!item.value;for(const r of (s.procurementReceipts??[]).filter(x=>x.farmId===farm.value))list.append(el('p',r.date+' · '+r.reference+' · '+r.quantityG+' g · '+r.amountXaf+' FCFA · dette déclarée, paiement non vérifié'));};
 farm.onchange=render;b.onclick=()=>{const x=(s.inputs??[]).find(x=>x.id===item.value&&x.farmId===farm.value);if(!x)return;commit({id:crypto.randomUUID(),entityId:crypto.randomUUID(),kind:'procurement.receive',farmId:farm.value,expectedVersion:0,payload:{purchaseId:purchase.value,inputId:x.id,inputVersion:x.version,date:date.value,supplier:supplier.value,reference:ref.value,amountXaf:Number(amount.value),debit:debit.value.trim().toUpperCase(),credit:credit.value.trim().toUpperCase()}})};render();root.append(box);
}
