import {sectors} from './sectors.mjs';
const el=(tag,value)=>{const x=document.createElement(tag);if(value!==undefined)x.textContent=value;return x};
const opened=new Set();
export function mountSectors(host,s,commit,enabled){
 if(!s.farms.length)return;
 const n=sectors(s),farms=s.farms.map(f=>[f.id,f.name]);
 const opts=(xs,name)=>xs.map(x=>[x.id,name(x)]);
 const section=(title)=>{const d=el('details');d.className='panel';d.append(el('summary',title));d.open=opened.has(title);d.addEventListener('toggle',()=>{if(!d.isConnected)return;if(d.open)opened.add(title);else opened.delete(title)});host.append(d);return d};
 const form=(host,title,fields,handler)=>{const f=el('form');f.className='panel';f.append(el('h2',title));const controls={};
 for(const [key,name,kind] of fields){const l=el('label',name),x=el(Array.isArray(kind)?'select':'input');x.setAttribute('aria-label',name);if(Array.isArray(kind)){for(const [v,n] of kind){const o=el('option',n);o.value=v;x.append(o)}}else{x.type=kind??'text';x.maxLength=120;if(kind==='number'){x.min='1';x.step='1'}if(kind==='date')x.value=new Date().toISOString().slice(0,10)}x.required=true;l.append(x);f.append(l);controls[key]=x}
 const b=el('button','Enregistrer');b.type='submit';b.disabled=!enabled;f.append(b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await handler(Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value])))}finally{b.disabled=!enabled}};host.append(f)};
 const send=(kind,farmId,entityId,payload,expectedVersion=0)=>commit({kind,id:crypto.randomUUID(),farmId,entityId,payload,expectedVersion});
 const create=(kind,v)=>send(kind,v.farmId,crypto.randomUUID(),v);
 const f=['farmId','Exploitation',farms],num=(k,n)=>[k,n,'number'],day=(k,n)=>[k,n,'date'];
 const card=(host,title,body)=>{const x=el('section');x.className='panel';x.append(el('h2',title),el('p',body));host.append(x)};
 let d=section('Élevage et santé animale');
 d.append(el('p','Registre déclaratif local. Aucun diagnostic ni prescription vétérinaire.'));
 form(d,'Créer un cheptel',[f,['name','Nom du cheptel'],['species','Espèce'],num('count','Effectif initial'),day('date','Date de début')],v=>create('herd.create',{...v,count:Number(v.count)}));
 for(const h of n.herds)card(d,h.name,h.species+' · '+h.count+' animaux');
 if(n.herds.length)form(d,'Journal du cheptel',[['target','Cheptel',opts(n.herds,x=>x.name)],['type','Événement',[['birth','Naissance'],['arrival','Entrée'],['death','Mortalité'],['departure','Sortie'],['feed','Alimentation (g)'],['weight','Pesée (g)'],['vaccination','Vaccination déclarée (effectif)'],['health_observation','Observation (quantité 1)']]],num('quantity','Quantité'),day('date','Date'),['note','Observation ou référence']],v=>{const x=n.herds.find(x=>x.id===v.target);return send('herd.event',x.farmId,x.id,{...v,quantity:Number(v.quantity)},x.version)});
 d=section('Pisciculture et bassins');
 form(d,'Créer un bassin',[f,['name','Nom du bassin'],num('areaM2','Surface (m²)')],v=>create('pond.create',{...v,areaM2:Number(v.areaM2)}));
 for(const x of n.ponds)card(d,x.name,x.areaM2+' m²');
 if(n.ponds.length)form(d,'Ouvrir un cycle piscicole',[['pondId','Bassin',opts(n.ponds,x=>x.name)],['species','Espèce de poisson'],num('count','Nombre d’alevins'),day('date','Date de début')],v=>{const x=n.ponds.find(x=>x.id===v.pondId);return create('fish.create',{...v,farmId:x.farmId,count:Number(v.count)})});
 const active=n.fishCycles.filter(x=>x.status==='active');
 for(const x of n.fishCycles)card(d,x.species,x.count+' poissons · '+x.status);
 if(active.length)form(d,'Journal piscicole',[['target','Cycle',opts(active,x=>x.species)],['type','Événement',[['mortality','Mortalité'],['harvest','Récolte (nombre)'],['feed','Alimentation (g)'],['weight','Pesée (g)'],['water_observation','Observation eau (quantité 1)']]],num('quantity','Quantité'),day('date','Date'),['note','Observation']],v=>{const x=active.find(x=>x.id===v.target);return send('fish.event',x.farmId,x.id,{...v,quantity:Number(v.quantity)},x.version)});
 const empty=active.filter(x=>x.count===0);if(empty.length)form(d,'Clôturer un cycle piscicole',[['target','Cycle',opts(empty,x=>x.species)],day('date','Date')],v=>{const x=empty.find(x=>x.id===v.target);return send('fish.close',x.farmId,x.id,v,x.version)});
 d=section('Coopératives et engagements');
 d.append(el('p','Engagements fictifs, aucun encaissement ni détention de fonds.'));
 form(d,'Créer une coopérative locale',[f,['name','Nom du groupe'],num('capacity','Capacité maximale')],v=>create('group.create',{...v,capacity:Number(v.capacity)}));
 for(const g of n.groups)card(d,g.name,n.members.filter(m=>m.groupId===g.id).length+' / '+g.capacity+' membres');
 if(n.groups.length)form(d,'Ajouter un membre fictif',[['groupId','Groupe',opts(n.groups,x=>x.name)],['alias','Alias du membre'],['reference','Référence d’adhésion']],v=>{const x=n.groups.find(x=>x.id===v.groupId);return create('member.add',{...v,farmId:x.farmId})});
 if(n.members.some(x=>x.status==='active'))form(d,'Prévoir une cotisation',[['memberId','Membre',opts(n.members.filter(x=>x.status==='active'),x=>x.alias)],num('amountXaf','Montant FCFA'),['purpose','Objet'],day('due','Échéance')],v=>{const x=n.members.find(x=>x.id===v.memberId);return create('pledge.create',{...v,farmId:x.farmId,amountXaf:Number(v.amountXaf)})});
 for(const x of n.pledges)card(d,x.purpose,x.amountXaf+' FCFA · '+x.status+' · paiement non vérifié');
 for(const [kind,title,status] of [['member.suspend','Suspendre une adhésion','active'],['member.restore','Réactiver une adhésion','suspended']]){const rows=n.members.filter(x=>x.status===status);if(rows.length)form(d,title,[['target','Membre',opts(rows,x=>x.alias)],day('date','Date'),['reference','Motif']],v=>{const x=rows.find(x=>x.id===v.target);return send(kind,x.farmId,x.id,v,x.version)})}
 const pledges=n.pledges.filter(x=>x.status==='pledged');if(pledges.length)form(d,'Annuler un engagement',[['target','Engagement',opts(pledges,x=>x.purpose)],day('date','Date'),['reference','Motif']],v=>{const x=pledges.find(x=>x.id===v.target);return send('pledge.cancel',x.farmId,x.id,v,x.version)});
 d=section('Emploi agricole et formation');
 d.append(el('p','Brouillons locaux, aucune publication JOBLY, aucune certification.'));
 form(d,'Préparer une offre d’emploi',[f,['title','Intitulé'],['location','Lieu'],num('slots','Nombre de places'),day('start','Début'),day('end','Fin')],v=>create('job.create',{...v,slots:Number(v.slots)}));
 for(const j of n.jobs)card(d,j.title,j.slots+' places · brouillon local');
 if(n.jobs.length)form(d,'Préparer une candidature fictive',[['jobId','Offre',opts(n.jobs,x=>x.title)],['alias','Alias du candidat'],['consent','Consentement déclaré',[['yes','Oui'],['no','Non']]]],v=>{const x=n.jobs.find(x=>x.id===v.jobId);return create('application.create',{...v,farmId:x.farmId,consent:v.consent==='yes'})});
 const drafts=n.applications.filter(x=>x.status==='draft_local');
 if(drafts.length)form(d,'Examiner une candidature',[['target','Candidature',opts(drafts,x=>x.alias)],['decision','Décision',[['shortlisted','Présélectionner'],['declined','Refuser']]],['reference','Motif ou référence']],v=>{const x=drafts.find(x=>x.id===v.target);return send('application.review',x.farmId,x.id,v,x.version)});
 for(const x of n.applications)card(d,x.alias,x.status+' · non transmise');
 form(d,'Planifier une formation',[f,['title','Intitulé'],['source','Source ou formateur'],['learnerAlias','Alias apprenant'],day('due','Échéance')],v=>create('learning.create',v));
 const pending=n.learning.filter(x=>x.status==='planned');if(pending.length)form(d,'Déclarer une formation suivie',[['target','Formation',opts(pending,x=>x.title)],day('date','Date'),['reference','Référence déclarative']],v=>{const x=pending.find(x=>x.id===v.target);return send('learning.complete',x.farmId,x.id,v,x.version)});
 for(const x of n.learning)card(d,x.title,x.status+' · aucun diplôme délivré');
}
