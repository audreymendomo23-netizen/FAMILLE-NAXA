// Reference UI: authorized server state, stable request on uncertain response, no local finance calculation.
import {describeMetric} from '../bi/cockpit-model.mjs';
export function createBusinessTransport({tenantId,workspaceId,getToken,fetcher=globalThis.fetch}){
 const path='/v1/tenants/'+encodeURIComponent(tenantId)+'/business/'+encodeURIComponent(workspaceId);
 return async command=>{const token=await getToken();if(typeof token!=='string'||!token||/[\s,]/.test(token))throw Error('SESSION_REQUIRED');
 const response=await fetcher(path,{method:command?'POST':'GET',headers:{authorization:'Bearer '+token,...(command?{'content-type':'application/json'}:{})},...(command?{body:JSON.stringify(command)}:{}),credentials:'same-origin',redirect:'error',cache:'no-store'});
 return {code:response.status,...await response.json()};};
}
const errors={FORBIDDEN:'Accès non autorisé.',SELF_APPROVAL:'Une autre personne habilitée doit approuver.',STALE_REVISION:'Version obsolète.',PERIOD_ALREADY_ESTIMATED:'Cette période a déjà été estimée.',CONFIGURATION_REQUIRED:'Configuration requise.',DATA_UNAVAILABLE:'Données indisponibles.',INVALID_INPUT:'Vérifiez les champs.',PUBLICATION_CONFLICT:'Une règle publiée couvre déjà cette période.'};
export function mountBusinessWorkspace(root,{request,newId=()=>crypto.randomUUID()}){
 const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
 const status=el('p'),nav=el('nav'),body=el('section'),refresh=el('button','Actualiser'),retry=el('button','Réessayer la demande');
 status.setAttribute('role','status');retry.hidden=true;nav.setAttribute('aria-label','Modules métier');root.replaceChildren(el('h1','Espace métier NAXA 360'),refresh,retry,status,nav,body);
 let state=null,locked=false,busy=false,active=null,pending=null;const reportUrls=new Set();const clearReports=()=>{for(const u of reportUrls)URL.revokeObjectURL(u);reportUrls.clear()};
 const has=(...caps)=>caps.some(c=>state?.capabilities.includes(c));
 const modules=()=>[
 ['customer','Customer 360',has('crm')],['support','Assistance et SLA',has('support')],['documents','Devis et contrats',has('documents')],
 ['config','Studios de configuration',has('config-author','config-approve')],['commission','Commissions',has('finance-estimate','finance-approve')],
 ['workflow','Relances et simulation',has('workflow')],['coaching','Formation et coaching',has('coaching-admin','commercial','supervisor','manager','director')],['cockpit','Cockpits commerciaux',has('commercial','supervisor','manager','director')]];
 function list(title,rows,format){body.append(el('h3',title));if(!rows.length)body.append(el('p','Aucun élément.'));for(const r of rows)body.append(el('p',format(r)))}
 function form(title,fields,action,build){const f=el('form');f.append(el('h3',title));const inputs={};
 for(const field of fields){const [key,label,type='text',options]=field;const wrap=el('label',label),n=el(type==='select'?'select':'input');if(type==='select'){for(const v of options){const opt=el('option',Array.isArray(v)?v[1]:v);opt.value=Array.isArray(v)?v[0]:v;n.append(opt)}}else n.type=type;n.required=!key.endsWith('Optional');wrap.append(n);f.append(wrap);inputs[key]=n}
 const b=el('button',title);b.type='submit';f.append(b);f.addEventListener('submit',e=>{e.preventDefault();if(busy||pending)return;try{const data=build(Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value])));void submit({requestId:newId(),action,data})}catch{status.textContent='Vérifiez les champs.'}});body.append(f)}
 const activeParties=()=>state.parties.filter(p=>!(state.partyLinks??[]).some(x=>x.sourceId===p.id&&x.status==='active'));
 const opt=(items,key='id',label='name')=>items.map(x=>[x[key],x[label]??x[key]]);
 const policies=kind=>state.availablePolicies.filter(x=>x.kind===kind).map(p=>[p.id+'|'+p.version,p.id+' v'+p.version]);
 const selectPolicy=s=>{const [policyId,version]=s.split('|');return {policyId,version:Number(version)}};
 const numeric=x=>{const n=Number(x);if(!Number.isSafeInteger(n)||n<0)throw Error('INVALID_NUMBER');return n};
 const at=x=>new Date(x+'Z').toISOString();
 function render(){if(!state||locked)return;clearReports();body.replaceChildren();nav.replaceChildren();const visible=modules().filter(x=>x[2]);if(!visible.some(x=>x[0]===active))active=visible[0]?.[0]??null;
 for(const [key,label] of visible){const b=el('button',label);b.type='button';b.setAttribute('aria-pressed',String(active===key));b.onclick=()=>{active=key;render()};nav.append(b)}
 if(active==='customer'){
  list('Clients et organisations',state.parties,p=>p.name+' · '+p.kind);
  if(state.accessMode==='scoped')list('Portefeuilles',state.portfolio,p=>p.partyId+' · '+(p.ownerId??'Sans propriétaire')+' · v'+p.revision);list('Contacts',state.contacts,p=>p.name+' · '+p.partyId);
  form('Ajouter un client',[['kind','Type','select',[['person','Personne'],['organization','Organisation']]],['name','Nom'],['sourceOptional','Référence source (facultatif)']],'party-create',v=>({id:newId(),kind:v.kind,name:v.name,sourceRef:v.sourceOptional||null}));
  form('Ajouter un contact',[['partyId','Client','select',opt(activeParties())],['name','Nom'],['emailOptional','Email (facultatif)','email'],['phoneOptional','Téléphone international (facultatif)']],'contact-create',v=>({id:newId(),partyId:v.partyId,name:v.name,email:v.emailOptional||null,phone:v.phoneOptional||null}));
  form('Ajouter une note',[['partyId','Client','select',opt(activeParties())],['note','Note']],'party-note',v=>v);
   form('Regrouper deux fiches',[['sourceId','Fiche doublon','select',opt(activeParties())],['targetId','Fiche principale','select',opt(activeParties())],['reason','Motif']],'party-merge',v=>({id:newId(),...v}));
  form('Rétablir une fiche',[['id','Regroupement','select',(state.partyLinks??[]).filter(x=>x.status==='active').map(x=>[x.id,x.sourceId+' → '+x.targetId])],['reason','Motif']],'party-restore',v=>v);
  if(state.accessMode==='scoped'&&has('portfolio-admin'))for(const [action,label] of [['portfolio-transfer','Transférer un portefeuille'],['portfolio-share','Partager une fiche'],['portfolio-revoke','Révoquer un partage']])form(label,[['partyId','Client','select',opt(activeParties())],['actorId','Commercial','select',state.eligibleOwners],['reason','Motif']],action,v=>({...v,expectedRevision:state.portfolio.find(p=>p.partyId===v.partyId)?.revision??0}));
  form('Consulter la fiche 360',[['partyId','Client','select',opt(activeParties())]],'party-timeline',v=>v);
 }else if(active==='support'){
  list('Tickets',state.tickets,t=>t.subject+' · '+t.status+' · échéance '+t.resolutionDueAt+' · SLA '+(t.sla?.resolution??'')+' · '+(t.assigneeId??'Non attribué'));
  form('Ouvrir un ticket',[['partyId','Client','select',opt(activeParties())],['subject','Objet'],['category','Catégorie'],['priority','Priorité'],['policy','SLA publié','select',policies('sla')]],'ticket-create',v=>({id:newId(),partyId:v.partyId,subject:v.subject,category:v.category,priority:v.priority,...selectPolicy(v.policy)}));
  const open=opt(state.tickets.filter(t=>t.status==='open'),'id','subject');
  form('Prendre en charge',[['id','Ticket','select',open]],'ticket-claim',v=>v);
  form('Escalader le SLA',[['id','Ticket','select',open],['reason','Motif']],'ticket-escalate',v=>v);
  list('Demandes du portail',state.portalRequests??[],r=>r.subject+' · '+r.body+' · '+r.status);
  for(const [action,label] of [['portal-request-reply','Répondre au client'],['portal-request-close','Clôturer la demande client']])form(label,[['request','Demande','select',(state.portalRequests??[]).filter(r=>r.status==='open').map(r=>[r.partyId+'|'+r.id,r.subject])],['body','Réponse']],action,v=>{const [partyId,id]=v.request.split('|');return {partyId,id,body:v.body}});
  form('Répondre',[['id','Ticket','select',open],['body','Réponse']],'ticket-reply',v=>v);
  form('Clôturer',[['id','Ticket','select',open],['reason','Motif']],'ticket-close',v=>v);
 }else if(active==='documents'){
  list('Documents',state.documents,d=>d.title+' · v'+d.version+' · '+d.totalMinor+' '+d.currency+' · '+d.status);
  form('Créer un devis ou contrat',[['partyId','Client','select',opt(activeParties())],['kind','Type','select',[['quote','Devis'],['contract','Contrat']]],['title','Titre'],['currency','Devise'],['label','Prestation'],['quantity','Quantité','number'],['unitMinor','Prix unitaire (unités mineures)']],'document-draft',v=>({id:newId(),partyId:v.partyId,kind:v.kind,version:1,title:v.title,currency:v.currency,lines:[{label:v.label,quantity:numeric(v.quantity),unitMinor:v.unitMinor}]}));
  for(const [action,label] of [['portal-share','Partager avec le client'],['portal-unshare','Retirer du portail']])form(label,[['doc','Document émis','select',state.documents.filter(d=>['issued','accepted','declined'].includes(d.status)).map(d=>[d.id+'|'+d.version,d.title])]],action,v=>{const [id,version]=v.doc.split('|');return {id,version:Number(version)}});
  const attach=el('form');attach.append(el('h3','Déposer une pièce PDF'));const select=el('select'),label=el('label','Brouillon à compléter');label.append(select);
  for(const d of state.documents.filter(d=>d.status==='draft')){const o=el('option',d.title+' · v'+d.version);o.value=d.id+'|'+d.version;select.append(o)}
  const input=el('input'),fileLabel=el('label','Pièce PDF');input.type='file';input.accept='.pdf,application/pdf';input.required=true;fileLabel.append(input);
  const upload=el('button','Déposer la pièce');upload.type='submit';upload.disabled=!select.options.length;attach.append(label,fileLabel,upload);body.append(attach);
  attach.onsubmit=async e=>{e.preventDefault();if(busy||pending||locked)return;const file=input.files?.[0];if(!file||file.size<5||file.size>98304||!select.value){status.textContent='PDF requis, 96 Kio maximum.';return}const [documentId,version]=select.value.split('|'),attachmentId=newId();busy=true;upload.disabled=true;
   try{const bytes=new Uint8Array(await file.arrayBuffer());if(locked||active!=='documents')return;let raw='';for(const x of bytes)raw+=String.fromCharCode(x);busy=false;await submit({requestId:newId(),action:'attachment-upload',data:{attachmentId,documentId,version:Number(version),filename:file.name,base64:btoa(raw)}})}catch{if(!locked)status.textContent='Lecture du fichier impossible.'}finally{busy=false;upload.disabled=false}
  };
  form('Lister les pièces',[['doc','Document','select',state.documents.map(d=>[d.id+'|'+d.version,d.title+' · v'+d.version])]],'attachment-list',v=>{const [documentId,version]=v.doc.split('|');return {documentId,version:Number(version)}});
  form('Émettre le document',[['doc','Brouillon','select',state.documents.filter(d=>d.status==='draft').map(d=>[d.id+'|'+d.version,d.title])]],'document-issue',v=>{const [id,version]=v.doc.split('|');return {id,version:Number(version)}});
   form('Enregistrer une décision sur devis',[['doc','Devis émis','select',state.documents.filter(d=>d.kind==='quote'&&d.status==='issued'&&d.issuedDigest).map(d=>[d.id+'|'+d.version,d.title])],['decision','Décision','select',[['accepted','Accepté'],['declined','Refusé']]],['evidenceRef','Référence de la preuve']],'document-decision',v=>{const [id,version]=v.doc.split('|');return {id,version:Number(version),decision:v.decision,evidenceRef:v.evidenceRef}});
 }else if(active==='config'){
  list('Configurations',state.policies,p=>p.id+' · '+p.kind+' · v'+p.version+' · '+p.status);
  if(has('config-author')){
   const base=[['id','Identifiant de la règle'],['version','Version','number']];
   form('Barème de commission',[...base,['commercialId','Commercial'],['productId','Produit'],['currency','Devise'],['validFrom','Début UTC','datetime-local'],['validToOptional','Fin UTC (facultatif)','datetime-local'],['threshold','Limite premier palier'],['rate1','Taux 1 (points de base)','number'],['rate2','Taux 2 (points de base)','number'],['minimumNetCount','Ventes minimales'],['bonusMinor','Bonus'],['bonusNetCount','Seuil du bonus'],['capOptional','Plafond (facultatif)'],['rounding','Arrondi','select',[['down','Inférieur'],['half_up','Au plus proche']]]],'policy-save',v=>({id:v.id,kind:'commission',version:numeric(v.version),value:{commercialId:v.commercialId,productId:v.productId,currency:v.currency,rounding:v.rounding,bands:[{upToMinor:v.threshold,rateBps:numeric(v.rate1)},{upToMinor:null,rateBps:numeric(v.rate2)}],minimumNetCount:v.minimumNetCount,bonusMinor:v.bonusMinor,bonusNetCount:v.bonusNetCount,capMinor:v.capOptional||null,validFrom:at(v.validFrom),validTo:v.validToOptional?at(v.validToOptional):null}}));
   form('Règle de répartition et prorata',[...base,['commercialId','Commercial'],['productId','Produit'],['currency','Devise'],['periodStart','Début de période','date'],['periodEnd','Fin de période exclusive','date'],['fixedMinor','Fixe de période'],['eligibleStart','Début éligible','date'],['eligibleEnd','Fin éligible exclusive','date'],['beneficiary1','Bénéficiaire 1'],['weight1','Part 1 (points de base)','number'],['beneficiary2','Bénéficiaire 2'],['weight2','Part 2 (points de base)','number'],['rounding','Arrondi','select',[['down','Inférieur'],['half_up','Au plus proche']]]],'policy-save',v=>({id:v.id,kind:'commission-allocation',version:numeric(v.version),value:{commercialId:v.commercialId,productId:v.productId,currency:v.currency,periodStart:v.periodStart,periodEnd:v.periodEnd,fixedMinor:v.fixedMinor,eligibleIntervals:[{start:v.eligibleStart,end:v.eligibleEnd}],rounding:v.rounding,shares:[{beneficiaryId:v.beneficiary1,weightBps:numeric(v.weight1)},{beneficiaryId:v.beneficiary2,weightBps:numeric(v.weight2)}]}}));
   form('Périmètre Product Intelligence',[...base,['profile','Profil','select',['commercial','supervisor','manager','director']],['rootId','Unité racine'],['products','Produits (identifiants séparés par virgule)']],'policy-save',v=>({id:v.id,kind:'product-review',version:numeric(v.version),value:{profile:v.profile,rootId:v.rootId,products:v.products.split(',').map(x=>x.trim())}}));
   form('Parcours de formation',[...base,['title','Titre'],['profile','Profil','select',['commercial','supervisor','manager','director']],['label','Étape'],['description','Consigne']],'policy-save',v=>({id:v.id,kind:'training',version:numeric(v.version),value:{title:v.title,profile:v.profile,steps:[{id:newId(),label:v.label,description:v.description}]}}));
   form('Règle SLA',[...base,['category','Catégorie'],['priority','Priorité'],['responseMinutes','Délai de réponse (minutes)','number'],['resolutionMinutes','Délai de résolution (minutes)','number']],'policy-save',v=>({id:v.id,kind:'sla',version:numeric(v.version),value:{category:v.category,priority:v.priority,responseMinutes:numeric(v.responseMinutes),resolutionMinutes:numeric(v.resolutionMinutes)}}));
   form('Règle de relance',[...base,['productId','Produit'],['validFrom','Début UTC','datetime-local'],['validToOptional','Fin UTC (facultatif)','datetime-local'],['maxSourceAgeDays','Fraîcheur maximale (jours)','number'],['state','État','select',['dormant','inactive']],['delayDays','Délai (jours)','number'],['channel','Canal','select',['internal','email','sms','whatsapp']],['recipient','Destinataire','select',['owner','supervisor','customer']]],'policy-save',v=>({id:v.id,kind:'workflow',version:numeric(v.version),value:{productId:v.productId,validFrom:at(v.validFrom),validTo:v.validToOptional?at(v.validToOptional):null,maxSourceAgeDays:numeric(v.maxSourceAgeDays),rules:[{ruleId:newId(),state:v.state,delayDays:numeric(v.delayDays),channel:v.channel,recipient:v.recipient}]}}));
   form('Catalogue KPI',[...base,['profile','Profil','select',['commercial','supervisor','manager','director']],['label','Indicateur'],['type','Mesure','select',['target','commission','score','lifecycle']],['subjectId','Périmètre'],['productId','Produit']],'policy-save',v=>({id:v.id,kind:'kpi',version:numeric(v.version),value:{profile:v.profile,catalog:[{id:newId(),label:v.label,type:v.type,subjectId:v.subjectId,scope:{productId:v.productId}}]}}));
  }
  if(has('config-approve'))form('Publier une configuration',[['policy','Brouillon','select',state.policies.filter(p=>p.status==='draft').map(p=>[p.id+'|'+p.version,p.id+' v'+p.version])]],'policy-publish',v=>{const [id,version]=v.policy.split('|');return {id,version:Number(version)}});
 }else if(active==='commission'){
  list('Journal des commissions',state.commissions,x=>x.commercialId+' · '+x.estimate.estimatedMinor+' '+x.estimate.currency+' · '+x.status+(x.pendingAdjustment?' · régularisation '+x.pendingAdjustment.deltaMinor:''));
  if(has('finance-estimate'))form('Estimer les commissions',[['policy','Barème publié','select',policies('commission')],['periodStart','Début UTC','datetime-local'],['periodEnd','Fin UTC','datetime-local'],['asOf','Date de référence UTC','datetime-local'],['knownAt','Date de connaissance UTC','datetime-local']],'commission-estimate',v=>({id:newId(),...selectPolicy(v.policy),periodStart:at(v.periodStart),periodEnd:at(v.periodEnd),asOf:at(v.asOf),knownAt:at(v.knownAt)}));
  if(has('finance-estimate')){
   form('Répartir une commission',[['id','Commission','select',opt(state.commissions.filter(x=>['estimated','validated'].includes(x.status)),'id','commercialId')],['policy','Règle publiée','select',policies('commission-allocation')]],'commission-allocate',v=>({id:v.id,...selectPolicy(v.policy)}));
   form('Proposer une régularisation',[['id','Commission','select',opt(state.commissions.filter(x=>['validated','contested'].includes(x.status)&&!x.pendingAdjustment),'id','commercialId')],['asOf','Date de référence UTC','datetime-local'],['knownAt','Date de connaissance UTC','datetime-local'],['reason','Motif']],'commission-adjust',v=>({id:v.id,adjustmentId:newId(),asOf:at(v.asOf),knownAt:at(v.knownAt),reason:v.reason}));
  }
  if(has('finance-approve'))form('Décider une régularisation',[['id','Commission','select',opt(state.commissions.filter(x=>x.pendingAdjustment),'id','commercialId')],['decision','Décision','select',[['approve','Approuver'],['reject','Refuser']]],['reason','Motif']],'commission-adjust-approve',v=>({...v,adjustmentId:state.commissions.find(x=>x.id===v.id).pendingAdjustment.id}));
  if(has('finance-approve'))for(const [action,label] of [['commission-validate','Valider une commission'],['commission-contest','Contester une commission']])form(label,[['id','Commission','select',opt(state.commissions.filter(x=>action==='commission-validate'?x.status==='estimated':['estimated','validated'].includes(x.status)),'id','commercialId')],['reason','Motif'] ],action,v=>v);
 }else if(active==='workflow'){
  list('Simulations',state.workflowRuns,x=>x.partyId+' · '+(x.status==='STAGED'?'File préparée : '+x.staged.status:x.plan.status+' · '+x.plan.jobs.length+' relance(s) simulée(s)'));
  form('Simuler les relances',[['partyId','Client','select',opt(activeParties())],['policy','Règle publiée','select',policies('workflow')],['asOf','Date de référence UTC','datetime-local']],'workflow-simulate',v=>({id:newId(),partyId:v.partyId,...selectPolicy(v.policy),asOf:at(v.asOf)}));
   form('Activer la règle dans la file',[['partyId','Client','select',opt(activeParties())],['policy','Règle publiée','select',policies('workflow')]],'workflow-activate',v=>({id:newId(),partyId:v.partyId,...selectPolicy(v.policy)}));
  }else if(active==='coaching'){
  const plans=state.coachingPlans??[];
  list('Parcours affectés',plans,p=>p.title+' · '+p.learnerId+' · '+p.steps.filter(x=>x.status==='approved').length+'/'+p.steps.length+' · '+p.status);
  if(has('coaching-admin'))form('Affecter un parcours',[['learnerId','Apprenant','select',[...new Set((state.eligibleLearners??[]).map(x=>x.actorId))]],['policy','Parcours publié','select',policies('training')],['dueAt','Échéance UTC','datetime-local']],'coaching-assign',v=>({id:newId(),learnerId:v.learnerId,...selectPolicy(v.policy),dueAt:at(v.dueAt)}));
  for(const [action,label,statuses] of [['coaching-submit','Soumettre une étape',['pending','returned']],['coaching-approve','Valider une étape',['submitted']],['coaching-return','Demander une correction',['submitted']]]){
   if(action!=='coaching-submit'&&!has('coaching-admin'))continue;
   const steps=plans.filter(p=>p.status==='active').flatMap(p=>p.steps.filter(x=>statuses.includes(x.status)).map(x=>[p.id+'|'+x.id,p.title+' · '+x.label]));
   if(steps.length)form(label,[['step','Étape','select',steps],['evidence','Preuve ou commentaire']],action,v=>{const [id,stepId]=v.step.split('|');return {id,stepId,evidence:v.evidence}});
  }
 }else if(active==='cockpit'){
  form('Comparer les produits',[['policy','Périmètre publié','select',state.availablePolicies.filter(p=>p.kind==='product-review').map(p=>[p.id+'|'+p.version+'|'+p.profile,p.id+' · '+p.profile])],['asOf','Date de référence UTC','datetime-local']],'product-review',v=>{const [policyId,version,profile]=v.policy.split('|');return {policyId,version:Number(version),profile,asOf:at(v.asOf)}});
  form('Exporter les indicateurs (CSV)',[['policy','Catalogue publié','select',state.availablePolicies.filter(p=>p.kind==='kpi').map(p=>[p.id+'|'+p.version+'|'+p.profile,p.id+' · '+p.profile])],['asOf','Date de référence UTC','datetime-local']],'report-export',v=>{const [policyId,version,profile]=v.policy.split('|');return {policyId,version:Number(version),profile,asOf:at(v.asOf)}});
  form('Charger le cockpit',[['policy','Catalogue publié','select',state.availablePolicies.filter(p=>p.kind==='kpi').map(p=>[p.id+'|'+p.version+'|'+p.profile,p.id+' · '+p.profile])],['asOf','Date de référence UTC','datetime-local']],'cockpit-read',v=>{const [policyId,version,profile]=v.policy.split('|');return {policyId,version:Number(version),profile,asOf:at(v.asOf)}});
 }
 }
 async function reload(){if(locked||busy||pending)return;busy=true;refresh.disabled=true;try{const r=await request(null);if(locked)return;if(r.code!==200||r.status!=='OK'){clearReports();state=null;nav.replaceChildren();body.replaceChildren();status.textContent=errors[r.status]??'Service indisponible.';return}state=r;render();status.textContent='Espace actualisé.'}catch{if(!locked){clearReports();state=null;nav.replaceChildren();body.replaceChildren();status.textContent='Service indisponible.'}}finally{busy=false;if(!locked)refresh.disabled=false}}
 async function submit(command){if(locked||busy)return;pending=command;busy=true;refresh.disabled=true;retry.hidden=true;try{const r=await request(command);if(locked)return;
 if(r.code>=500){status.textContent='Réponse non confirmée. Réessayez la même demande.';retry.hidden=false;return}
 pending=null;if(r.code!==200){if(r.code===401||r.code===403){clearReports();state=null;nav.replaceChildren();body.replaceChildren();}status.textContent=errors[r.status]??'Action refusée.';return}
 if(command.action==='attachment-list'){
  clearReports();const view=el('section');view.append(el('h3','Pièces jointes'));
  for(const item of r.attachments??[]){const line=el('div');line.append(el('p',item.filename+' · '+item.size+' octets'));const b=el('button','Télécharger '+item.filename);b.type='button';b.onclick=()=>void submit({requestId:newId(),action:'attachment-ticket',data:{attachmentId:item.attachment_id}});line.append(b);view.append(line)}
  body.append(view);status.textContent='Pièces disponibles selon vos droits.';return;
 }
 if(command.action==='attachment-ticket'){
  // Ticket never persisted or placed in a URL. Read is authorized again by the server.
  busy=false;await submit({requestId:newId(),action:'attachment-read',data:{ticket:r.ticket}});return;
 }
 if(command.action==='attachment-read'){
  clearReports();const bytes=Uint8Array.from(atob(r.base64),x=>x.charCodeAt(0)),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(locked||active!=='documents')return;
  if(digest!==r.digest){status.textContent='Intégrité de la pièce non confirmée.';return}
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),link=el('a','Enregistrer '+r.filename);reportUrls.add(url);link.href=url;link.download=r.filename;body.append(link);status.textContent='Pièce vérifiée, prête au téléchargement.';return;
 }
 if(command.action==='product-review'){const view=el('section');const titles={commercial:'Mon portefeuille produit',supervisor:'Pilotage de mon équipe',manager:'Pilotage des unités',director:'Pilotage stratégique'};view.append(el('h3',titles[r.profile]??'Performance produit'));for(const p of r.rows??[]){view.append(el('h4',p.productId));view.append(el('p',p.status==='OK'?p.actual+' / '+p.target+' · '+p.metric+' · '+p.currency:p.status));if(p.status==='OK'&&p.scope==='COLLECTIVE'&&p.personal)view.append(el('p','Performance personnelle : '+p.personal.actual+' / '+p.personal.target));for(const x of p.children??[])view.append(el('p',x.id+' : '+x.actual+' / '+x.target))}view.append(el('p',r.comparable?'Périmètres de comparaison compatibles.':'Périmètres non directement comparables.'));body.append(view);status.textContent='Performance produit selon les droits et les données.';return}
 if(command.action==='report-export'){clearReports();const blob=new Blob([r.csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=el('a','Télécharger le rapport CSV');reportUrls.add(url);a.href=url;a.download='naxa360-report.csv';a.addEventListener('click',()=>setTimeout(()=>URL.revokeObjectURL(url),1000),{once:true});body.append(a);status.textContent='Rapport '+(r.status==='PARTIAL'?'partiel':'disponible')+' · '+r.rowCount+' indicateur(s).';return}
 if(command.action==='party-timeline'){const view=el('section');view.append(el('h3',r.party.name));for(const a of r.aliases)view.append(el('p','Fiche associée : '+a.name));for(const c of r.contacts)view.append(el('p',c.name));for(const n of r.notes)view.append(el('p',n.at+' · '+n.note));body.append(view);status.textContent='Fiche 360 disponible.';return}
 if(command.action==='cockpit-read'){const view=el('section');for(const row of r.rows??[])view.append(el('p',row.label+' : '+describeMetric(row)));body.append(view);status.textContent='Indicateurs disponibles selon les droits et les données.';return}
 busy=false;await reload();if(!locked&&state)status.textContent='Action enregistrée.';
 }catch{if(!locked){status.textContent='Réponse non confirmée. Réessayez la même demande.';retry.hidden=false}}finally{busy=false;if(!locked)refresh.disabled=!!pending}}
 refresh.onclick=()=>void reload();retry.onclick=()=>{if(pending)void submit(pending)};
 return {reload,lock(){clearReports();locked=true;state=null;pending=null;root.replaceChildren(el('p','Session verrouillée.'))}};
}
