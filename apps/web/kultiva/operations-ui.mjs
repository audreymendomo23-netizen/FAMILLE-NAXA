import {operationState,cycleEconomics} from './operations.mjs';
import {scenario} from './lab.mjs';
const el=(tag,value)=>{const x=document.createElement(tag);if(value!==undefined)x.textContent=value;return x};
export function mountOperations(host,s,commit,enabled){
 if(!s.farms.length)return;
 const {inputs,plans}=operationState(s),farms=s.farms.map(f=>[f.id,f.name]),cycles=s.cycles.filter(c=>c.status==='active');
 const send=(kind,farmId,entityId,payload,expectedVersion=0)=>commit({kind,id:crypto.randomUUID(),farmId,entityId,payload,expectedVersion});
 const form=(title,fields,handler)=>{
 const f=el('form');f.className='panel';f.append(el('h2',title));const controls={};
 for(const [key,name,kind] of fields){const l=el('label',name),x=el(Array.isArray(kind)?'select':'input');if(Array.isArray(kind)){for(const [v,n] of kind){const o=el('option',n);o.value=v;x.append(o)}}else{x.type=kind??'text';x.maxLength=120;if(kind==='number'){x.min='1';x.step='1'}if(kind==='date')x.value=new Date().toISOString().slice(0,10)}x.required=true;l.append(x);f.append(l);controls[key]=x;}
 const b=el('button','Enregistrer');b.type='submit';b.disabled=!enabled;f.append(b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await handler(Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value])))}finally{b.disabled=!enabled}};host.append(f);
 };
 host.append(el('h2','Stocks et planification'));
 form('Créer un intrant',[['farmId','Exploitation',farms],['name','Nom de l’intrant'],['sku','Référence SKU'],['category','Catégorie',[['seed','Semences'],['fertilizer','Fertilisants'],['feed','Aliments'],['other','Autre']]],['unit','Unité',[['g','Grammes'],['ml','Millilitres'],['piece','Pièces']]]],v=>send('input.create',v.farmId,crypto.randomUUID(),v));
 const items=inputs.map(i=>[i.id,i.name+' · '+i.quantity+' '+i.unit]);
 for(const i of inputs){const x=el('section');x.className='panel';x.append(el('h2',i.name),el('p','Stock : '+i.quantity+' '+i.unit));host.append(x)}
 if(items.length){
 const move=(type,v)=>{const i=inputs.find(x=>x.id===v.inputId);return send('input.move',i.farmId,i.id,{...v,type,quantity:Number(v.quantity)},i.version)};
 const common=[['inputId','Intrant',items],['quantity','Quantité','number'],['date','Date','date'],['reference','Référence du mouvement']];
 form('Réception d’intrant',[...common,['supplier','Fournisseur fictif']],v=>move('receipt',v));
 form('Déclarer une perte d’intrant',common,v=>move('loss',v));
 if(cycles.length)form('Consommer un intrant',[...common,['cycleId','Cycle',cycles.map(c=>[c.id,c.crop])]],v=>move('issue',v));
 }
 if(cycles.length)form('Planifier une activité',[['cycleId','Cycle',cycles.map(c=>[c.id,c.crop])],['title','Activité'],['due','Échéance','date'],['category','Type',[['soil','Préparation du sol'],['sowing','Semis'],['irrigation','Irrigation'],['inspection','Inspection'],['harvest','Récolte'],['other','Autre']]]],v=>{const c=cycles.find(x=>x.id===v.cycleId);return send('plan.create',c.farmId,crypto.randomUUID(),v)});
 for(const plan of plans){const x=el('section');x.className='panel';x.append(el('h2',plan.title),el('p',plan.due+' · '+plan.status));host.append(x)}
 const pending=plans.filter(x=>x.status==='planned');
 for(const [kind,title] of [['plan.complete','Terminer une activité'],['plan.cancel','Annuler une activité']])if(pending.length)form(title,[['planId','Activité',pending.map(x=>[x.id,x.title])],['date','Date','date'],['reference','Référence ou motif']],v=>{const x=pending.find(p=>p.id===v.planId);return send(kind,x.farmId,x.id,v,x.version)});
 for(const c of s.cycles){const e=cycleEconomics(s,c.farmId,c.id),x=el('section');x.className='panel';x.append(el('h2','Économie du cycle · '+c.crop),el('p','Dépenses déclarées : '+e.declaredExpensesXaf+' FCFA'),el('p','Valeur livrée déclarée : '+e.declaredDeliveredXaf+' FCFA'),el('p','Différence indicative : '+e.indicativeDifferenceXaf+' FCFA — pas un bénéfice vérifié'),el('p','Seuil indicatif : '+(e.breakEvenXafPerKg===null?'indisponible':e.breakEvenXafPerKg+' FCFA/kg')));host.append(x)}
}
export function mountLab(host){
 const f=el('form');f.className='panel';f.append(el('h2','Laboratoire virtuel'),el('p','Simulation hypothétique, ni prévision ni recommandation agronomique.'));const inputs={};
 for(const [k,n,def] of [['baselineHarvestG','Récolte hypothétique (g)',100000],['lossBasisPoints','Perte simulée (points de base : 100 = 1 %)',2000],['priceXafPerKg','Prix supposé FCFA/kg',500],['declaredCostXaf','Coût supposé FCFA',20000]]){const l=el('label',n),x=el('input');x.type='number';x.min='0';x.step='1';x.value=String(def);x.required=true;l.append(x);f.append(l);inputs[k]=x}
 inputs.lossBasisPoints.max='10000';const b=el('button','Simuler');b.type='submit';const result=el('p');result.setAttribute('role','status');f.append(b,result);f.onsubmit=e=>{e.preventDefault();try{const s=scenario(Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,Number(v.value)])));result.textContent='Simulation : '+s.harvestG+' g · valeur brute '+s.grossXaf+' FCFA · différence '+s.differenceXaf+' FCFA.'}catch{result.textContent='Hypothèses invalides.'}};host.append(f);
}
