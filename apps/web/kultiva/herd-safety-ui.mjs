import {herdBlocked} from './herd-safety.mjs';
export function mountHerdSafety(root,s,commit,enabled){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
 const box=el('section');box.className='panel';box.append(el('h2','Sécurité sanitaire des cheptels'),el('p','Délai et avis vétérinaire déclarés uniquement. Sorties bloquées jusqu’à levée explicite. Produits consignés sans autorisation de vente.'));
 const field=(label,type='text')=>{const l=el('label',label),i=el('input');i.type=type;l.append(i);box.append(l);return i};
 const herd=el('select');herd.setAttribute('aria-label','Cheptel sanitaire');for(const h of s.herds??[]){const o=el('option',h.name);o.value=h.id;herd.append(o)}box.append(herd);
 const date=field('Date sanitaire','date'),end=field('Fin minimale déclarée','date'),ref=field('Référence vétérinaire'),reason=field('Motif sanitaire'),qty=field('Quantité du produit','number');
 const send=(kind,p,target)=>{const h=(s.herds??[]).find(x=>x.id===herd.value);if(!h)return;commit({id:crypto.randomUUID(),entityId:target??crypto.randomUUID(),farmId:h.farmId,kind,expectedVersion:0,payload:{herdId:h.id,date:date.value,reference:ref.value,...p}})};
 const btn=(name,fn,host=box)=>{const b=el('button',name);b.type='button';b.disabled=!enabled||!herd.value;b.onclick=fn;host.append(b)};
 btn('Déclarer une quarantaine',()=>send('health.hold',{type:'quarantine',notBefore:end.value,reason:reason.value}));
 btn('Déclarer un délai d’attente',()=>send('health.hold',{type:'withdrawal',notBefore:end.value,reason:reason.value}));
 btn('Consigner la ponte (pièces)',()=>send('health.product',{type:'eggs',quantity:Number(qty.value)}));
 btn('Consigner le lait (ml)',()=>send('health.product',{type:'milk',quantity:Number(qty.value)}));
 const list=el('div');function render(){list.replaceChildren();for(const h of (s.healthHolds??[]).filter(x=>x.herdId===herd.value)){list.append(el('p',h.type+' · '+h.reason+' · '+(h.releaseDate?'levée déclarée '+h.releaseDate:'blocage actif, fin minimale '+h.notBefore)));if(!h.releaseDate)btn('Déclarer la levée vétérinaire',()=>{if(window.confirm('Confirmer la référence et l’autorisation vétérinaire déclarées ?'))send('health.release',{confirm:true},h.id)},list)}for(const p of (s.animalProducts??[]).filter(x=>x.herdId===herd.value))list.append(el('p',p.date+' · '+p.quantity+' '+p.unit+' · '+(p.heldAtRecord||herdBlocked(s,p.farmId,p.herdId,p.date)?'sous blocage':'non certifié')));}
 herd.onchange=render;box.append(list);render();root.append(box);
}
