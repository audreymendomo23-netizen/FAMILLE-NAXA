// Visual schema editor; only the existing runtime contract is published. No executable expressions.
import {validateFormSchema,importXlsFormRows} from './form-schema.mjs';
import {importXlsx} from './xlsx-import.mjs';
export function createFormStudioTransport({tenantId,getToken,fetcher=globalThis.fetch}){
 const path='/v1/tenants/'+encodeURIComponent(tenantId)+'/form-studio';
 return async command=>{const token=await getToken();if(typeof token!=='string'||!token||/[\s,]/.test(token))throw Error('SESSION_REQUIRED');const r=await fetcher(path,{method:command?'POST':'GET',headers:{authorization:'Bearer '+token,...(command?{'content-type':'application/json'}:{})},...(command?{body:JSON.stringify(command)}:{}),cache:'no-store',credentials:'same-origin',redirect:'error'});return {code:r.status,...await r.json()}};
}
export function mountFormStudio(root,{request}){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n};
 const status=el('p'),content=el('section'),refresh=el('button','Actualiser'),retry=el('button','Réessayer la même demande');status.setAttribute('role','status');retry.hidden=true;root.replaceChildren(el('h1','Form Studio'),refresh,retry,status,content);
 let locked=false,busy=false,pending=null,state=null;
 const input=(parent,label,type='text',value='')=>{const l=el('label',label),n=el('input');n.type=type;n.value=value;l.append(n);parent.append(l);return n};
 const select=(parent,label,options)=>{const l=el('label',label),n=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;n.append(o)}l.append(n);parent.append(l);return n};
 const button=(parent,t,fn)=>{const b=el('button',t);b.type='button';b.onclick=fn;parent.append(b);return b};
 const caps=()=>state?.capabilities??[];
 function render(){
  if(!state||locked)return;content.replaceChildren(el('h2','Versions enregistrées'));
  for(const f of state.forms){const row=el('section');row.append(el('h3',f.form_id+' · v'+f.version),el('p',f.published?'Publié':'Brouillon'));for(const field of f.fields)row.append(el('p',(f.labels[field.id]??field.id)+' · '+field.type));
   const sample=el('textarea');sample.placeholder='{"champ":"valeur"}';sample.setAttribute('aria-label','Réponses de simulation '+f.form_id);row.append(sample);
   button(row,'Simuler',()=>{try{void send({action:'simulate',data:{formId:f.form_id,version:f.version,payload:JSON.parse(sample.value)}})}catch{status.textContent='Réponses de simulation invalides.'}});
   if(caps().includes('approve')&&!f.published)button(row,'Publier',()=>void send({action:'publish',data:{formId:f.form_id,version:f.version}}));content.append(row);
  }
  if(!caps().includes('author'))return;
  const editor=el('form');editor.append(el('h2','Nouveau brouillon'));
  const formId=input(editor,'Identifiant du formulaire'),version=input(editor,'Version','number','1'),productId=input(editor,'Produit'),from=input(editor,'Début de validité UTC','datetime-local'),to=input(editor,'Fin de validité UTC','datetime-local'),offline=input(editor,'Jours hors connexion','number','7');
  const rows=el('section'),fields=[];editor.append(rows);
  function add(initial={},fieldLabel=''){
   const box=el('fieldset');box.append(el('legend','Champ'));const name=input(box,'Identifiant du champ','text',initial.id??''),label=input(box,'Libellé','text',fieldLabel),type=select(box,'Type',[['text','Texte'],['integer','Entier'],['choice','Choix unique'],['boolean','Booléen'],['date','Date'],['gps','Position GPS']]);type.value=initial.type??'text';
   const required=input(box,'Obligatoire','checkbox');required.checked=initial.required??false;
   const detail=el('section');box.append(detail);let readOptions;
   function options(f={}){detail.replaceChildren();if(type.value==='text'){const v=input(detail,'Longueur maximale','number',String(f.maxLength??100));readOptions=()=>({maxLength:Number(v.value)})}
    else if(type.value==='integer'){const min=input(detail,'Minimum','number',String(f.min??0)),max=input(detail,'Maximum','number',String(f.max??100));readOptions=()=>({min:Number(min.value),max:Number(max.value)})}
    else if(type.value==='choice'){const v=input(detail,'Choix séparés par virgules','text',(f.choices??[]).join(','));readOptions=()=>({choices:v.value.split(',').map(x=>x.trim()).filter(Boolean)})}
    else if(type.value==='gps'){const v=input(detail,'Précision maximale (m)','number',String(f.maxAccuracyMeters??100));readOptions=()=>({maxAccuracyMeters:Number(v.value)})}
    else readOptions=()=>({})}
   type.onchange=()=>options();options(initial);
   const condition=input(box,'Champ conditionnel précédent (facultatif)','text',initial.when?.fieldId??''),equals=input(box,'Valeur attendue (JSON)','text',initial.when?JSON.stringify(initial.when.equals):'');
   const row={read:()=>({field:{id:name.value,type:type.value,required:required.checked,...readOptions(),...(condition.value?{when:{fieldId:condition.value,equals:JSON.parse(equals.value)}}:{})},label:label.value})};
   button(box,'Retirer le champ',()=>{fields.splice(fields.indexOf(row),1);box.remove()});fields.push(row);rows.append(box);
  }
  add();button(editor,'Ajouter un champ',()=>add());
  const fileLabel=el('label','Classeur XLSX (survey et choices)');const file=el('input');file.type='file';file.accept='.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';fileLabel.append(file);editor.append(fileLabel);
  button(editor,'Importer le classeur XLSX',async()=>{if(locked||busy||pending)return;const f=file.files?.[0];if(!f||!f.name.toLowerCase().endsWith('.xlsx')||f.size>2*1024*1024){status.textContent='Choisissez un fichier XLSX de 2 Mio maximum.';return}busy=true;try{const imported=await importXlsx(new Uint8Array(await f.arrayBuffer()));if(locked)return;rows.replaceChildren();fields.length=0;for(const field of imported.fields)add(field,imported.labels[field.id]);status.textContent='Classeur importé. Vérifiez avant publication.'}catch{if(!locked)status.textContent='Classeur invalide ou fonctionnalité non prise en charge.'}finally{busy=false}});
  const importer=el('textarea');importer.setAttribute('aria-label','Lignes XLSForm JSON');importer.placeholder='{"survey":[...],"choices":[...]}';editor.append(importer);
  button(editor,'Importer les lignes XLSForm',()=>{if(locked||busy||pending)return;try{const imported=importXlsFormRows(JSON.parse(importer.value));rows.replaceChildren();fields.length=0;for(const f of imported.fields)add(f,imported.labels[f.id]);status.textContent='Champs importés. Vérifiez avant publication.'}catch{status.textContent='Format ou règle non pris en charge.'}});
  button(editor,'Enregistrer le brouillon',()=>{if(locked||busy||pending)return;try{const values=fields.map(x=>x.read()),schema=values.map(x=>x.field);validateFormSchema(schema);const labels=Object.fromEntries(values.map(x=>[x.field.id,x.label]));void send({action:'draft',data:{formId:formId.value,version:Number(version.value),productId:productId.value,validFrom:new Date(from.value+'Z').toISOString(),validTo:new Date(to.value+'Z').toISOString(),maxOfflineDays:Number(offline.value),fields:schema,labels}})}catch{status.textContent='Vérifiez les champs et la période.'}});
  editor.onsubmit=e=>e.preventDefault();content.append(editor);
 }
 async function reload(){if(locked||busy||pending)return;busy=true;try{const r=await request(null);if(locked)return;if(r.code!==200||r.status!=='OK'){state=null;content.replaceChildren();status.textContent='Accès indisponible.';return}state=r;render();status.textContent='Studio actualisé.'}catch{if(!locked){state=null;content.replaceChildren();status.textContent='Service indisponible.'}}finally{busy=false}}
 async function send(command){if(locked||busy||pending&&pending!==command)return;pending=command;busy=true;retry.hidden=true;try{const r=await request(command);if(locked)return;if(r.code>=500){retry.hidden=false;status.textContent='Réponse non confirmée.';return}pending=null;if(r.code!==200){if(r.code===401){state=null;content.replaceChildren()}status.textContent=r.status==='SELF_APPROVAL'?'Un autre approbateur est requis.':'Action refusée : '+r.status;return}if(command.action==='simulate'){status.textContent=r.status==='VALID'?'Réponses valides.':'Réponses invalides.';return}busy=false;await reload();if(!locked&&state)status.textContent=r.status==='PUBLISHED'?'Formulaire publié.':'Brouillon enregistré.'}catch{if(!locked){retry.hidden=false;status.textContent='Réponse non confirmée.'}}finally{busy=false}}
 refresh.onclick=()=>void reload();retry.onclick=()=>{if(pending)void send(pending)};
 return {reload,lock(){locked=true;state=null;pending=null;root.replaceChildren(el('p','Session verrouillée.'))}};
}
