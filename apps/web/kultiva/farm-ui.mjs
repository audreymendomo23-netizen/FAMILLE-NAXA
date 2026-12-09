import {initial,applyFarm,farmSummary} from './farm.mjs';
const el=(tag,value)=>{const x=document.createElement(tag);if(value!==undefined)x.textContent=value;return x};
export function mountFarm(host,state,commit,enabled){
 const title=el('h1','Mon exploitation');host.append(title,el('p','Carnet local de démonstration. Aucun partage ni synchronisation serveur.'));
 const farms=state.farms;
 const create=(legend,fields,handler)=>{
 const form=el('form');form.className='panel';form.append(el('h2',legend));const controls={};
 for(const field of fields){const label=el('label',field.label);let input;if(field.options){input=el('select');for(const [v,n] of field.options){const opt=el('option',n);opt.value=v;input.append(opt)}}else{input=el('input');input.type=field.type||'text';input.maxLength=120;if(field.type==='number'){input.min='1';input.step='1'}if(field.type==='date')input.value=new Date().toISOString().slice(0,10)}input.required=true;label.append(input);form.append(label);controls[field.name]=input}
 const button=el('button','Enregistrer');button.type='submit';button.disabled=!enabled;form.append(button);form.onsubmit=async e=>{e.preventDefault();button.disabled=true;try{await handler(Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value])))}finally{button.disabled=!enabled}};host.append(form);
 };
 const submit=(kind,farmId,entityId,payload,expectedVersion=0)=>commit({kind,id:crypto.randomUUID(),farmId,entityId,payload,expectedVersion});
 create('Créer une exploitation fictive',[{name:'name',label:'Nom'},{name:'structure',label:'Organisation',options:[['individual','Individuelle'],['family','Familiale'],['employer','Employeur'],['multisite','Multisite'],['cooperative','Coopérative'],['industry','Agro-industrie'],['institution','Institution']]}],p=>{const f=crypto.randomUUID();return submit('farm.create',f,f,p)});
 if(!farms.length)return;
 const farmOptions=farms.map(f=>[f.id,f.name]);
 for(const farm of farms){const s=farmSummary(state,farm.id),card=el('section');card.className='panel';card.append(el('h2',farm.name),el('p',s.plots+' parcelle(s) · '+s.activeCycles+' cycle(s) actif(s)'),el('p','Récolte enregistrée : '+s.harvestG/1000+' kg · Dépenses : '+s.expensesXaf+' FCFA'));for(const plot of state.plots.filter(p=>p.farmId===farm.id))card.append(el('p',plot.name+' · '+plot.areaM2+' m²'));host.append(card)}
 create('Créer une parcelle',[{name:'farmId',label:'Exploitation',options:farmOptions},{name:'name',label:'Nom'},{name:'areaM2',label:'Surface en m²',type:'number'}],p=>submit('plot.create',p.farmId,crypto.randomUUID(),{name:p.name,areaM2:Number(p.areaM2)}));
 if(state.plots.length)create('Ouvrir un cycle',[{name:'plotId',label:'Parcelle',options:state.plots.map(p=>[p.id,p.name])},{name:'crop',label:'Culture'},{name:'start',label:'Date de début',type:'date'}],p=>submit('cycle.create',state.plots.find(x=>x.id===p.plotId).farmId,crypto.randomUUID(),p));
 const active=state.cycles.filter(c=>c.status==='active');if(!active.length)return;
 const cycles=active.map(c=>[c.id,c.crop]);
 for(const [type,legend,unit] of [['observation','Noter une observation',null],['harvest','Enregistrer une récolte','g'],['expense','Enregistrer une dépense','XAF'],['input','Enregistrer un intrant','g']]){
 const fields=[{name:'cycleId',label:'Cycle',options:cycles},{name:'date',label:'Date',type:'date'},{name:'note',label:'Note'}];if(unit)fields.push({name:'quantity',label:'Quantité ('+unit+')',type:'number'});
 create(legend,fields,p=>submit('event.record',active.find(c=>c.id===p.cycleId).farmId,crypto.randomUUID(),{...p,type,quantity:unit?Number(p.quantity):null,unit}));
 }
 create('Clôturer un cycle',[{name:'cycleId',label:'Cycle',options:cycles},{name:'end',label:'Date de fin',type:'date'}],p=>{const c=active.find(x=>x.id===p.cycleId);return submit('cycle.close',c.farmId,c.id,{end:p.end},c.version)});
}
