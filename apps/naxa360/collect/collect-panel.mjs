// Reference UI, consumes approved form and unlocked session supplied by a trusted caller.
import {validateFields} from './form-schema.mjs';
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
 const schema=form.fields.map(({label,...f})=>f);
 const wrappers=new Map();
 for(const field of form.fields){
  const wrap=make('div'),label=make('label',field.label??field.id);let control;
  if(field.type==='gps'){
   control=make('fieldset');control.append(make('legend',field.label??field.id));
   const inputs={};for(const [key,caption,min,max] of [['latitude','Latitude',-90,90],['longitude','Longitude',-180,180],['accuracyMeters','Précision (m)',0,field.maxAccuracyMeters]]){const l=make('label',caption),v=make('input');v.type='number';v.step='any';v.min=min;v.max=max;v.id='field-'+field.id+'-'+key;l.htmlFor=v.id;control.append(l,v);inputs[key]=v}
   const button=make('button','Relever la position');button.type='button';button.addEventListener('click',()=>{if(!navigator.geolocation){notice.textContent='Position indisponible.';return}navigator.geolocation.getCurrentPosition(p=>{if(locked||control.disabled)return;inputs.latitude.value=p.coords.latitude;inputs.longitude.value=p.coords.longitude;inputs.accuracyMeters.value=p.coords.accuracy;draft=null;updateVisibility()},()=>{if(!locked)notice.textContent='Position non disponible ou permission refusée.'},{enableHighAccuracy:true,timeout:10000})});control.append(button);control.gpsInputs=inputs;wrap.append(control);
  }else{
   control=make(field.type==='choice'?'select':'input');control.id='field-'+field.id;label.htmlFor=control.id;
   if(field.type==='choice'){const placeholder=make('option','Sélectionner');placeholder.value='';control.append(placeholder);for(const v of field.choices){const o=make('option',v);o.value=v;control.append(o)}}
   else if(field.type==='integer'){control.type='number';control.step='1';control.min=field.min;control.max=field.max}
   else if(field.type==='boolean')control.type='checkbox';
   else if(field.type==='date')control.type='date';
   else{control.type='text';control.maxLength=field.maxLength}
   wrap.append(label,control);
  }
  controls.set(field.id,control);wrappers.set(field.id,wrap);editor.append(wrap);
 }
 function value(field){
  const c=controls.get(field.id);
  if(field.type==='boolean')return c.checked;
  if(field.type==='gps'){const xs=Object.entries(c.gpsInputs);if(xs.every(([,v])=>v.value===''))return undefined;if(xs.some(([,v])=>v.value===''))return null;return Object.fromEntries(xs.map(([k,v])=>[k,Number(v.value)]))}
  if(c.value==='')return undefined;return field.type==='integer'?Number(c.value):c.value;
 }
 function updateVisibility(){
  const active=new Set(),payload={};
  for(const field of form.fields){
   const c=controls.get(field.id),visible=!field.when||active.has(field.when.fieldId)&&Object.hasOwn(payload,field.when.fieldId)&&payload[field.when.fieldId]===field.when.equals;
   wrappers.get(field.id).hidden=!visible;c.disabled=!visible;
   if(field.type==='gps'){for(const v of Object.values(c.gpsInputs))v.required=visible&&field.required}
   else c.required=visible&&field.required&&field.type!=='boolean';
   if(visible){active.add(field.id);const v=value(field);if(v!==undefined)payload[field.id]=v;}
   else if(field.type==='gps'){for(const v of Object.values(c.gpsInputs))v.value=''}
   else if(field.type==='boolean')c.checked=false;else c.value='';
  }
  return payload;
 }
 editor.append(save);
 let busy=false,locked=false;
 async function refresh(){const rows=await queue.list();list.replaceChildren(...rows.map(row=>{const el=make('li');el.append(make('strong',strings[row.state]),make('span',' — '+row.event.eventId));return el;}));}
 async function run(fn){if(busy)return;busy=true;save.disabled=sync.disabled=true;try{await fn();await refresh();}catch{notice.textContent='Opération indisponible. Vérifiez votre session et réessayez.';}finally{busy=false;save.disabled=sync.disabled=false;}}
 let draft=null;updateVisibility();
 editor.addEventListener('input',()=>{draft=null;updateVisibility();});
 editor.addEventListener('submit',e=>{e.preventDefault();void run(async()=>{
  if(!draft){const payload=updateVisibility();if(!validateFields(schema,payload)){notice.textContent='Vérifiez les champs du formulaire.';return}
   draft={appId:'naxa360',schemaVersion:1,tenantId:scope.tenantId,actorId:scope.actorId,deviceId:scope.deviceId,eventId:newId(),deviceSequence:await allocateSequence(),formId:form.formId,formVersion:form.version,productId:form.productId,occurredAt:clock().toISOString(),payload};
  }
  const result=await queue.enqueue(draft);if(!['QUEUED','EXISTS'].includes(result.status)){notice.textContent='Conflit local : vérifiez la saisie.';return;}
  editor.reset();draft=null;updateVisibility();notice.textContent='Activité enregistrée sur cet appareil.';
 });});
 sync.addEventListener('click',()=>void run(async()=>{const r=await queue.syncOne(send);notice.textContent=r.status==='IDLE'?'Aucune activité à transmettre.':r.status==='acknowledged'?'Activité synchronisée.':r.status==='queued'?'Connexion indisponible ou réponse non confirmée.':r.status==='conflict'?'Conflit : formulaire à vérifier.':r.status==='rejected'?'Transmission refusée.':'Transmission à vérifier.';}));
 return {refresh,lock(){locked=true;queue.lock();root.replaceChildren(make('p','Session verrouillée.'));}};
}
