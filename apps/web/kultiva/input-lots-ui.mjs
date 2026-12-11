import {untrackedQuantity,lotLocation} from './input-lots.mjs';
export function mountInputLots(root,s,commit,enabled){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t)n.textContent=t;return n};
 const box=el('section');box.className='panel';box.append(el('h2','Lots d’intrants et péremption'),el('p','Sortie par première péremption disponible (FEFO), à la date déclarée. Stock historique non tracé séparé. Les lots périmés ne sont pas utilisables.'));
 const field=(name,type='text')=>{const l=el('label',name),i=el('input');i.type=type;l.append(i);box.append(l);return i};
 const code=field('Numéro du lot'),date=field('Date du mouvement','date'),expiry=field('Péremption','date'),supplier=field('Fournisseur du lot'),ref=field('Référence du mouvement'),qty=field('Quantité','number');
 const destination=field('Nouvel emplacement physique (alias)'),confirmed=field('Confirmer le transfert du reliquat entier','checkbox');
 const btn=(title,fn)=>{const b=el('button',title);b.type='button';b.disabled=!enabled;b.onclick=fn;box.append(b)};
 const send=(x,kind,entityId,p)=>commit({id:crypto.randomUUID(),entityId,farmId:x.farmId,kind,expectedVersion:x.version,payload:{inputId:x.id,date:date.value,reference:ref.value,quantity:Number(qty.value),...p}});
 for(const x of s.inputs??[]){box.append(el('h3',x.name+' · '+(s.farms.find(f=>f.id===x.farmId)?.name??'')),el('p',x.quantity+' '+x.unit+' · non tracé '+untrackedQuantity(s,x)));
 btn('Réceptionner un lot '+x.sku,()=>send(x,'inputlot.receive',crypto.randomUUID(),{code:code.value,expiry:expiry.value,supplier:supplier.value}));
 for(const l of (s.inputLots??[]).filter(l=>l.farmId===x.farmId&&l.inputId===x.id)){box.append(el('p',l.code+' · '+l.remaining+' '+x.unit+' · échéance '+l.expiry+' · emplacement '+(lotLocation(s,l)??'non renseigné')));for(const m of (s.inputLotMoves??[]).filter(m=>m.farmId===l.farmId&&m.lotId===l.id&&m.type==='relocation'))box.append(el('p',m.date+' · '+(m.origin??'non renseigné')+' → '+m.destination+' · '+m.reference));if(l.remaining>0){btn('Déplacer le reliquat entier '+l.code,()=>send(x,'inputlot.relocate',l.id,{quantity:l.remaining,origin:lotLocation(s,l),destination:destination.value,confirm:confirmed.checked}));btn('Déclarer une perte '+l.code,()=>send(x,'inputlot.loss',l.id,{}));for(const cy of s.cycles.filter(y=>y.farmId===x.farmId&&y.status==='active'))btn('Utiliser '+l.code+' pour '+cy.crop,()=>send(x,'inputlot.issue',l.id,{cycleId:cy.id}))}}
 }root.append(box);
}
