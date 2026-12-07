// Reference UI, consumes approved form and unlocked session supplied by a trusted caller.
const strings={queued:'En attente',sending:'Transmission',acknowledged:'Synchronisé',conflict:'Conflit à examiner',rejected:'Refusé'};
export function mountCollectPanel(root,{queue,send,form,scope,allocateSequence,clock=()=>new Date(),newId=()=>crypto.randomUUID()}){
 const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 const heading=make('h1','Collecte terrain'),sub=make('p','Enregistrez une activité, même hors connexion. Une déclaration ne confirme pas un paiement.');
 const title=make('h2',form.label),editor=make('form'),controls=new Map(),notice=make('p');notice.setAttribute('role','status');notice.id='collect-status';
 const save=make('button','Enregistrer localement');save.type='submit';
 const sync=make('button','Synchroniser');sync.type='button';
 const list=make('ul');list.setAttribute('aria-label','Activités enregistrées');
 const group=make('section'),history=make('section');group.append(title,editor);history.append(make('h2','Suivi de la synchronisation'),sync,list);
 root.replaceChildren(heading,sub,group,history,notice);
 for(const field of form.fields){
  const label=make('label',field.label??field.id),control=make(field.type==='choice'?'select':'input');control.id='field-'+field.id;label.htmlFor=control.id;
  if(field.type==='choice'){const placeholder=make('option','Sélectionner');placeholder.value='';control.append(placeholder);for(const c of field.choices){const o=make('option',c);o.value=c;control.append(o);}}
  else if(field.type==='integer'){control.type='number';control.step='1';control.min=field.min;control.max=field.max;}
  else if(field.type==='boolean'){control.type='checkbox';}
  else{control.type='text';control.maxLength=field.maxLength;}
  control.required=field.required&&field.type!=='boolean';controls.set(field.id,control);editor.append(label,control);
 }
 editor.append(save);
 let busy=false;
 async function refresh(){const rows=await queue.list();list.replaceChildren(...rows.map(row=>{const el=make('li');el.append(make('strong',strings[row.state]),make('span',' — '+row.event.eventId));return el;}));}
 async function run(fn){if(busy)return;busy=true;save.disabled=sync.disabled=true;try{await fn();await refresh();}catch{notice.textContent='Opération indisponible. Vérifiez votre session et réessayez.';}finally{busy=false;save.disabled=sync.disabled=false;}}
 let draft=null;
 editor.addEventListener('input',()=>{draft=null;});
 editor.addEventListener('submit',e=>{e.preventDefault();void run(async()=>{
  if(!draft){const payload={};for(const field of form.fields){const c=controls.get(field.id);if(field.type==='boolean')payload[field.id]=c.checked;else if(c.value!=='')payload[field.id]=field.type==='integer'?Number(c.value):c.value;}
   draft={appId:'naxa360',schemaVersion:1,tenantId:scope.tenantId,actorId:scope.actorId,deviceId:scope.deviceId,eventId:newId(),deviceSequence:await allocateSequence(),formId:form.formId,formVersion:form.version,productId:form.productId,occurredAt:clock().toISOString(),payload};
  }
  const result=await queue.enqueue(draft);if(!['QUEUED','EXISTS'].includes(result.status)){notice.textContent='Conflit local : vérifiez la saisie.';return;}
  editor.reset();draft=null;notice.textContent='Activité enregistrée sur cet appareil.';
 });});
 sync.addEventListener('click',()=>void run(async()=>{const r=await queue.syncOne(send);notice.textContent=r.status==='IDLE'?'Aucune activité à transmettre.':r.status==='acknowledged'?'Activité synchronisée.':r.status==='queued'?'Connexion indisponible ou réponse non confirmée.':r.status==='conflict'?'Conflit : formulaire à vérifier.':r.status==='rejected'?'Transmission refusée.':'Transmission à vérifier.';}));
 return {refresh,lock(){queue.lock();root.replaceChildren(make('p','Session verrouillée.'));}};
}
