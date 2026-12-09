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
 ['customer','Customer 360',has('crm')],['kyc','Conformité et KYC',state?.accessMode==='scoped'&&has('kyc-submit','kyc-review')],['support','Assistance et SLA',has('support')],['privacy','Demandes de données',state?.accessMode==='scoped'&&has('support','privacy-review')],['documents','Devis et contrats',has('documents')],
 ['config','Studios de configuration',has('config-author','config-approve')],['commission','Commissions',has('finance-estimate','finance-approve')],
 ['workflow','Relances et simulation',has('workflow')],['coaching','Formation et coaching',has('coaching-admin','commercial','supervisor','manager','director')],['cockpit','Cockpits commerciaux',has('commercial','supervisor','manager','director')]];
 function list(title,rows,format){body.append(el('h3',title));if(!rows.length)body.append(el('p','Aucun élément.'));for(const r of rows)body.append(el('p',format(r)))}
 function form(title,fields,action,build){const f=el('form');f.append(el('h3',title));const inputs={};
 for(const field of fields){const [key,label,type='text',options]=field;const wrap=el('label',label),n=el(type==='select'?'select':'input');if(type==='select'){for(const v of options){const opt=el('option',Array.isArray(v)?v[1]:v);opt.value=Array.isArray(v)?v[0]:v;n.append(opt)}}else n.type=type;n.required=!key.endsWith('Optional');wrap.append(n);f.append(wrap);inputs[key]=n}
 const b=el('button',title);b.type='submit';f.append(b);f.addEventListener('submit',e=>{e.preventDefault();if(busy||pending||locked)return;try{const data=build(Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value])));void submit({requestId:newId(),action,data})}catch{status.textContent='Vérifiez les champs.'}});body.append(f)}
 const activeParties=()=>state.parties.filter(p=>!(state.partyLinks??[]).some(x=>x.sourceId===p.id&&x.status==='active'));
 const opt=(items,key='id',label='name')=>items.map(x=>[x[key],x[label]??x[key]]);
 const policies=kind=>state.availablePolicies.filter(x=>x.kind===kind).map(p=>[p.id+'|'+p.version,p.id+' v'+p.version]);
 const selectPolicy=s=>{const [policyId,version]=s.split('|');return {policyId,version:Number(version)}};
 const numeric=x=>{const n=Number(x);if(!Number.isSafeInteger(n)||n<0)throw Error('INVALID_NUMBER');return n};
 const at=x=>new Date(x+'Z').toISOString();
 function render(){if(!state||locked)return;clearReports();body.replaceChildren();nav.replaceChildren();const visible=modules().filter(x=>x[2]);if(!visible.some(x=>x[0]===active))active=visible[0]?.[0]??null;
 for(const [key,label] of visible){const b=el('button',label);b.type='button';b.setAttribute('aria-pressed',String(active===key));b.onclick=()=>{if(busy||pending||locked)return;active=key;render()};nav.append(b)}
 if(active==='customer'){
  list('Clients et organisations',state.parties,p=>p.name+' · '+p.kind+(p.classification?' · '+p.classification.segmentId+' / '+p.classification.territoryId:''));
  if(policies('classification').length)form('Classifier une fiche',[['partyId','Client','select',opt(activeParties())],['policy','Classification publiée','select',policies('classification')],['segmentId','Segment'],['territoryId','Territoire'],['reason','Motif']],'party-classify',v=>({partyId:v.partyId,...selectPolicy(v.policy),segmentId:v.segmentId,territoryId:v.territoryId,reason:v.reason,expectedRevision:state.parties.find(p=>p.id===v.partyId)?.classification?.revision??0}));
  list('Plans d’intégration client',(state.onboardingPlans??[]).filter(p=>p.title!==undefined),p=>p.title+' · '+p.status+' · '+p.steps.filter(t=>t.status==='approved').length+'/'+p.steps.length);
  for(const p of (state.onboardingPlans??[]).filter(p=>p.title!==undefined))for(const t of p.steps)body.append(el('p',p.title+' / '+t.label+' · '+t.status+' · '+t.dueAt+(t.overdue?' · En retard':'')));
  if(policies('onboarding').length)form('Démarrer un onboarding',[['partyId','Client','select',opt(activeParties())],['policy','Parcours publié','select',policies('onboarding')]],'onboarding-start',v=>({id:newId(),partyId:v.partyId,...selectPolicy(v.policy)}));
  for(const [action,label,states] of [['onboarding-submit','Soumettre une étape',['pending','returned']],['onboarding-approve','Valider une étape',['submitted']],['onboarding-return','Renvoyer une étape',['submitted']]]){const options=((state.onboardingPlans??[]).filter(p=>p.title!==undefined)).filter(p=>p.status==='active').flatMap(p=>p.steps.filter(t=>states.includes(t.status)).map(t=>[p.id+'|'+t.id,p.title+' / '+t.label]));if(options.length)form(label,[['step','Étape','select',options],['evidenceRef','Référence de preuve ou décision']],action,v=>{const [id,stepId]=v.step.split('|'),p=state.onboardingPlans.find(x=>x.id===id);return {id,partyId:p.partyId,stepId,expectedRevision:p.revision,evidenceRef:v.evidenceRef}})}
  if(state.accessMode==='scoped')list('Portefeuilles',state.portfolio,p=>p.partyId+' · '+(p.ownerId??'Sans propriétaire')+' · v'+p.revision);list('Contacts',state.contacts,p=>p.name+' · '+p.partyId);
  form('Ajouter un client',[['kind','Type','select',[['person','Personne'],['organization','Organisation']]],['name','Nom'],['sourceOptional','Référence source (facultatif)']],'party-create',v=>({id:newId(),kind:v.kind,name:v.name,sourceRef:v.sourceOptional||null}));
  list('Sites clients',state.partySites??[],x=>x.partyId+' · '+x.label+' · '+x.address+(x.active?'':' · Inactif'));
  list('Relations clients',state.partyRelations??[],x=>x.partyId+' → '+x.relatedPartyId+' · '+x.kindId+(x.active?'':' · Inactive'));
  for(const p of state.availablePolicies.filter(x=>x.kind==='relationship-catalogue')){
   form('Ajouter un site — '+p.id,[['partyId','Client','select',opt(activeParties())],['kindId','Type','select',p.catalogue.siteKinds.map(x=>[x.id,x.label])],['label','Nom'],['address','Adresse']],'site-save',v=>({id:newId(),...v,policyId:p.id,version:p.version,expectedRevision:0,active:true}));
   form('Ajouter une relation — '+p.id,[['partyId','Client','select',opt(activeParties())],['relatedPartyId','Fiche liée','select',opt(activeParties())],['kindId','Type','select',p.catalogue.relationKinds.map(x=>[x.id,x.label])],['reason','Motif']],'relation-save',v=>({id:newId(),...v,policyId:p.id,version:p.version,expectedRevision:0,active:true}));
   for(const x of (state.partySites??[]).filter(x=>x.policyId===p.id))form('Modifier site — '+x.label,[['kindId','Type','select',p.catalogue.siteKinds.map(t=>[t.id,t.label])],['label','Nom'],['address','Adresse'],['active','État','select',[['yes','Actif'],['no','Inactif']]]],'site-save',v=>({id:x.id,partyId:x.partyId,policyId:p.id,version:p.version,kindId:v.kindId,label:v.label,address:v.address,active:v.active==='yes',expectedRevision:x.revision}));
   for(const x of (state.partyRelations??[]).filter(x=>x.policyId===p.id))form('Modifier relation — '+x.id,[['kindId','Type','select',p.catalogue.relationKinds.map(t=>[t.id,t.label])],['active','État','select',[['yes','Active'],['no','Inactive']]],['reason','Motif']],'relation-save',v=>({id:x.id,partyId:x.partyId,relatedPartyId:x.relatedPartyId,policyId:p.id,version:p.version,kindId:v.kindId,active:v.active==='yes',reason:v.reason,expectedRevision:x.revision}));
  }
  if(state.accessMode==='scoped'){
   const importer=el('form');importer.append(el('h3','Importer un portefeuille CSV'),el('p','Colonnes : id,kind,name,sourceRef. Création uniquement, sans doublon.'));
   const input=el('input');input.type='file';input.accept='.csv,text/csv';input.required=true;const send=el('button','Importer');send.type='submit';importer.append(input,send);body.append(importer);
   importer.onsubmit=async e=>{e.preventDefault();if(busy||pending||locked)return;const file=input.files?.[0];if(!file||file.size>65536){status.textContent='Fichier CSV de 64 Kio maximum.';return}busy=true;send.disabled=true;try{const csv=await file.text();if(locked||active!=='customer')return;busy=false;await submit({requestId:newId(),action:'crm-import',data:{csv}})}catch{status.textContent='Lecture impossible.'}finally{busy=false;send.disabled=false}};
  }
  form('Exporter mon portefeuille',[],'crm-export',()=>({afterId:null,limit:100}));
  form('Ajouter un contact',[['partyId','Client','select',opt(activeParties())],['name','Nom'],['emailOptional','Email (facultatif)','email'],['phoneOptional','Téléphone international (facultatif)']],'contact-create',v=>({id:newId(),partyId:v.partyId,name:v.name,email:v.emailOptional||null,phone:v.phoneOptional||null}));
  form('Ajouter une note',[['partyId','Client','select',opt(activeParties())],['note','Note']],'party-note',v=>v);
  list('Segmentation du portefeuille',state.segments??[],x=>x.partyId+' · '+x.policyId+' · '+(x.segmentId??'Non classé')+' · v'+x.revision);
  list('Qualifications déclarées',state.qualifications??[],x=>x.partyId+' · '+x.scoreBps+' / 10000 · Segment suggéré : '+x.recommendedSegmentId+' · '+x.evidenceRef);
  list('Délégations temporaires',state.portfolioDelegations??[],x=>x.partyId+' · '+x.delegateId+' · '+x.end+' · '+(x.effective?'Active':'Inactive'));
  for(const p of state.availablePolicies.filter(x=>x.kind==='portfolio-delegation'))form('Déléguer une fiche — '+p.id,[['partyId','Fiche','select',opt(activeParties())],['delegateId','Identifiant commercial'],['start','Début UTC','datetime-local'],['end','Fin UTC','datetime-local'],['reason','Motif']],'delegation-create',v=>({id:newId(),partyId:v.partyId,policyId:p.id,version:p.version,delegateId:v.delegateId,start:at(v.start),end:at(v.end),expectedPortfolioRevision:state.portfolio.find(x=>x.partyId===v.partyId)?.revision??0,reason:v.reason}));
  for(const x of (state.portfolioDelegations??[]).filter(x=>!x.revokedAt))form('Révoquer la délégation — '+x.partyId,[['reason','Motif']],'delegation-revoke',v=>({id:x.id,partyId:x.partyId,reason:v.reason}));
  list('Rendez-vous',state.appointments??[],x=>x.title+' · '+x.start+' · '+x.status);
  for(const p of state.availablePolicies.filter(x=>x.kind==='appointment-catalogue')){
   form('Planifier un rendez-vous — '+p.id,[['partyId','Client','select',opt(activeParties())],['typeId','Type','select',p.catalogue.types.map(t=>[t.id,t.label])],['title','Objet'],['start','Début UTC','datetime-local'],['end','Fin UTC','datetime-local']],'appointment-create',v=>({id:newId(),partyId:v.partyId,policyId:p.id,version:p.version,typeId:v.typeId,title:v.title,start:at(v.start),end:at(v.end)}));
   for(const x of (state.appointments??[]).filter(x=>x.status==='scheduled'&&x.policyId===p.id&&x.version===p.version)){
    for(const [decision,label] of [['complete','Terminer'],['cancel','Annuler'],['missed','Marquer manqué']])form(label+' — '+x.title,[['reason','Motif']],'appointment-update',v=>({id:x.id,partyId:x.partyId,policyId:p.id,version:p.version,expectedRevision:x.revision,decision,start:null,end:null,reason:v.reason}));
    form('Replanifier — '+x.title,[['start','Début UTC','datetime-local'],['end','Fin UTC','datetime-local'],['reason','Motif']],'appointment-update',v=>({id:x.id,partyId:x.partyId,policyId:p.id,version:p.version,expectedRevision:x.revision,decision:'reschedule',start:at(v.start),end:at(v.end),reason:v.reason}));
   }
  }
  list('Accords marketing déclarés',state.marketingConsents??[],x=>x.partyId+' · '+x.productId+' · '+(x.granted?'Accord':'Retrait'));
  for(const p of state.availablePolicies.filter(x=>x.kind==='marketing-plan')){
   const productId=p.catalogue.productId;
   form('Accord marketing — '+p.id,[['partyId','Client','select',opt(activeParties())],['granted','Décision','select',[['yes','Accord'],['no','Retrait']]],['evidenceRef','Référence déclarée']],'marketing-consent',v=>({partyId:v.partyId,productId,granted:v.granted==='yes',expectedRevision:(state.marketingConsents??[]).find(x=>x.partyId===v.partyId&&x.productId===productId)?.revision??0,evidenceRef:v.evidenceRef}));
   if(state.accessMode==='scoped')form('Suivi des activités marketing — '+p.id,[['from','Début UTC','datetime-local'],['until','Fin UTC exclue','datetime-local']],'marketing-metrics',v=>({policyId:p.id,version:p.version,from:at(v.from),until:at(v.until)}));
   form('Audience interne — '+p.id,[],'marketing-audience',()=>({policyId:p.id,version:p.version,afterId:null}));
  }
  if(has('workflow'))for(const p of state.availablePolicies.filter(x=>x.kind==='health-enriched'))form('Santé enrichie — '+p.id,[['partyId','Client','select',opt(activeParties())]],'health-enriched-read',v=>({partyId:v.partyId,policyId:p.id,version:p.version}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='opportunity-enrichment'))form('Consulter une opportunité — '+p.id,[['partyId','Fiche','select',opt(activeParties())],['opportunityId','Identifiant opportunité native']],'opportunity-detail-read',v=>({...v,policyId:p.id,version:p.version}));
  if(state.accessMode==='scoped')for(const p of state.availablePolicies.filter(x=>x.kind==='opportunity-enrichment'))form('Prévisions du portefeuille — '+p.id,[['throughExclusive','Horizon UTC (exclu)','datetime-local']],'pipeline-forecast',v=>({policyId:p.id,version:p.version,throughExclusive:at(v.throughExclusive)}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='my-naxa-observation'&&x.catalogue.source==='portfolio'))form('Consulter le portefeuille My NAXA — '+p.id,[['partyId','Client','select',opt(activeParties())]],'my-naxa-portfolio-read',v=>({...v,policyId:p.id,version:p.version}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='duplicate-detection'))form('Rechercher les doublons — '+p.id,[['partyId','Client','select',opt(activeParties())]],'duplicate-candidates',v=>({...v,policyId:p.id,version:p.version,afterId:null}));
  for(const x of (state.territoryRouting??[]).filter(x=>x.responseDueAt&&!x.response&&state.portfolio.some(p=>p.partyId===x.partyId&&p.revision===x.revision)))form('Enregistrer la réponse prospect — '+x.partyId,[['evidenceRef','Référence de la réponse']],'territory-response',v=>({partyId:x.partyId,expectedRevision:x.revision,...v}));
  form('Vérifier la source prospect',[['partyId','Client','select',opt(activeParties())]],'integration-prospect-check',v=>v);
  form('Aide à la décision — règles internes',[['partyId','Client','select',opt(activeParties())],['assistant','Assistant','select',['Customer Intelligence','Retention Agent']]],'decision-brief',v=>v);
  form('Importer un prospect Smart Collect',[['prospectId','Identifiant prospect source']],'prospect-import',v=>({id:newId(),prospectId:v.prospectId}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='crm-qualification')){
   form('Qualifier un prospect source — '+p.id,[['partyId','Fiche CRM','select',opt(activeParties())],['prospectId','Identifiant prospect source'],...Object.keys(p.catalogue.weights).map(k=>['criterion:'+k,k+' (0–10000)','number']),['evidenceRef','Référence déclarée']],'qualification-native',v=>({id:newId(),partyId:v.partyId,prospectId:v.prospectId,policyId:p.id,version:p.version,scoresBps:Object.fromEntries(Object.keys(p.catalogue.weights).map(k=>[k,numeric(v['criterion:'+k])])),evidenceRef:v.evidenceRef}));
   for(const q of (state.qualifications??[]).filter(x=>x.policyId===p.id&&x.version===p.version))for(const c of state.availablePolicies.filter(x=>x.kind==='crm-catalogue'&&x.catalogue.segments.some(y=>y.id===q.recommendedSegmentId))){
    form('Appliquer le segment suggéré — '+q.partyId+' / '+c.id,[['reason','Motif']],'segment-suggested',v=>({partyId:q.partyId,qualificationId:q.id,policyId:p.id,version:p.version,catalogueId:c.id,catalogueVersion:c.version,expectedRevision:(state.segments??[]).find(x=>x.partyId===q.partyId&&x.policyId===c.id)?.revision??0,reason:v.reason}));
   }
  }
  list('Parcours d’intégration client',(state.onboardingPlans??[]).filter(p=>p.title===undefined),x=>x.partyId+' · '+x.productId+' · '+x.status+' · '+x.steps.filter(s=>s.status==='completed').length+'/'+x.steps.length);
  for(const p of state.availablePolicies.filter(x=>x.kind==='customer-lifecycle')){
   const base={policyId:p.id,version:p.version};
   form('Démarrer le parcours — '+p.id,[['partyId','Client','select',opt(activeParties())]],'onboarding-start',v=>({...base,id:newId(),partyId:v.partyId}));
   form('Santé client et suggestions — '+p.id,[['partyId','Client','select',opt(activeParties())]],'health-read',v=>({...base,partyId:v.partyId}));
   for(const x of (state.onboardingPlans??[]).filter(x=>x.policyId===p.id&&x.version===p.version&&x.status==='active')){
    const b={...base,id:x.id,partyId:x.partyId,expectedRevision:x.revision};
    for(const step of x.steps.filter(s=>s.status==='open'))form('Valider — '+step.label+' / '+x.partyId,[['evidenceRef','Preuve déclarée']],'onboarding-update',v=>({...b,stepId:step.id,decision:'complete',evidenceRef:v.evidenceRef}));
    form('Annuler le parcours — '+x.partyId,[['evidenceRef','Référence du motif']],'onboarding-update',v=>({...b,stepId:null,decision:'cancel',evidenceRef:v.evidenceRef}));
   }
  }
  list('Consentements satisfaction',state.satisfactionConsents??[],x=>x.partyId+' · '+x.productId+' · '+(x.granted?'Accord enregistré':'Retiré')+' · v'+x.revision);
  list('Satisfaction et fidélisation',state.satisfactionSummaries??[],x=>x.partyId+' · '+x.productId+' · '+(x.status==='OK'?x.score+'/'+x.scaleMax+' · '+({AT_RISK:'À risque',SATISFIED:'Satisfait',WATCH:'À surveiller'}[x.signal]):'Données indisponibles'));
  for(const p of state.availablePolicies.filter(x=>x.kind==='satisfaction')){
   const productId=p.catalogue.productId;
   form('Consentement satisfaction — '+productId,[['partyId','Client','select',opt(activeParties())],['granted','Décision','select',[['yes','Accord déclaré'],['no','Retrait']]],['evidenceRef','Référence du consentement déclaré']],'satisfaction-consent',v=>({partyId:v.partyId,productId,granted:v.granted==='yes',expectedRevision:(state.satisfactionConsents??[]).find(x=>x.partyId===v.partyId&&x.productId===productId)?.revision??0,evidenceRef:v.evidenceRef}));
   const eligible=activeParties().filter(x=>(state.satisfactionConsents??[]).some(c=>c.partyId===x.id&&c.productId===productId&&c.granted));
   if(eligible.length)form('Enregistrer une réponse — '+p.id+' v'+p.version,[['partyId','Client','select',opt(eligible)],['score','Note de 0 à '+p.catalogue.scaleMax,'number'],['respondedAt','Date de réponse UTC','datetime-local'],['evidenceRef','Référence de la réponse']],'satisfaction-record',v=>({id:newId(),partyId:v.partyId,policyId:p.id,version:p.version,score:numeric(v.score),respondedAt:at(v.respondedAt),evidenceRef:v.evidenceRef}));
  }
  for(const x of (state.satisfactionSummaries??[]).filter(x=>x.status==='OK'&&x.signal==='AT_RISK'))form('Créer le suivi fidélisation — '+x.partyId+' / '+x.productId,[],'retention-task',()=>({id:newId(),partyId:x.partyId,policyId:x.policyId,version:x.version,feedbackId:x.feedbackId}));
  list('Affectations territoriales',state.territoryRouting??[],x=>x.partyId+' · '+x.territoryId+' · '+x.ownerId+' · v'+x.revision);
  for(const p of state.availablePolicies.filter(x=>x.kind==='crm-qualification')){
   form('Qualifier — '+p.id+' v'+p.version,[['partyId','Client','select',opt(activeParties())],...Object.keys(p.catalogue.weights).map(k=>['criterion:'+k,k+' (0–10000)','number']),['evidenceRef','Référence de la preuve déclarée']],'qualification-record',v=>({id:newId(),partyId:v.partyId,policyId:p.id,version:p.version,scoresBps:Object.fromEntries(Object.keys(p.catalogue.weights).map(k=>[k,numeric(v['criterion:'+k])])),evidenceRef:v.evidenceRef}));
  }
  if(state.accessMode==='scoped'&&has('portfolio-admin'))for(const p of state.availablePolicies.filter(x=>x.kind==='territory-routing')){
   form('Affecter par territoire — '+p.id+' v'+p.version,[['partyId','Client','select',opt(activeParties())],['territoryId','Territoire déclaré','select',p.catalogue.territories.map(t=>[t.id,t.label])],['reason','Motif']],'territory-route',v=>({...v,policyId:p.id,version:p.version,expectedRevision:state.portfolio.find(x=>x.partyId===v.partyId)?.revision??0}));
  }
  list('Tâches de suivi',state.crmTasks??[],x=>x.title+' · '+x.partyId+' · '+x.status+' · '+x.dueAt+(x.overdue?' · En retard':'')+' · v'+x.revision);
  for(const p of state.availablePolicies.filter(x=>x.kind==='crm-catalogue')){
   const label=p.id+' v'+p.version,base={policyId:p.id,version:p.version};
   form('Segmenter — '+label,[['partyId','Client','select',opt(activeParties())],['segment','Segment','select',[['!','Retirer'],...p.catalogue.segments.map(x=>[x.id,x.label])]],['reason','Motif']],'segment-set',v=>({...base,partyId:v.partyId,segmentId:v.segment==='!'?null:v.segment,expectedRevision:(state.segments??[]).find(x=>x.partyId===v.partyId&&x.policyId===p.id)?.revision??0,reason:v.reason}));
   form('Planifier une tâche — '+label,[['partyId','Client','select',opt(activeParties())],['kindId','Type','select',p.catalogue.taskKinds.map(x=>[x.id,x.label])],['priorityId','Priorité','select',p.catalogue.priorities.map(x=>[x.id,x.label])],['title','Objet'],['dueAt','Échéance UTC','datetime-local']],'task-create',v=>({...base,id:newId(),...v,dueAt:at(v.dueAt)}));
  }
  for(const task of (state.crmTasks??[]).filter(x=>x.status==='open')){
   const target={id:task.id,partyId:task.partyId,expectedRevision:task.revision};
   form('Clôturer la tâche — '+task.title,[['decision','Décision','select',[['complete','Terminée'],['cancel','Annulée']]],['reason','Motif']],'task-update',v=>({...target,...v,dueAt:null}));
   form('Reporter la tâche — '+task.title,[['dueAt','Nouvelle échéance UTC','datetime-local'],['reason','Motif']],'task-update',v=>({...target,...v,decision:'reschedule',dueAt:at(v.dueAt)}));
  }
   form('Regrouper deux fiches',[['sourceId','Fiche doublon','select',opt(activeParties())],['targetId','Fiche principale','select',opt(activeParties())],['reason','Motif']],'party-merge',v=>({id:newId(),...v}));
  form('Rétablir une fiche',[['id','Regroupement','select',(state.partyLinks??[]).filter(x=>x.status==='active').map(x=>[x.id,x.sourceId+' → '+x.targetId])],['reason','Motif']],'party-restore',v=>v);
  if(state.accessMode==='scoped'&&has('portfolio-admin'))for(const [action,label] of [['portfolio-transfer','Transférer un portefeuille'],['portfolio-share','Partager une fiche'],['portfolio-revoke','Révoquer un partage']])form(label,[['partyId','Client','select',opt(activeParties())],['actorId','Commercial','select',state.eligibleOwners],['reason','Motif']],action,v=>({...v,expectedRevision:state.portfolio.find(p=>p.partyId===v.partyId)?.revision??0}));
  if(state.accessMode==='scoped')for(const p of state.availablePolicies.filter(x=>x.kind==='interaction-catalogue')){
   form('Enregistrer une interaction — '+p.id,[['partyId','Client','select',opt(activeParties())],['channelId','Canal','select',p.catalogue.channels.map(x=>[x.id,x.label])],['outcomeId','Résultat','select',p.catalogue.outcomes.map(x=>[x.id,x.label])],['direction','Sens','select',[['inbound','Entrant'],['outbound','Sortant']]],['occurredAt','Date UTC','datetime-local'],['evidenceRef','Référence déclarée'],['summary','Résumé']],'interaction-record',v=>({...v,id:newId(),policyId:p.id,version:p.version,occurredAt:at(v.occurredAt)}));
  }
  if(state.accessMode==='scoped')form('Historique des interactions',[['partyId','Client','select',opt(activeParties())],['from','Début UTC','datetime-local'],['until','Fin UTC exclue','datetime-local']],'interaction-timeline',v=>({partyId:v.partyId,channelId:null,from:at(v.from),until:at(v.until),afterId:null,limit:50}));
  form('Consulter la fiche 360',[['partyId','Client','select',opt(activeParties())]],'party-timeline',v=>v);
 }else if(active==='kyc'){
  if(has('kyc-review'))for(const x of (state.kycCases??[]).filter(x=>x.status==='approved'&&x.verificationClassification==='TRUSTED_SOURCE_ATTESTATION_OBSERVED'))form('Revérifier la source KYC — '+x.id,[],'kyc-source-recheck',()=>({id:x.id,partyId:x.partyId,policyId:x.policyId,version:x.version}));
  list('Dossiers de conformité',state.kycCases??[],x=>x.partyId+' · '+x.productId+' · '+x.effectiveStatus+(x.verificationClassification==='TRUSTED_SOURCE_ATTESTATION_OBSERVED'?' · Attestation source':x.verificationClassification==='DECLARED_REVIEW_ONLY'?' · Examen déclaratif':''));
  if(has('kyc-review'))for(const p of state.availablePolicies.filter(x=>x.kind==='my-naxa-observation'&&x.catalogue.source==='kyc'))form('Consulter le dossier My NAXA — '+p.id,[['partyId','Client','select',opt(activeParties())]],'my-naxa-kyc-read',v=>({...v,policyId:p.id,version:p.version}));
  if(has('kyc-submit'))for(const p of state.availablePolicies.filter(x=>x.kind==='kyc-checklist')){
   form('Soumettre le dossier — '+p.id,[['partyId','Client','select',opt(activeParties())],...p.catalogue.requiredEvidence.map(x=>['e:'+x.id,x.label+' — référence'])],'kyc-submit',v=>({id:newId(),partyId:v.partyId,policyId:p.id,version:p.version,evidence:p.catalogue.requiredEvidence.map(x=>({kindId:x.id,referenceId:v['e:'+x.id]}))}));
  }
  if(has('kyc-review'))for(const x of (state.kycCases??[]).filter(x=>x.status==='pending')){
   list('Références du dossier — '+x.id,x.evidence,e=>e.kindId+' · '+e.referenceId);
   form('Examiner — '+x.id,[['decision','Décision','select',[['approve','Approuver'],['reject','Rejeter'],['return','À compléter']]],['reason','Motif']],'kyc-review',v=>({id:x.id,partyId:x.partyId,policyId:x.policyId,version:x.version,expectedRevision:x.revision,...v}));
  }
 }else if(active==='privacy'){
  list('Demandes de données',state.privacyCases??[],x=>x.category+' · '+x.partyId+' · '+x.status+(x.proposal?' · '+x.proposal.status:''));
  for(const x of (state.privacyCases??[]).filter(x=>x.status==='open')){
   const base={partyId:x.partyId,id:x.id,expectedRevision:x.revision};
   if(has('support')&&['access','portability'].includes(x.category)&&(!x.proposal||x.proposal.status==='returned'))form('Préparer une copie locale — '+x.id,[],'privacy-prepare-export',()=>base);
   if(has('support')&&(!x.proposal||x.proposal.status==='returned'))form('Proposer le résultat — '+x.id,[['outcome','Résultat','select',[['fulfilled','Traitement déclaré effectué'],['refused','Refus motivé']]],['evidenceRef','Référence du traitement'],['customerMessage','Réponse client']],'privacy-propose',v=>({...base,...v}));
   if(x.proposal?.status==='pending'&&has('privacy-review')){body.append(el('p',x.proposal.outcome+' · '+x.proposal.evidenceRef+' · '+x.proposal.customerMessage));form('Examiner le résultat — '+x.id,[['decision','Décision','select',[['accept','Valider'],['return','Retourner']]],['reason','Motif']],'privacy-decide',v=>({...base,...v}));}
  }
 }else if(active==='support'){
  list('Retours après clôture',state.ticketSurveys??[],x=>x.ticketId+' · '+x.score+'/'+x.scaleMax);
  if(state.accessMode==='scoped')for(const p of state.availablePolicies.filter(x=>x.kind==='ticket-survey'))for(const t of state.tickets.filter(x=>x.status==='closed'))form('Inviter le client à donner son avis — '+t.subject,[],'ticket-survey-invite',()=>({id:t.id,cycle:t.cycle??1,policyId:p.id,version:p.version}));
  if(state.accessMode==='scoped')for(const p of state.availablePolicies.filter(x=>x.kind==='ticket-survey'))for(const t of state.tickets.filter(x=>x.status==='closed'))form('Enregistrer le retour — '+t.subject,[['score','Note','number'],['respondedAt','Date UTC','datetime-local'],['consentRef','Référence de consentement'],['evidenceRef','Référence du retour']],'ticket-survey-record',v=>({id:t.id,cycle:t.cycle??1,policyId:p.id,version:p.version,score:numeric(v.score),respondedAt:at(v.respondedAt),consentRef:v.consentRef,evidenceRef:v.evidenceRef}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='support-knowledge'))form('Rechercher dans la base — '+p.id,[['queryOptional','Recherche']],'knowledge-search',v=>({policyId:p.id,version:p.version,query:v.queryOptional,category:null}));
  for(const t of state.tickets.filter(x=>x.status==='closed'))form('Réouvrir — '+t.subject,[['policy','SLA publié','select',policies('sla')],['reason','Motif']],'ticket-reopen',v=>({id:t.id,...selectPolicy(v.policy),expectedCycle:t.cycle??1,reason:v.reason}));
  list('Tickets',state.tickets,t=>t.subject+' · '+t.status+' · échéance '+t.resolutionDueAt+' · SLA '+(t.sla?.resolution??'')+' · '+(t.assigneeId??'Non attribué'));
  form('Ouvrir un ticket',[['partyId','Client','select',opt(activeParties())],['subject','Objet'],['category','Catégorie'],['priority','Priorité'],['policy','SLA publié','select',policies('sla')]],'ticket-create',v=>({id:newId(),partyId:v.partyId,subject:v.subject,category:v.category,priority:v.priority,...selectPolicy(v.policy)}));
  const open=opt(state.tickets.filter(t=>t.status==='open'),'id','subject');
  form('Prendre en charge',[['id','Ticket','select',open]],'ticket-claim',v=>v);
  form('Escalader le SLA',[['id','Ticket','select',open],['reason','Motif']],'ticket-escalate',v=>v);
  list('Demandes du portail',state.portalRequests??[],r=>r.subject+' · '+r.body+' · '+r.status);
  for(const [action,label] of [['portal-request-reply','Répondre au client'],['portal-request-close','Clôturer la demande client']])form(label,[['request','Demande','select',(state.portalRequests??[]).filter(r=>r.status==='open'&&(action!=='portal-request-close'||r.kind!=='privacy')).map(r=>[r.partyId+'|'+r.id,r.subject])],['body','Réponse']],action,v=>{const [partyId,id]=v.request.split('|');return {partyId,id,body:v.body}});
  form('Répondre',[['id','Ticket','select',open],['body','Réponse']],'ticket-reply',v=>v);
  form('Clôturer',[['id','Ticket','select',open],['reason','Motif']],'ticket-close',v=>v);
 }else if(active==='documents'){
  if(state.accessMode==='scoped')for(const p of state.availablePolicies.filter(x=>x.kind==='invoice-source'))form('Consulter les factures source — '+p.id,[['partyId','Client','select',opt(activeParties())],['from','Début UTC','datetime-local'],['until','Fin UTC exclue','datetime-local']],'invoice-source-read',v=>({partyId:v.partyId,policyId:p.id,version:p.version,from:at(v.from),until:at(v.until)}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='quote-tax')){
   const c=state.availablePolicies.find(x=>x.kind==='product-catalogue'&&x.id===p.catalogue.catalogueId&&x.version===p.catalogue.catalogueVersion);if(!c)continue;
   const fields=[['partyId','Client','select',opt(activeParties())],['itemId','Prestation','select',c.catalogue.items.filter(x=>x.active).map(x=>[x.id,x.label])],['quantity','Quantité','number']];
   for(const [action,label] of [['tax-quote-preview','Simuler le devis fiscal'],['tax-quote-create','Créer le devis avec taxes']])form(label+' — '+p.id,[...fields,...(action==='tax-quote-create'?[['title','Titre']]:[])],action,v=>({partyId:v.partyId,policyId:p.id,version:p.version,items:[{itemId:v.itemId,quantity:numeric(v.quantity)}],...(action==='tax-quote-create'?{id:newId(),title:v.title}:{})}));
  }
  if(state.accessMode==='scoped')form('Prévision des échéances contractuelles',[['from','Début UTC','datetime-local'],['until','Fin UTC exclue','datetime-local'],['currency','Devise']],'contract-revenue-read',v=>({from:at(v.from),until:at(v.until),currency:v.currency}));
  list('Échéanciers contractuels prévisionnels',state.contractSchedules??[],x=>x.documentId+' · '+x.occurrences.length+' échéances · '+x.currency);
  for(const p of state.availablePolicies.filter(x=>x.kind==='contract-recurrence'))form('Planifier les échéances — '+p.id,[['doc','Contrat émis','select',state.documents.filter(x=>x.kind==='contract'&&x.status==='issued').map(x=>[x.id+'|'+x.version,x.title])],['anchor','Première échéance UTC','datetime-local'],['count','Nombre','number']],'contract-schedule-create',v=>{const [documentId,version]=v.doc.split('|');return {id:newId(),documentId,documentVersion:Number(version),policyId:p.id,version:p.version,anchor:at(v.anchor),count:numeric(v.count)}});
  list('Demandes de remise',state.discountRequests??[],x=>x.title+' · '+x.grossMinor+' → '+x.netMinor+' '+x.currency+' · '+x.status);
  for(const p of state.availablePolicies.filter(x=>x.kind==='discount-policy')){
   const c=state.availablePolicies.find(x=>x.kind==='product-catalogue'&&x.id===p.catalogue.catalogueId&&x.version===p.catalogue.catalogueVersion);if(!c)continue;
   form('Demander une remise — '+p.id,[['partyId','Client','select',opt(activeParties())],['title','Titre'],['itemId','Prestation','select',c.catalogue.items.filter(x=>x.active).map(x=>[x.id,x.label])],['quantity','Quantité','number'],['discountBps','Remise (points de base)','number'],['reason','Motif']],'discount-request',v=>({id:newId(),partyId:v.partyId,policyId:p.id,version:p.version,title:v.title,items:[{itemId:v.itemId,quantity:numeric(v.quantity)}],discountBps:numeric(v.discountBps),reason:v.reason}));
   if(has('finance-approve'))for(const x of (state.discountRequests??[]).filter(x=>x.status==='pending'&&x.policyId===p.id&&x.version===p.version))form('Examiner la remise — '+x.title,[['decision','Décision','select',[['approve','Approuver'],['reject','Rejeter']]],['reason','Motif']],'discount-decide',v=>({id:x.id,partyId:x.partyId,policyId:p.id,version:p.version,expectedRevision:x.revision,...v}));
  }
  list('Gouvernance documentaire',state.documentDispositions??[],x=>x.documentId+' · v'+x.documentVersion+' · '+(x.held?'Conservation bloquée':'Revue possible'));
  for(const p of state.availablePolicies.filter(x=>x.kind==='document-retention'))for(const d of state.documents.filter(x=>x.kind===p.catalogue.kind&&x.issuedAt)){
   const r=(state.documentDispositions??[]).find(x=>x.documentId===d.id&&x.documentVersion===d.version);
   form('Revue de conservation — '+d.title,[['decision','Décision','select',r?.held?[['release','Lever le blocage']]:[['hold','Bloquer la suppression'],['review','Revue sans suppression']]],['reason','Motif']],'document-disposition',v=>({id:d.id,documentVersion:d.version,policyId:p.id,version:p.version,expectedRevision:r?.revision??0,...v}));
  }
  for(const p of state.availablePolicies.filter(x=>x.kind==='product-catalogue'))form('Devis depuis catalogue — '+p.id,[['partyId','Client','select',opt(activeParties())],['title','Titre'],['itemId','Prestation','select',p.catalogue.items.filter(x=>x.active).map(x=>[x.id,x.label+' · '+x.unitMinor+' '+p.catalogue.currency])],['quantity','Quantité','number']],'catalogue-quote',v=>({id:newId(),partyId:v.partyId,policyId:p.id,version:p.version,title:v.title,items:[{itemId:v.itemId,quantity:numeric(v.quantity)}]}));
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
  if(state.accessMode==='scoped'){
   for(const p of state.policies.filter(x=>x.kind==='organization-projection'&&x.status==='published'&&!state.policies.some(y=>y.id===x.id&&y.kind===x.kind&&y.status==='published'&&y.version>x.version)))if(has('config-author'))form('Préparer la cohorte — '+p.id,[['periodStart','Début UTC','datetime-local'],['periodEnd','Fin UTC','datetime-local'],['asOf','Date de projection UTC','datetime-local'],['knownAt','Date de connaissance UTC','datetime-local'],['currency','Devise'],['metric','Indicateur','select',[['net_count','Ventes nettes'],['net_minor','Montant net']]]],'organization-cohort-propose',v=>({id:newId(),policyId:p.id,version:p.version,periodStart:at(v.periodStart),periodEnd:at(v.periodEnd),asOf:at(v.asOf),knownAt:at(v.knownAt),currency:v.currency,metric:v.metric}));
   for(const x of state.organizationCohortProposals??[]){
    body.append(el('h3','Cohorte '+x.candidate.rootId+' · '+x.status),el('p',x.candidate.assignments.length+' commerciaux · '+x.candidate.nodes.length+' unités · '+(x.status==='provisioned'?'cohorte de référence provisionnée (sans octroi IAM)':'non provisionnée')));
    if(x.status==='pending'&&has('config-approve'))form('Examiner la cohorte — '+x.id,[['decision','Décision','select',[['approve','Approuver'],['reject','Rejeter']]],['reason','Motif']],'organization-cohort-decide',v=>({id:x.id,policyId:x.policyId,version:x.version,expectedRevision:x.revision,...v}));
    if(x.status==='approved'&&!x.exportEligible)body.append(el('p','Approbation historique — cohorte obsolète, préparer une nouvelle proposition.'));
    if(x.exportEligible===true&&has('config-approve'))form('Provisionner la cohorte de référence — '+x.id,[],'organization-cohort-provision',()=>({id:x.id,policyId:x.policyId,version:x.version,expectedRevision:x.revision}));
    if(x.exportEligible===true){const field=el('textarea');field.readOnly=true;field.rows=5;field.value=JSON.stringify(x.candidate,null,2);body.append(field)}
   }
  }
  for(const p of state.policies.filter(x=>x.kind==='formula-studio'))form('Simuler la formule — '+p.id+' v'+p.version,[['values','Valeurs JSON (entiers sous forme de chaînes)']],'formula-simulate',v=>({id:p.id,version:p.version,values:JSON.parse(v.values)}));
  for(const p of state.policies.filter(x=>x.status==='draft'))form('Prévisualiser les changements — '+p.id,[],'policy-preview',()=>({id:p.id,version:p.version}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='organization-matrix'))form('Consulter les affectations matricielles — '+p.id,[['asOf','Date UTC','datetime-local']],'organization-matrix-read',v=>({policyId:p.id,version:p.version,asOf:at(v.asOf)}));
  if(state.accessMode==='scoped')form('Exporter des configurations publiées',[['ids','Identifiants séparés par virgules']],'configuration-bundle-export',v=>({ids:v.ids.split(',').map(x=>x.trim())}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='capacity-allocation'))for(const m of state.availablePolicies.filter(x=>x.kind==='organization-matrix'))form('Simuler les objectifs matriciels — '+p.id+' / '+m.id,[['total','Objectif total entier']],'matrix-capacity-simulate',v=>({policyId:p.id,version:p.version,matrixId:m.id,matrixVersion:m.version,total:v.total}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='temporal-capacity'))form('Comparer les réalisations par affectation — '+p.id,[['total','Objectif total entier'],['currency','Devise'],['asOf','Date de référence UTC','datetime-local'],['knownAt','Connaissance UTC','datetime-local'],['metric','Indicateur','select',[['net_count','Ventes nettes'],['net_minor','Montant net']]]],'temporal-actuals-read',v=>({...v,policyId:p.id,version:p.version,asOf:at(v.asOf),knownAt:at(v.knownAt)}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='temporal-capacity'))form('Simuler les mutations en cours de période — '+p.id,[['total','Objectif total entier']],'temporal-capacity-simulate',v=>({policyId:p.id,version:p.version,total:v.total}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='capacity-allocation'))form('Préparer le plan du Studio des objectifs — '+p.id,[['total','Objectif total entier'],['priorityBase','Priorité initiale','number']],'capacity-objective-draft',v=>({policyId:p.id,version:p.version,total:v.total,priorityBase:numeric(v.priorityBase)}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='capacity-allocation'))form('Simuler une allocation par capacité — '+p.id,[['total','Objectif total entier']],'capacity-simulate',v=>({policyId:p.id,version:p.version,total:v.total}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='organization-assignments'))form('Consulter les affectations — '+p.id,[['asOf','Date UTC','datetime-local']],'organization-active-read',v=>({policyId:p.id,version:p.version,asOf:at(v.asOf)}));
  if(has('config-author')){
   const base=[['id','Identifiant de la règle'],['version','Version','number']];
   form('Barème de commission',[...base,['commercialId','Commercial'],['productId','Produit'],['currency','Devise'],['validFrom','Début UTC','datetime-local'],['validToOptional','Fin UTC (facultatif)','datetime-local'],['threshold','Limite premier palier'],['rate1','Taux 1 (points de base)','number'],['rate2','Taux 2 (points de base)','number'],['minimumNetCount','Ventes minimales'],['bonusMinor','Bonus'],['bonusNetCount','Seuil du bonus'],['capOptional','Plafond (facultatif)'],['rounding','Arrondi','select',[['down','Inférieur'],['half_up','Au plus proche']]]],'policy-save',v=>({id:v.id,kind:'commission',version:numeric(v.version),value:{commercialId:v.commercialId,productId:v.productId,currency:v.currency,rounding:v.rounding,bands:[{upToMinor:v.threshold,rateBps:numeric(v.rate1)},{upToMinor:null,rateBps:numeric(v.rate2)}],minimumNetCount:v.minimumNetCount,bonusMinor:v.bonusMinor,bonusNetCount:v.bonusNetCount,capMinor:v.capOptional||null,validFrom:at(v.validFrom),validTo:v.validToOptional?at(v.validToOptional):null}}));
   form('Règle de répartition et prorata',[...base,['commercialId','Commercial'],['productId','Produit'],['currency','Devise'],['periodStart','Début de période','date'],['periodEnd','Fin de période exclusive','date'],['fixedMinor','Fixe de période'],['eligibleStart','Début éligible','date'],['eligibleEnd','Fin éligible exclusive','date'],['beneficiary1','Bénéficiaire 1'],['weight1','Part 1 (points de base)','number'],['beneficiary2','Bénéficiaire 2'],['weight2','Part 2 (points de base)','number'],['rounding','Arrondi','select',[['down','Inférieur'],['half_up','Au plus proche']]]],'policy-save',v=>({id:v.id,kind:'commission-allocation',version:numeric(v.version),value:{commercialId:v.commercialId,productId:v.productId,currency:v.currency,periodStart:v.periodStart,periodEnd:v.periodEnd,fixedMinor:v.fixedMinor,eligibleIntervals:[{start:v.eligibleStart,end:v.eligibleEnd}],rounding:v.rounding,shares:[{beneficiaryId:v.beneficiary1,weightBps:numeric(v.weight1)},{beneficiaryId:v.beneficiary2,weightBps:numeric(v.weight2)}]}}));
   form('Calendrier et alerte de performance',[...base,['productId','Produit'],['currency','Devise'],['metric','Mesure','select',['net_count','net_minor']],['start','Début UTC','date'],['end','Fin exclusive UTC','date'],['days','Jours ouvrés JSON (date et working)'],['alertBelowBps','Seuil en points de base','number']],'policy-save',v=>({id:v.id,kind:'personal-pace',version:numeric(v.version),value:{productId:v.productId,currency:v.currency,metric:v.metric,start:v.start,end:v.end,days:JSON.parse(v.days),alertBelowBps:numeric(v.alertBelowBps)}}));
   form('Calendrier et alerte collective',[...base,['profile','Profil','select',['supervisor','manager','director']],['rootId','Unité racine'],['productId','Produit'],['currency','Devise'],['metric','Mesure','select',['net_count','net_minor']],['start','Début UTC','date'],['end','Fin exclusive UTC','date'],['days','Jours ouvrés JSON (date et working)'],['alertBelowBps','Seuil en points de base','number']],'policy-save',v=>({id:v.id,kind:'collective-pace',version:numeric(v.version),value:{profile:v.profile,rootId:v.rootId,productId:v.productId,currency:v.currency,metric:v.metric,start:v.start,end:v.end,days:JSON.parse(v.days),alertBelowBps:numeric(v.alertBelowBps)}}));
   form('Périmètre Product Intelligence',[...base,['profile','Profil','select',['commercial','supervisor','manager','director']],['rootId','Unité racine'],['products','Produits (identifiants séparés par virgule)']],'policy-save',v=>({id:v.id,kind:'product-review',version:numeric(v.version),value:{profile:v.profile,rootId:v.rootId,products:v.products.split(',').map(x=>x.trim())}}));
   form('Parcours de formation',[...base,['title','Titre'],['profile','Profil','select',['commercial','supervisor','manager','director']],['label','Étape'],['description','Consigne']],'policy-save',v=>({id:v.id,kind:'training',version:numeric(v.version),value:{title:v.title,profile:v.profile,steps:[{id:newId(),label:v.label,description:v.description}]}}));
   form('Règle SLA',[...base,['category','Catégorie'],['priority','Priorité'],['responseMinutes','Délai de réponse (minutes)','number'],['resolutionMinutes','Délai de résolution (minutes)','number']],'policy-save',v=>({id:v.id,kind:'sla',version:numeric(v.version),value:{category:v.category,priority:v.priority,responseMinutes:numeric(v.responseMinutes),resolutionMinutes:numeric(v.resolutionMinutes)}}));
   form('Règle de relance',[...base,['productId','Produit'],['validFrom','Début UTC','datetime-local'],['validToOptional','Fin UTC (facultatif)','datetime-local'],['maxSourceAgeDays','Fraîcheur maximale (jours)','number'],['state','État','select',['dormant','inactive']],['delayDays','Délai (jours)','number'],['channel','Canal','select',['internal','email','sms','whatsapp']],['recipient','Destinataire','select',['owner','supervisor','customer']]],'policy-save',v=>({id:v.id,kind:'workflow',version:numeric(v.version),value:{productId:v.productId,validFrom:at(v.validFrom),validTo:v.validToOptional?at(v.validToOptional):null,maxSourceAgeDays:numeric(v.maxSourceAgeDays),rules:[{ruleId:newId(),state:v.state,delayDays:numeric(v.delayDays),channel:v.channel,recipient:v.recipient}]}}));
   form('Catalogue KPI',[...base,['profile','Profil','select',['commercial','supervisor','manager','director']],['label','Indicateur'],['type','Mesure','select',['target','commission','score','lifecycle']],['subjectId','Périmètre'],['productId','Produit']],'policy-save',v=>({id:v.id,kind:'kpi',version:numeric(v.version),value:{profile:v.profile,catalog:[{id:newId(),label:v.label,type:v.type,subjectId:v.subjectId,scope:{productId:v.productId}}]}}));
   form('Catalogue CRM',[...base,['segments','Segments JSON (id, label)'],['taskKinds','Types de tâches JSON (id, label)'],['priorities','Priorités JSON (id, label)']],'policy-save',v=>({id:v.id,kind:'crm-catalogue',version:numeric(v.version),value:{segments:JSON.parse(v.segments),taskKinds:JSON.parse(v.taskKinds),priorities:JSON.parse(v.priorities)}}));
   for(const [kind,label] of [['kyc-checklist','Configuration KYC'],['product-catalogue','Catalogue produits/services'],['support-knowledge','Base de connaissances support']])form(label,[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind,version:numeric(v.version),value:JSON.parse(v.configuration)}));
   for(const [kind,label] of [['portfolio-delegation','Délégation temporaire CRM'],['appointment-catalogue','Agenda terrain'],['document-retention','Gouvernance documentaire']])form(label,[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind,version:numeric(v.version),value:JSON.parse(v.configuration)}));
   for(const [kind,label] of [['staff-review','Rapports et évaluations commerciales'],['discount-policy','Politique de remise']])form(label,[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind,version:numeric(v.version),value:JSON.parse(v.configuration)}));
   for(const [kind,label] of [['organization-assignments','Affectations temporelles'],['contract-recurrence','Échéancier contractuel']])form(label,[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind,version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Raccord organisation et projection',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'organization-projection',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Catalogue de sites et relations',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'relationship-catalogue',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   for(const [kind,label] of [['field-source-report','Rapport Smart Collect'],['score-source-preview','Score de performance source']])form(label,[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind,version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Liaison preuve et évaluation',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'staff-evidence-binding',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   for(const [kind,label] of [['temporal-capacity','Capacité temporelle'],['invoice-source','Source des factures'],['ticket-survey','Enquête après ticket']])form(label,[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind,version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Canaux et résultats des interactions',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'interaction-catalogue',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Revenus récurrents — règle source',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'recurring-revenue',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Organisation matricielle',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'organization-matrix',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   if(state.accessMode==='scoped')form('Importer un lot en brouillon',[['bundle','Lot JSON']],'configuration-bundle-import',v=>({bundle:JSON.parse(v.bundle)}));
   form('Capacités, absences et potentiel',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'capacity-allocation',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Détection de doublons',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'duplicate-detection',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Observation My NAXA',[...base,['source','Source','select',['portfolio','kyc']],['productId','Produit'],['maxAgeMinutes','Ancienneté maximale (minutes)','number']],'policy-save',v=>({id:v.id,kind:'my-naxa-observation',version:numeric(v.version),value:{source:v.source,productId:v.productId,maxAgeMinutes:numeric(v.maxAgeMinutes)}}));
   form('Formule de calcul déclarative',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'formula-studio',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Enrichissement des opportunités',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'opportunity-enrichment',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Estimation fiscale des devis',[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind:'quote-tax',version:numeric(v.version),value:JSON.parse(v.configuration)}));
   form('Restaurer une version en brouillon',[['id','Règle'],['sourceVersion','Version source','number'],['newVersion','Nouvelle version','number'],['reason','Motif']],'policy-restore-draft',v=>({id:v.id,sourceVersion:numeric(v.sourceVersion),newVersion:numeric(v.newVersion),reason:v.reason}));
   form('Règles de qualification',[...base,['weights','Pondérations JSON (10000 au total)'],['bands','Seuils JSON (minBps, segmentId)']],'policy-save',v=>({id:v.id,kind:'crm-qualification',version:numeric(v.version),value:{weights:JSON.parse(v.weights),bands:JSON.parse(v.bands)}}));
   form('Territory Studio',[...base,['territories','Territoires JSON (id, label, owners)']],'policy-save',v=>({id:v.id,kind:'territory-routing',version:numeric(v.version),value:{territories:JSON.parse(v.territories)}}));
   form('Configuration satisfaction et fidélisation',[...base,['productId','Produit'],['scaleMax','Note maximale','number'],['satisfiedAt','Seuil satisfait','number'],['riskAtOrBelow','Seuil de risque inclusif','number'],['maxAgeDays','Fraîcheur maximale (jours)','number'],['catalogueId','Catalogue CRM'],['catalogueVersion','Version catalogue','number'],['kindId','Type de tâche'],['priorityId','Priorité'],['delayDays','Délai du suivi (jours)','number']],'policy-save',v=>({id:v.id,kind:'satisfaction',version:numeric(v.version),value:{productId:v.productId,scaleMax:numeric(v.scaleMax),satisfiedAt:numeric(v.satisfiedAt),riskAtOrBelow:numeric(v.riskAtOrBelow),maxAgeDays:numeric(v.maxAgeDays),followUp:{catalogueId:v.catalogueId,catalogueVersion:numeric(v.catalogueVersion),kindId:v.kindId,priorityId:v.priorityId,delayDays:numeric(v.delayDays)}}}));
   form('Configuration des segments et territoires',[...base,['pairs','Couples segmentId/territoryId (JSON)']],'policy-save',v=>({id:v.id,kind:'classification',version:numeric(v.version),value:{pairs:JSON.parse(v.pairs)}}));
   form('Parcours onboarding',[...base,['productId','Produit'],['title','Titre'],['steps','Étapes id/label/dueMinutes (JSON)']],'policy-save',v=>({id:v.id,kind:'onboarding',version:numeric(v.version),value:{productId:v.productId,title:v.title,steps:JSON.parse(v.steps)}}));
   form('Parcours client et santé',[...base,['productId','Produit'],['steps','Étapes JSON (id, label, delayDays)'],['satisfactionPolicyId','Règle satisfaction'],['satisfactionVersion','Version satisfaction','number'],['onboarding','Poids onboarding (bps)','number'],['satisfaction','Poids satisfaction (bps)','number'],['risk','Seuil risque (bps)','number'],['healthy','Seuil santé (bps)','number'],['offers','Suggestions JSON (productId, minHealthBps, reason)']],'policy-save',v=>({id:v.id,kind:'customer-lifecycle',version:numeric(v.version),value:{productId:v.productId,steps:JSON.parse(v.steps),satisfactionPolicyId:v.satisfactionPolicyId,satisfactionVersion:numeric(v.satisfactionVersion),weights:{onboarding:numeric(v.onboarding),satisfaction:numeric(v.satisfaction)},riskAtOrBelowBps:numeric(v.risk),healthyAtBps:numeric(v.healthy),offers:JSON.parse(v.offers)}}));
   for(const [kind,label] of [['marketing-plan','Plan marketing interne'],['health-enriched','Santé enrichie'],['organization-plan','Organization Studio — plan'],['dashboard-layout','Dashboard Studio']])form(label,[...base,['configuration','Configuration JSON']],'policy-save',v=>({id:v.id,kind,version:numeric(v.version),value:JSON.parse(v.configuration)}));
   for(const p of state.availablePolicies.filter(x=>x.kind==='organization-plan'))form('Prévisualiser le plan organisation — '+p.id,[['asOf','Date UTC','datetime-local']],'organization-plan-preview',v=>({policyId:p.id,version:p.version,asOf:at(v.asOf)}));
   form('Alertes et scénarios de performance',[...base,['paceKind','Source','select',['personal-pace','collective-pace']],['pacePolicyId','Calendrier publié'],['paceVersion','Version calendrier','number'],['steps','Chaîne JSON (actorId, profile, delayHours)'],['low','Hypothèse basse (bps)','number'],['central','Hypothèse centrale (bps)','number'],['high','Hypothèse haute (bps)','number']],'policy-save',v=>({id:v.id,kind:'performance-actions',version:numeric(v.version),value:{paceKind:v.paceKind,pacePolicyId:v.pacePolicyId,paceVersion:numeric(v.paceVersion),steps:JSON.parse(v.steps),scenarioBps:{low:numeric(v.low),central:numeric(v.central),high:numeric(v.high)}}}));
   form('Catalogue KPI planifié',[...base,['profile','Profil','select',['commercial','supervisor','manager','director']],['label','Indicateur'],['type','Mesure','select',['target','commission','score','lifecycle']],['subjectId','Périmètre'],['productId','Produit'],['anchor','Première échéance UTC','datetime-local'],['intervalDays','Intervalle (jours)','number'],['format','Format','select',['pdf','csv']]],'policy-save',v=>({id:v.id,kind:'kpi',version:numeric(v.version),value:{profile:v.profile,catalog:[{id:newId(),label:v.label,type:v.type,subjectId:v.subjectId,scope:{productId:v.productId}}],schedule:{anchor:at(v.anchor),intervalDays:numeric(v.intervalDays),format:v.format}}}));
  }
  if(has('config-approve'))form('Publier une configuration',[['policy','Brouillon','select',state.policies.filter(p=>p.status==='draft').map(p=>[p.id+'|'+p.version,p.id+' v'+p.version])]],'policy-publish',v=>{const [id,version]=v.policy.split('|');return {id,version:Number(version)}});
 }else if(active==='commission'){
  if(state.accessMode==='scoped'&&has('finance-estimate'))form('Déclarer des coûts à examiner',[['commercialId','Commercial'],['productId','Produit'],['currency','Devise'],['periodStart','Début UTC','datetime-local'],['periodEnd','Fin UTC','datetime-local'],['costMinor','Coûts en unités mineures'],['evidenceRef','Référence de la preuve']],'cost-propose',v=>({...v,id:newId(),periodStart:at(v.periodStart),periodEnd:at(v.periodEnd)}));
  list('Déclarations de coûts',state.costDeclarations??[],x=>x.commercialId+' · '+x.productId+' · '+x.costMinor+' '+x.currency+' · '+x.status);
  if(has('finance-approve'))for(const x of (state.costDeclarations??[]).filter(x=>x.status==='pending'))form('Examiner les coûts — '+x.id,[['decision','Décision','select',[['approve','Approuver'],['reject','Refuser']]],['reason','Motif']],'cost-decide',v=>({...v,id:x.id,expectedRevision:x.revision}));
  if(has('finance-estimate'))for(const x of (state.costDeclarations??[]).filter(x=>x.status==='approved'))form('Consulter la marge de référence — '+x.id,[['asOf','Date de référence UTC','datetime-local'],['knownAt','Date de connaissance UTC','datetime-local']],'margin-read',v=>({id:x.id,asOf:at(v.asOf),knownAt:at(v.knownAt)}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='recurring-revenue'))form('Consulter MRR / ARR — '+p.id,[['asOf','Date de référence UTC','datetime-local']],'recurring-revenue-read',v=>({policyId:p.id,version:p.version,asOf:at(v.asOf)}));
  if(state.accessMode==='scoped'&&has('finance-estimate'))for(const x of state.commissions.filter(x=>x.status==='validated'&&!x.pendingAdjustment))form('Rapprocher les paiements — '+x.id,[['asOf','Date UTC','datetime-local'],['knownAt','Date de connaissance UTC','datetime-local']],'commission-reconcile-read',v=>({id:x.id,asOf:at(v.asOf),knownAt:at(v.knownAt)}));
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
  form('Consulter le suivi des formations',[],'coaching-summary',()=>({}));
  list('Parcours affectés',plans,p=>p.title+' · '+p.learnerId+' · '+p.steps.filter(x=>x.status==='approved').length+'/'+p.steps.length+' · '+p.status);
  if(has('coaching-admin'))form('Affecter un parcours',[['learnerId','Apprenant','select',[...new Set((state.eligibleLearners??[]).map(x=>x.actorId))]],['policy','Parcours publié','select',policies('training')],['dueAt','Échéance UTC','datetime-local']],'coaching-assign',v=>({id:newId(),learnerId:v.learnerId,...selectPolicy(v.policy),dueAt:at(v.dueAt)}));
  if(has('coaching-admin')){
   const open=plans.filter(p=>p.status==='active');
   if(open.length){form('Reporter une échéance',[['id','Parcours','select',opt(open,'id','title')],['dueAt','Nouvelle échéance UTC','datetime-local'],['reason','Motif']],'coaching-reschedule',v=>({id:v.id,expectedDueAt:open.find(p=>p.id===v.id).dueAt,dueAt:at(v.dueAt),reason:v.reason}));
   form('Annuler un parcours',[['id','Parcours','select',opt(open,'id','title')],['reason','Motif']],'coaching-cancel',v=>({id:v.id,expectedDueAt:open.find(p=>p.id===v.id).dueAt,reason:v.reason}));}
  }
  for(const [action,label,statuses] of [['coaching-submit','Soumettre une étape',['pending','returned']],['coaching-approve','Valider une étape',['submitted']],['coaching-return','Demander une correction',['submitted']]]){
   if(action!=='coaching-submit'&&!has('coaching-admin'))continue;
   const steps=plans.filter(p=>p.status==='active').flatMap(p=>p.steps.filter(x=>statuses.includes(x.status)).map(x=>[p.id+'|'+x.id,p.title+' · '+x.label]));
   if(steps.length)form(label,[['step','Étape','select',steps],['evidence','Preuve ou commentaire']],action,v=>{const [id,stepId]=v.step.split('|');return {id,stepId,evidence:v.evidence}});
  }
 }else if(active==='cockpit'){
  for(const p of state.availablePolicies.filter(x=>x.kind==='organization-projection'))form('Vérifier organisation et objectifs — '+p.id,[['asOf','Date UTC','datetime-local']],'organization-projection-read',v=>({policyId:p.id,version:p.version,asOf:at(v.asOf)}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='field-source-report'))form('Activités Smart Collect — '+p.id,[['periodStart','Début UTC','datetime-local'],['periodEnd','Fin UTC','datetime-local']],'field-source-read',v=>({policyId:p.id,version:p.version,periodStart:at(v.periodStart),periodEnd:at(v.periodEnd)}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='score-source-preview'))form('Score sur indicateurs — '+p.id,[['asOf','Date UTC','datetime-local']],'score-source-read',v=>({policyId:p.id,version:p.version,asOf:at(v.asOf)}));
  list('Rapports et évaluations',state.staffReviews??[],x=>x.mode+' · '+x.subjectId+' · '+x.periodStart+' · '+x.status+(x.scoreBps===null?'':' · '+x.scoreBps+' / 10000'));
  for(const p of state.availablePolicies.filter(x=>x.kind==='staff-review')){
   const fields=(p.catalogue.mode==='score'?Object.keys(p.catalogue.weights):p.catalogue.metrics).map(k=>['v:'+k,k,'number']);
   const values=v=>Object.fromEntries(fields.map(([k])=>[k.slice(2),numeric(v[k])]));
   form('Soumettre — '+p.id,[['periodStart','Début UTC','datetime-local'],['periodEnd','Fin UTC','datetime-local'],...fields,['evidenceRef','Référence déclarée']],'staff-review-submit',v=>({id:newId(),policyId:p.id,version:p.version,periodStart:at(v.periodStart),periodEnd:at(v.periodEnd),values:values(v),evidenceRef:v.evidenceRef}));
   for(const x of (state.staffReviews??[]).filter(x=>x.policyId===p.id&&x.version===p.version)){
    const b={id:x.id,policyId:p.id,version:p.version,expectedRevision:x.revision};
    if(x.sourceEvidence){const e=x.sourceEvidence;body.append(el('p','Observation source historique — '+e.observedAt+' · '+(e.observation.count??(e.observation.scoreBps+' / 10000'))+' · '+e.sourcePolicyId+' v'+e.sourcePolicyVersion));}
    if(x.status==='submitted'&&!x.sourceEvidence&&has('commercial'))for(const e of (state.staffEvidenceBindings??[]).filter(y=>y.reviewPolicyId===p.id&&y.reviewVersion===p.version))form('Joindre une observation source — '+x.id,[],'staff-review-attach-source',()=>({...b,bindingId:e.id,bindingVersion:e.version}));
    if(x.certification)body.append(el('p','Observation atomique certifiée en référence — '+x.certification.sourceScoreBps+' / 10000 · '+x.certification.certifiedAt));
    if(['submitted','disputed'].includes(x.status)&&x.sourceEvidence?.observation?.consistency==='SERIALIZABLE_SINGLE_TRANSACTION'&&has(p.value?.reviewerProfile??'supervisor','manager','director')&&(state.staffEvidenceBindings??[]).some(y=>y.reviewPolicyId===p.id&&y.reviewVersion===p.version&&y.certificationMode==='atomic-review-required'))form('Certifier l’observation — '+x.id,[['sourceScoreBps','Score source confirmé (bps)'],['reason','Motif de certification']],'staff-review-certify',v=>({...b,sourceScoreBps:v.sourceScoreBps,reason:v.reason}));
    if(['submitted','disputed'].includes(x.status))form('Examiner — '+x.id,[['decision','Décision','select',[['accept','Accepter'],['return','Retourner']]],['reason','Motif']],'staff-review-decide',v=>({...b,...v}));
    if(x.status==='accepted')form('Contester — '+x.id,[['reason','Motif']],'staff-review-dispute',v=>({...b,decision:'dispute',reason:v.reason}));
    if(x.status==='returned')form('Corriger — '+x.id,[...fields,['evidenceRef','Référence déclarée']],'staff-review-resubmit',v=>({...b,values:values(v),evidenceRef:v.evidenceRef}));
   }
  }
  for(const p of state.availablePolicies.filter(x=>x.kind==='dashboard-layout'))form('Tableau configuré — '+p.id,[['asOf','Date UTC','datetime-local']],'dashboard-layout-read',v=>({policyId:p.id,version:p.version,asOf:at(v.asOf)}));
  for(const p of state.availablePolicies.filter(x=>x.kind==='performance-actions')){
   const base={policyId:p.id,version:p.version};
   form('Mes alertes — '+p.id+' v'+p.version,[],'performance-alert-list',()=>({...base,afterId:null}));
   if(p.assignedSteps.includes(0)){
    const fields=[['asOf','Jour de référence UTC','date'],['knownAt','Connaissance UTC','datetime-local']];
    form('Évaluer et enregistrer une alerte — '+p.id,fields,'performance-alert-register',v=>({...base,id:newId(),asOf:v.asOf+'T00:00:00.000Z',knownAt:at(v.knownAt)}));
    form('Scénarios de prévision — '+p.id,fields,'performance-scenarios',v=>({...base,asOf:v.asOf+'T00:00:00.000Z',knownAt:at(v.knownAt)}));
   }
  }
  const profiles={commercial:'Mon cockpit commercial',supervisor:'Cockpit superviseur',manager:'Cockpit responsable commercial',director:'Cockpit directeur commercial'};
  for(const [profile,label] of Object.entries(profiles))if(has(profile)){const options=state.availablePolicies.filter(p=>p.kind==='product-review'&&p.profile===profile).map(p=>[p.id+'|'+p.version,p.id+' · v'+p.version]);if(options.length)form(label,[['policy','Périmètre publié','select',options],['asOf','Date de référence UTC','datetime-local']],'profile-cockpit',v=>({...selectPolicy(v.policy),profile,asOf:at(v.asOf)}))}
  for(const profile of ['supervisor','manager','director'])if(has(profile)){const choices=state.availablePolicies.filter(p=>p.kind==='collective-pace'&&p.profile===profile).map(p=>[p.id+'|'+p.version,p.id+' · v'+p.version]);if(choices.length)form('Rythme et prévision collective — '+profile,[['policy','Calendrier publié','select',choices],['asOf','Jour de référence UTC','date'],['knownAt','Connaissance UTC','datetime-local']],'collective-pace-read',v=>({...selectPolicy(v.policy),profile,asOf:v.asOf+'T00:00:00.000Z',knownAt:at(v.knownAt)}))}
  if(has('commercial')&&policies('personal-pace').length)form('Rythme et prévision personnelle',[['policy','Calendrier publié','select',policies('personal-pace')],['asOf','Jour de référence UTC','date'],['knownAt','Connaissance UTC','datetime-local']],'personal-pace-read',v=>({...selectPolicy(v.policy),asOf:v.asOf+'T00:00:00.000Z',knownAt:at(v.knownAt)}));
  form('Comparer les produits',[['policy','Périmètre publié','select',state.availablePolicies.filter(p=>p.kind==='product-review').map(p=>[p.id+'|'+p.version+'|'+p.profile,p.id+' · '+p.profile])],['asOf','Date de référence UTC','datetime-local']],'product-review',v=>{const [policyId,version,profile]=v.policy.split('|');return {policyId,version:Number(version),profile,asOf:at(v.asOf)}});
  form('Exporter les indicateurs (CSV)',[['policy','Catalogue publié','select',state.availablePolicies.filter(p=>p.kind==='kpi').map(p=>[p.id+'|'+p.version+'|'+p.profile,p.id+' · '+p.profile])],['asOf','Date de référence UTC','datetime-local']],'report-export',v=>{const [policyId,version,profile]=v.policy.split('|');return {policyId,version:Number(version),profile,asOf:at(v.asOf)}});
  form('Exporter les indicateurs (PDF)',[['policy','Catalogue publié','select',state.availablePolicies.filter(p=>p.kind==='kpi').map(p=>[p.id+'|'+p.version+'|'+p.profile,p.id+' · '+p.profile])],['asOf','Date de référence UTC','datetime-local']],'report-pdf',v=>{const [policyId,version,profile]=v.policy.split('|');return {policyId,version:Number(version),profile,asOf:at(v.asOf)}});
  form('Télécharger un rapport planifié',[['policy','Catalogue planifié publié','select',state.availablePolicies.filter(p=>p.kind==='kpi'&&p.schedule).map(p=>[p.id+'|'+p.version+'|'+p.profile,p.id+' · '+p.profile])],['asOf','Échéance exacte UTC','datetime-local']],'report-scheduled',v=>{const [policyId,version,profile]=v.policy.split('|');return {policyId,version:Number(version),profile,asOf:at(v.asOf)}});
  form('Comparer deux dates de reporting',[['policy','Catalogue publié','select',state.availablePolicies.filter(p=>p.kind==='kpi').map(p=>[p.id+'|'+p.version+'|'+p.profile,p.id+' · '+p.profile])],['previousAsOf','Date initiale UTC','datetime-local'],['asOf','Date finale UTC','datetime-local']],'report-compare',v=>{const [policyId,version,profile]=v.policy.split('|');return {policyId,version:Number(version),profile,previousAsOf:at(v.previousAsOf),asOf:at(v.asOf)}});
  form('Charger le cockpit',[['policy','Catalogue publié','select',state.availablePolicies.filter(p=>p.kind==='kpi').map(p=>[p.id+'|'+p.version+'|'+p.profile,p.id+' · '+p.profile])],['asOf','Date de référence UTC','datetime-local']],'cockpit-read',v=>{const [policyId,version,profile]=v.policy.split('|');return {policyId,version:Number(version),profile,asOf:at(v.asOf)}});
 }
 }
 async function reload(){if(locked||busy||pending)return;clearReports();busy=true;refresh.disabled=true;try{const r=await request(null);if(locked)return;if(r.code!==200||r.status!=='OK'){clearReports();state=null;nav.replaceChildren();body.replaceChildren();status.textContent=errors[r.status]??'Service indisponible.';return}state=r;render();status.textContent='Espace actualisé.'}catch{if(!locked){clearReports();state=null;nav.replaceChildren();body.replaceChildren();status.textContent='Service indisponible.'}}finally{busy=false;if(!locked)refresh.disabled=false}}
 async function submit(command){if(locked||busy)return;pending=command;busy=true;refresh.disabled=true;retry.hidden=true;try{const r=await request(command);if(locked)return;
 if(r.code>=500){status.textContent='Réponse non confirmée. Réessayez la même demande.';retry.hidden=false;return}
 pending=null;if(r.code!==200){if(r.code===401||r.code===403){clearReports();state=null;nav.replaceChildren();body.replaceChildren();}status.textContent=errors[r.status]??'Action refusée.';return}
 if(command.action==='tax-quote-preview'){
  body.append(el('h3','Simulation fiscale configurée'),el('p','Base '+r.netMinor+' · Taxes '+r.taxMinor+' · Total '+r.totalMinor+' '+r.currency),el('p','Estimation selon la règle configurée ; ne constitue pas une facture.'));status.textContent='Simulation terminée.';return;
 }
 if(command.action==='pipeline-forecast'){
  body.append(el('h3','Prévision du portefeuille enrichi'));
  if(r.status==='OK'){body.append(el('p','Brut '+r.grossMinor+' · Pondéré '+r.weightedMinor+' '+r.currency+' · '+r.openCount+' ouvertes'));for(const x of r.stages)body.append(el('p',x.stageId+' · '+x.count+' · '+x.weightedMinor));body.append(el('p',(r.consistency==='REPEATABLE_READ_SINGLE_TRANSACTION'?'Lecture native en transaction unique':'Lectures indépendantes')+' ; prévision déclarée, non un revenu confirmé.'),el('p',r.forecastFormula?'Formule publiée : '+r.forecastFormula.id+' v'+r.forecastFormula.version:'Pondération de référence'))}
  else body.append(el('p','Prévision indisponible : '+(r.reason??r.status)));status.textContent='Lecture terminée.';return;
 }
 if(command.action==='formula-simulate'){
  body.append(el('h3','Résultat de simulation'),el('p',r.value+' · '+r.unit),el('p','Entrées déclarées, aucun effet métier.'));status.textContent='Simulation terminée.';return;
 }
 if(command.action==='opportunity-detail-read'){
  if(r.status!=='OK'){body.append(el('p','Prévision indisponible : '+(r.reason??r.status)));status.textContent='Lecture terminée.';return;}
  body.append(el('h3','Opportunité native — '+r.stageId),el('p','Révision '+r.nativeRevision+' · Prévision déclarée, non une vente'));
  if(r.details)body.append(el('p',r.details.amountMinor+' '+r.details.currency+' · '+r.details.expectedCloseAt+' · '+r.details.nextStep+(r.details.stale?' · À actualiser':'')),el('p','Pondéré : '+(r.weightedMinor??'Non disponible')),el('p',r.forecastFormula?'Formule publiée : '+r.forecastFormula.id+' v'+r.forecastFormula.version:'Pondération de référence'));
  form('Actualiser les détails commerciaux',[['amountMinor','Montant en unités mineures'],['expectedCloseAt','Clôture prévue UTC','datetime-local'],['nextStep','Prochaine action'],['lossReasonOptional','Motif de perte (facultatif)']],'opportunity-detail-save',v=>({...command.data,expectedRevision:r.detailRevision,expectedNativeRevision:r.nativeRevision,amountMinor:v.amountMinor,expectedCloseAt:at(v.expectedCloseAt),nextStep:v.nextStep,lossReason:v.lossReasonOptional||null}));
  status.textContent='Étape issue du pipeline natif.';return;
 }
 if(command.action==='field-source-read'||command.action==='score-source-read'){
  body.append(el('h3',command.action==='field-source-read'?'Activités déclarées acceptées':'Aperçu du score source'));
  if(r.status!=='OK')body.append(el('p','Données indisponibles ou accès non autorisé.'));
  else if(command.action==='field-source-read')body.append(el('p',r.count+' déclarations acceptées · '+r.formId+' v'+r.formVersion));
  else{body.append(el('p',r.scoreBps+' / 10000 · '+(r.consistency==='SERIALIZABLE_SINGLE_TRANSACTION'?'Transaction unique':'Aperçus indépendants')));for(const x of r.items)body.append(el('p',x.metricId+' · '+x.normalizedBps+' / 10000 · '+x.sourcePolicyId+' v'+x.sourcePolicyVersion))}
  status.textContent='Lecture de référence, aucune décision automatique.';return;
 }
 if(command.action==='crm-export'){
  const view=el('section');view.append(el('h3','Export portefeuille'),el('p',r.count+' fiches autorisées'));
  const field=el('textarea');field.readOnly=true;field.value=r.csv;field.rows=6;view.append(field);body.append(view);
  if(r.nextAfterId)form('Exporter la page suivante',[],'crm-export',()=>({afterId:r.nextAfterId,limit:100}));
  status.textContent='Export prêt à copier.';return;
 }
 if(command.action==='policy-preview'){
  body.append(el('h3','Aperçu des modifications — sans simulation des effets'));
  for(const x of r.changes??[])body.append(el('p',x.key+' : '+JSON.stringify(x.before)+' → '+JSON.stringify(x.after)));
  status.textContent='Aucune publication effectuée.';return;
 }
 if(command.action==='knowledge-search'){
  body.append(el('h3','Base de connaissances'));
  for(const x of r.articles??[])body.append(el('h4',x.title),el('p',x.body));
  status.textContent='Recherche terminée.';return;
 }
 if(command.action==='marketing-audience'){
  body.append(el('h3','Audience interne autorisée'));
  for(const x of r.parties??[]){body.append(el('p',x.name+(x.staged?' · Suivi préparé':'')));if(!x.staged)form('Préparer le suivi — '+x.name,[],'marketing-stage',()=>({id:newId(),partyId:x.id,policyId:command.data.policyId,version:command.data.version}));}
  const pending=(r.parties??[]).filter(x=>!x.staged).map(x=>x.id);if(state.accessMode==='scoped'&&pending.length)form('Préparer les '+pending.length+' suivis de cette page',[],'marketing-stage-batch',()=>({policyId:command.data.policyId,version:command.data.version,partyIds:pending}));
  if(r.nextAfterId)form('Suite de l’audience',[],'marketing-audience',()=>({...command.data,afterId:r.nextAfterId}));
  status.textContent='Aucune communication envoyée.';return;
 }
 if(command.action==='dashboard-layout-read'){
  for(const section of r.sections??[]){body.append(el('h3',section.label));for(const m of section.rows)body.append(el('p',m.label+' · '+describeMetric(m)))}
  status.textContent='Tableau configuré selon vos droits.';return;
 }
 if(command.action==='organization-projection-read'){
  body.append(el('h3','Concordance organisation et projection'));
  if(r.status==='OK')body.append(el('p',r.units+' unités · '+r.commercials+' commerciaux · Réalisé '+r.actual+' / Objectif '+r.target+' · '+r.coverageId));
  else body.append(el('p','Concordance non démontrée : '+(r.reason??r.status)));
  status.textContent='Contrôle sans modification des droits.';return;
 }
 if(command.action==='organization-active-read'){
  body.append(el('h3','Affectations configurées'));for(const x of r.assignments??[])body.append(el('p',x.actorId+' · '+x.profile+' · '+x.unitId+' · '+x.start));
  status.textContent='Affectations avec contrôle des rôles actuels.';return;
 }
 if(command.action==='organization-plan-preview'){
  body.append(el('h3','Plan organisationnel — sans attribution de droits'));
  for(const n of r.nodes??[])body.append(el('p',n.label+' · '+(n.parentId??'Racine')));
  for(const d of r.delegations??[])body.append(el('p',d.fromActor+' → '+d.toActor+' · '+d.unitId));
  status.textContent='Plan uniquement.';return;
 }
 if(['organization-matrix-read','contract-revenue-read','marketing-metrics','configuration-bundle-export'].includes(command.action)){
  body.append(el('h3',{'organization-matrix-read':'Organisation matricielle','contract-revenue-read':'Échéances contractuelles prévisionnelles','marketing-metrics':'Activités marketing internes','configuration-bundle-export':'Lot de configuration'}[command.action]));
  if(r.status==='OK')body.append(el('pre',JSON.stringify(r.bundle??r,null,2)));else body.append(el('p','Données indisponibles.'));
  status.textContent='Lecture terminée.';return;
 }
 if(command.action==='matrix-capacity-simulate'||command.action==='recurring-revenue-read'){
  body.append(el('h3',command.action==='matrix-capacity-simulate'?'Simulation matricielle':'Revenus récurrents'));
  if(r.status!=='OK')body.append(el('p','Données indisponibles ou non autorisées.'));
  else if(command.action==='matrix-capacity-simulate'){for(const x of r.units)body.append(el('p',x.unitId+' · '+x.target));body.append(el('p','Total '+r.total+' — simulation, aucun objectif publié.'))}
  else body.append(el('p','ARR : '+r.arrMinor+' '+r.currency),el('p','MRR : '+r.mrrMinorFloor+' + '+r.mrrRemainderTwelfths+'/12 unité mineure'),el('p',r.subscriptionCount+' abonnements · source '+r.observedAt+' · hors facturation et encaissement.'));
  status.textContent='Lecture terminée.';return;
 }
 if(['temporal-actuals-read','temporal-capacity-simulate','invoice-source-read','kyc-source-recheck'].includes(command.action)){
  body.append(el('h3',{'temporal-actuals-read':'Réalisations par affectation','temporal-capacity-simulate':'Ventilation temporelle','invoice-source-read':'Factures observées','kyc-source-recheck':'Vérification KYC actuelle'}[command.action]));
  if(r.status==='OK')body.append(el('pre',JSON.stringify(r,null,2)));else body.append(el('p',r.status==='EXPIRED'?'Attestation expirée.':'Source indisponible ou non concordante.'));
  status.textContent='Contrôle terminé.';return;
 }
 if(command.action==='interaction-timeline'){
  body.append(el('h3','Interactions déclarées'));for(const x of r.items??[])body.append(el('p',x.occurredAt+' · '+x.channelId+' · '+x.outcomeId+' · '+x.summary));
  if(r.nextAfterId)form('Page suivante',[],'interaction-timeline',()=>({...command.data,afterId:r.nextAfterId}));status.textContent='Lecture terminée.';return;
 }
 if(command.action==='commission-reconcile-read'){
  body.append(el('h3','Rapprochement de commission'));if(r.status==='OK')body.append(el('p','Validé '+r.validatedMinor+' · payé '+r.paidMinor+' · écart '+r.differenceMinor+' '+r.currency));else body.append(el('p','Source de paiement indisponible ou non autorisée.'));status.textContent='Lecture terminée.';return;
 }
 if(command.action==='capacity-objective-draft'||command.action==='margin-read'){
  body.append(el('h3',command.action==='capacity-objective-draft'?'Plan candidat pour le Studio des objectifs':'Marge de référence'));
  if(r.status==='OK'){body.append(el('pre',JSON.stringify(command.action==='capacity-objective-draft'?r.plan:r,null,2)));if(command.action==='capacity-objective-draft')body.append(el('p','Copier le plan dans le Studio des objectifs pour validation du périmètre, simulation et approbation.'))}
  else body.append(el('p','Données indisponibles.'));status.textContent='Lecture terminée.';return;
 }
 if(command.action==='capacity-simulate'){
  body.append(el('h3','Simulation de capacité — '+r.total));
  for(const x of r.rows??[])body.append(el('p',x.actorId+' · '+x.availableMinutes+' min disponibles · potentiel '+x.potentialBps+' / 10000 · objectif '+x.target));
  status.textContent='Simulation terminée ; aucun objectif publié.';return;
 }
 if(command.action==='duplicate-candidates'){
  body.append(el('h3','Doublons potentiels — examen manuel'));
  for(const x of r.items??[])body.append(el('p',x.name+' · '+x.scoreBps+' / 10000 · '+x.reasons.join(', ')));
  if(r.nextAfterId)form('Page suivante',[],'duplicate-candidates',()=>({...command.data,afterId:r.nextAfterId}));
  status.textContent='Recherche terminée.';return;
 }
 if(command.action==='my-naxa-portfolio-read'||command.action==='my-naxa-kyc-read'){
  body.append(el('h3','Observation My NAXA'));
  if(r.status!=='OK')body.append(el('p','Données indisponibles ou accès non autorisé.'));
  else if(r.source==='portfolio')body.append(el('p',r.lifecycle+' · échéance '+(r.paidUntil??'Non renseignée')),el('p','Observation du portefeuille, non une facture.'));
  else body.append(el('p',r.statusCode+' · dossier v'+r.revision),el('p',r.missingCount+' manquants · '+r.uncheckedCount+' non contrôlés sur '+r.requiredCount),el('p','État du dossier, non une attestation.'));
  if(r.status==='OK')body.append(el('p','Source au '+r.observedAt+' · règle '+r.policyId+' v'+r.version));
  status.textContent='Lecture terminée.';return;
 }
 if(command.action==='health-enriched-read'||command.action==='integration-prospect-check'||command.action==='decision-brief'){
  body.append(el('h3',command.action==='health-enriched-read'?'Santé enrichie':command.action==='integration-prospect-check'?'Source prospect':'Aide à la décision (règles)'));
  if(r.status!=='OK')body.append(el('p','Données indisponibles.'));
  else if(command.action==='health-enriched-read')body.append(el('p',r.scoreBps+' / 10000 · '+r.signal+' · '+r.references.lifecycleState));
  else if(command.action==='integration-prospect-check')body.append(el('p',r.prospectId+' · '+r.sourceEventId+' · '+r.checkedAt));
  else for(const x of r.items??[])body.append(el('p',x.action+' · '+x.references.join(', ')));
  status.textContent='Lecture terminée.';return;
 }
 if(command.action==='health-read'){
  body.append(el('h3','Santé client'));
  if(r.status==='OK'){body.append(el('p',r.scoreBps+' / 10000 · '+r.signal),el('p','Intégration : '+r.components.onboardingBps+' · Satisfaction : '+r.components.satisfactionBps));for(const x of r.suggestions)body.append(el('p',x.productId+' · '+x.reason+' — éligibilité achat à vérifier'));}
  else body.append(el('p','Données insuffisantes : '+(r.missing??[]).join(', ')));
  status.textContent='Analyse selon les données disponibles.';return;
 }
 if(command.action==='performance-alert-list'){
  body.append(el('h3','Alertes autorisées'));
  for(const x of r.alerts??[]){
   body.append(el('p',x.id+' · '+x.status+' · '+x.observation.alert+' · '+x.dueAt));
   if(x.status==='completed')continue;
   const base={id:x.id,policyId:x.policyId,version:x.version,expectedRevision:x.revision};
   if(x.status==='open')form('Acquitter — '+x.id,[['reason','Motif']],'performance-alert-update',v=>({...base,decision:'acknowledge',reason:v.reason,plan:null}));
   if(['acknowledged','planned'].includes(x.status))form('Plan correctif — '+x.id,[['description','Action'],['dueAt','Échéance UTC','datetime-local'],['reason','Motif']],'performance-alert-update',v=>({...base,decision:'plan',reason:v.reason,plan:{description:v.description,dueAt:at(v.dueAt)}}));
   if(x.status==='planned')form('Clôturer — '+x.id,[['reason','Bilan']],'performance-alert-update',v=>({...base,decision:'complete',reason:v.reason,plan:null}));
   if(x.canEscalate)form('Escalader — '+x.id,[['reason','Motif']],'performance-alert-update',v=>({...base,decision:'escalate',reason:v.reason,plan:null}));
  }
  if(r.nextAfterId)form('Alertes suivantes',[],'performance-alert-list',()=>({...command.data,afterId:r.nextAfterId}));
  status.textContent='Alertes selon vos droits.';return;
 }
 if(command.action==='performance-scenarios'){
  body.append(el('h3','Scénarios de performance'));
  if(r.status==='OK')for(const [k,x] of Object.entries(r.scenarios))body.append(el('p',({low:'Bas',central:'Central',high:'Haut'})[k]+' : '+x.numerator+' / '+x.denominator));
  else body.append(el('p','Données indisponibles.'));
  body.append(el('p','Hypothèses configurées, sans confiance statistique estimée.'));status.textContent='Scénarios disponibles.';return;
 }
 if(command.action==='performance-alert-register'&&r.status==='NO_ALERT'){status.textContent='Aucune alerte selon le seuil publié.';return;}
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
 if(command.action==='personal-pace-read'||command.action==='collective-pace-read'){
  const view=el('section');view.append(el('h3',command.action==='collective-pace-read'?'Rythme commercial collectif':'Rythme commercial personnel'));
  const ratio=r=>r?r.numerator+' / '+r.denominator:'Non disponible';
  if(r.status==='OK'){view.append(el('p','Réalisé '+r.actual+' · Objectif '+r.target+' · '+r.metric),el('p','Jours ouvrés écoulés : '+r.elapsedWorkingDays+' · Restants : '+r.remainingWorkingDays),el('p','Rythme actuel : '+ratio(r.currentDailyPace)),el('p','Rythme requis : '+ratio(r.requiredDailyPace)),el('p','Estimation linéaire : '+ratio(r.linearForecast)),el('p',({BELOW_CONFIGURED_BASELINE:'Alerte : estimation sous le seuil configuré',NO_THRESHOLD_ALERT:'Pas d’alerte de seuil',CLOSED_BELOW_TARGET:'Période terminée sous objectif',CLOSED_MET:'Objectif atteint',INSUFFICIENT_ELAPSED_DAYS:'Pas assez de jours écoulés'})[r.alert]),el('p','Estimation indicative, confiance non estimée. Calendrier UTC.'))}else view.append(el('p','Données ou configuration indisponibles.'));
  body.append(view);status.textContent='Rythme selon les données attestées.';return;
 }
 if(command.action==='profile-cockpit'){
  const view=el('section'),titles={commercial:'Performance individuelle',supervisor:'Performance de mon équipe',manager:'Performance des unités',director:'Pilotage stratégique'};view.append(el('h3',titles[r.profile]??'Cockpit'),el('p','Référence UTC : '+r.asOf));
  const progress=(parent,label,p)=>{parent.append(el('h4',label),el('p','Réalisé : '+p.actual+' · Objectif : '+p.target+' · Reste : '+p.remaining));if(p.achievementBps!==null)parent.append(el('p','Atteinte : '+(BigInt(p.achievementBps)/100n)+' ,'+String(BigInt(p.achievementBps)%100n).padStart(2,'0')+' %'))};
  for(const p of r.rows){const group=el('section');group.append(el('h4',p.productId));if(p.status==='OK'){progress(group,p.metric+' · '+p.currency,p.detail.progress);group.append(el('p','Période : '+p.periodStart+' — '+p.periodEnd));if(p.detail.own)progress(group,'Performance personnelle',p.detail.own);for(const m of p.detail.members)progress(group,'Commercial '+m.id,m);for(const u of p.detail.units)progress(group,'Unité '+u.id,u)}else group.append(el('p',p.status));view.append(group)}
  view.append(el('p',r.comparable?'Périmètres comparables, lectures indépendantes.':'Périmètres non comparables, aucun total calculé.'));body.append(view);status.textContent='Cockpit actualisé selon vos droits.';return;
 }
 if(command.action==='product-review'){const view=el('section');const titles={commercial:'Mon portefeuille produit',supervisor:'Pilotage de mon équipe',manager:'Pilotage des unités',director:'Pilotage stratégique'};view.append(el('h3',titles[r.profile]??'Performance produit'));for(const p of r.rows??[]){view.append(el('h4',p.productId));view.append(el('p',p.status==='OK'?p.actual+' / '+p.target+' · '+p.metric+' · '+p.currency:p.status));if(p.status==='OK'&&p.scope==='COLLECTIVE'&&p.personal)view.append(el('p','Performance personnelle : '+p.personal.actual+' / '+p.personal.target));for(const x of p.children??[])view.append(el('p',x.id+' : '+x.actual+' / '+x.target))}view.append(el('p',r.comparable?'Périmètres de comparaison compatibles.':'Périmètres non directement comparables.'));body.append(view);status.textContent='Performance produit selon les droits et les données.';return}
 if(command.action==='coaching-summary'){const view=el('section');view.append(el('h3','Suivi des formations'),el('p',r.counts.active+' actifs · '+r.counts.overdue+' en retard · '+r.counts.completed+' terminés · '+r.counts.cancelled+' annulés'));for(const p of r.plans)view.append(el('p',p.title+' · '+p.approved+'/'+p.total+(p.overdue?' · Échéance dépassée':'')));body.append(view);status.textContent='Suivi disponible.';return}
 if(command.action==='report-compare'){clearReports();const view=el('section');view.append(el('h3','Évolution des indicateurs'));for(const p of r.rows)view.append(el('p',p.label+' : '+p.previous+' → '+p.current+' · '+(p.delta?p.delta.value+' '+p.delta.unit:'Non comparable')));const url=URL.createObjectURL(new Blob([r.csv],{type:'text/csv;charset=utf-8'})),a=el('a','Télécharger la comparaison CSV');reportUrls.add(url);a.href=url;a.download='naxa360-comparaison.csv';view.append(a);body.append(view);status.textContent='Comparaison de lectures indépendantes.';return}
 if(command.action==='report-pdf'||(command.action==='report-scheduled'&&r.format==='application/pdf')){clearReports();const bytes=Uint8Array.from(atob(r.base64),x=>x.charCodeAt(0));if(r.format!=='application/pdf'||new TextDecoder().decode(bytes.subarray(0,8))!=='%PDF-1.4'){status.textContent='Rapport PDF invalide.';return}const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=el('a','Télécharger le rapport PDF');reportUrls.add(url);a.href=url;a.download='naxa360-report.pdf';body.append(a);status.textContent='Rapport '+(r.status==='PARTIAL'?'partiel':'disponible')+' · '+r.rowCount+' indicateur(s).';return}
 if(command.action==='report-export'||(command.action==='report-scheduled'&&typeof r.csv==='string')){clearReports();const blob=new Blob([r.csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=el('a','Télécharger le rapport CSV');reportUrls.add(url);a.href=url;a.download='naxa360-report.csv';a.addEventListener('click',()=>setTimeout(()=>URL.revokeObjectURL(url),1000),{once:true});body.append(a);status.textContent='Rapport '+(r.status==='PARTIAL'?'partiel':'disponible')+' · '+r.rowCount+' indicateur(s).';return}
 if(command.action==='party-timeline'){const view=el('section');view.append(el('h3',r.party.name));for(const a of r.aliases)view.append(el('p','Fiche associée : '+a.name));for(const c of r.contacts)view.append(el('p',c.name));for(const n of r.notes)view.append(el('p',n.at+' · '+n.note));for(const x of r.sites??[])view.append(el('p',x.label+' · '+x.address));for(const x of r.relations??[])view.append(el('p',x.kindId+' · '+x.partyId+' → '+x.relatedPartyId));for(const e of r.crmEvents??[])view.append(el('p',e.at+' · '+e.type+' · '+e.id+(e.status?' · '+e.status:'')+(e.channelId?' · '+e.channelId+' · '+e.outcomeId+' · interaction déclarée':'')));body.append(view);status.textContent='Fiche 360 disponible.';return}
 if(command.action==='cockpit-read'){const view=el('section');for(const row of r.rows??[])view.append(el('p',row.label+' : '+describeMetric(row)));body.append(view);status.textContent='Indicateurs disponibles selon les droits et les données.';return}
 busy=false;await reload();if(!locked&&state)status.textContent='Action enregistrée.';
 }catch{if(!locked){status.textContent='Réponse non confirmée. Réessayez la même demande.';retry.hidden=false}}finally{busy=false;if(!locked)refresh.disabled=!!pending}}
 refresh.onclick=()=>void reload();retry.onclick=()=>{if(pending)void submit(pending)};
 return {reload,lock(){clearReports();locked=true;state=null;pending=null;root.replaceChildren(el('p','Session verrouillée.'))}};
}
