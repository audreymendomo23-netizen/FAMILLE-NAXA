import {ledgerBalances} from './ledger.mjs';
export function mountLedger(root,s,commit,enabled){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t)n.textContent=t;return n};
 const box=el('section');box.className='panel';box.append(el('h2','Journal local en partie double'),el('p','Écritures opérationnelles déclarées, non certifiées, sans confirmation de paiement. Aucun transfert automatique des anciens brouillons.'));
 const field=(name,type='text')=>{const l=el('label',name),i=el('input');i.type=type;i.required=true;l.append(i);box.append(l);return i};
 const farm=el('select');farm.setAttribute('aria-label','Exploitation du journal');for(const f of s.farms){const o=el('option',f.name);o.value=f.id;farm.append(o)}box.append(farm);
 const date=field('Date','date'),ref=field('Référence comptable'),debit=field('Compte débit'),credit=field('Compte crédit'),amount=field('Montant entier FCFA','number');amount.min='1';amount.step='1';
 const list=el('div');const button=(name,fn,parent=box)=>{const b=el('button',name);b.type='button';b.disabled=!enabled||!s.farms.length;b.onclick=fn;parent.append(b)};
 const send=(kind,p)=>{if(!farm.value)return;commit({id:crypto.randomUUID(),kind,farmId:farm.value,entityId:crypto.randomUUID(),expectedVersion:0,payload:{date:date.value,reference:ref.value,...p}})};
 button('Enregistrer une écriture équilibrée',()=>send('ledger.post',{debit:debit.value.trim().toUpperCase(),credit:credit.value.trim().toUpperCase(),amountXaf:Number(amount.value)}));
 button('Clôturer jusqu’à cette date',()=>{if(window.confirm('La clôture empêche définitivement les nouvelles écritures jusqu’à cette date. Confirmer ?'))send('ledger.close',{})});
 function render(){list.replaceChildren();for(const x of ledgerBalances(s,farm.value))list.append(el('p',x.account+' : '+x.netDebitXaf+' FCFA (solde débiteur net)'));for(const e of (s.ledgerEntries??[]).filter(e=>e.farmId===farm.value)){const line=el('div');line.append(el('p',e.date+' · '+e.reference+' · '+e.debit+' / '+e.credit+' · '+e.amountXaf+' FCFA'));if(!e.reversalOf&&!(s.ledgerEntries??[]).some(x=>x.farmId===e.farmId&&x.reversalOf===e.id))button('Contrepasser '+e.reference,()=>send('ledger.reverse',{originalId:e.id}),line);list.append(line)}for(const x of (s.ledgerClosures??[]).filter(x=>x.farmId===farm.value))list.append(el('p','Période clôturée au '+x.date+' · '+x.reference));}
 farm.onchange=render;box.append(list);render();root.append(box);
}
