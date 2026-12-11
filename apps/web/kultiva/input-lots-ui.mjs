import {untrackedQuantity,lotLocations,warehouseCapacity} from './input-lots.mjs';
export function mountInputLots(root,s,commit,enabled){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t)n.textContent=t;return n};
 const box=el('section');box.className='panel';box.append(el('h2','Lots d’intrants et péremption'),el('p','Sortie par première péremption disponible (FEFO), à la date déclarée. Stock historique non tracé séparé. Les lots périmés ne sont pas utilisables.'));
 const field=(name,type='text')=>{const l=el('label',name),i=el('input');i.type=type;l.append(i);box.append(l);return i};
 const code=field('Numéro du lot'),date=field('Date du mouvement','date'),expiry=field('Péremption','date'),supplier=field('Fournisseur du lot'),ref=field('Référence du mouvement'),qty=field('Quantité','number');
 const destination=field('Nouvel emplacement physique (alias)'),confirmed=field('Confirmer le transfert déclaré','checkbox');
 const warehouseName=field('Nom du magasin à déclarer'),warehouseUnit=el('select'),capacity=field('Capacité déclarée','number');warehouseUnit.setAttribute('aria-label','Unité de capacité du magasin');for(const u of ['g','ml','piece']){const o=el('option',u);o.value=u;warehouseUnit.append(o)}box.append(warehouseUnit);
 const btn=(title,fn)=>{const b=el('button',title);b.type='button';b.disabled=!enabled;b.onclick=fn;box.append(b)};
 const send=(x,kind,entityId,p)=>commit({id:crypto.randomUUID(),entityId,farmId:x.farmId,kind,expectedVersion:x.version,payload:{inputId:x.id,date:date.value,reference:ref.value,quantity:Number(qty.value),...p}});
 for(const farm of s.farms){
 box.append(el('h3','Magasins déclarés · '+farm.name),el('p','Capacité des intrants tracés par unité ; stock non tracé et capacité physique non vérifiés.'));
 const warehouseCommand=(kind,entityId,expectedVersion,p)=>commit({id:crypto.randomUUID(),kind,entityId,farmId:farm.id,expectedVersion,payload:{date:date.value,reference:ref.value,capacity:Number(capacity.value),confirm:confirmed.checked,...p}});
 btn('Déclarer un magasin pour '+farm.name,()=>warehouseCommand('inputlot.warehouseCreate',crypto.randomUUID(),0,{name:warehouseName.value,unit:warehouseUnit.value}));
 for(const w of (s.inputWarehouses??[]).filter(x=>x.farmId===farm.id)){const v=warehouseCapacity(s,w);box.append(el('p',w.name+' · '+(v.used??'inconnu')+'/'+w.capacity+' '+w.unit+' · disponible '+(v.free??'inconnu')));btn('Modifier capacité '+w.name+' '+w.unit,()=>warehouseCommand('inputlot.warehouseResize',w.id,w.version,{}));}
 }
 for(const x of s.inputs??[]){box.append(el('h3',x.name+' · '+(s.farms.find(f=>f.id===x.farmId)?.name??'')),el('p',x.quantity+' '+x.unit+' · non tracé '+untrackedQuantity(s,x)));
 btn('Réceptionner un lot '+x.sku,()=>send(x,'inputlot.receive',crypto.randomUUID(),{code:code.value,expiry:expiry.value,supplier:supplier.value}));
 for(const l of (s.inputLots??[]).filter(l=>l.farmId===x.farmId&&l.inputId===x.id)){box.append(el('p',l.code+' · '+l.remaining+' '+x.unit+' · échéance '+l.expiry+''));for(const m of (s.inputLotMoves??[]).filter(m=>m.farmId===l.farmId&&m.lotId===l.id&&['relocation','transfer'].includes(m.type)))box.append(el('p',m.date+' · '+(m.origin??'non renseigné')+' → '+m.destination+' · '+m.reference));for(const loc of lotLocations(s,l).filter(z=>z.quantity>0)){const name=loc.location??'non renseigné';box.append(el('p',name+' · '+loc.quantity+' '+x.unit));btn('Transférer la quantité depuis '+name,()=>send(x,'inputlot.transfer',l.id,{origin:loc.location,destination:destination.value,confirm:confirmed.checked}));btn('Déclarer une perte depuis '+name,()=>send(x,'inputlot.loss',l.id,{origin:loc.location}));for(const cy of s.cycles.filter(y=>y.farmId===x.farmId&&y.status==='active'))btn('Utiliser '+l.code+' depuis '+name+' pour '+cy.crop,()=>send(x,'inputlot.issue',l.id,{cycleId:cy.id,origin:loc.location}))}}
 }root.append(box);
}
