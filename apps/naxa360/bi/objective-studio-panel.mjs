// Studio de référence : affichage de l'état serveur, jamais de publication locale.
export function createObjectiveStudioTransport({tenantId,rootId,productId,asOf,getToken,fetcher=(...a)=>window.fetch(...a)}){
 const path='/v1/tenants/'+encodeURIComponent(tenantId)+'/performance/objective-studio/'+encodeURIComponent(rootId)+'/'+encodeURIComponent(productId)+'?asOf='+encodeURIComponent(asOf);
 return async command=>{const token=await getToken();if(typeof token!=='string'||!token||/[\s,]/.test(token))throw Error('SESSION_REQUIRED');
 const r=await fetcher(path,{method:command?'POST':'GET',headers:{authorization:'Bearer '+token,...(command?{'content-type':'application/json'}:{})},...(command?{body:JSON.stringify(command)}:{}),cache:'no-store',credentials:'same-origin',redirect:'error'});return {code:r.status,...await r.json()};};
}
const labels={FORBIDDEN:'Accès non autorisé.',SELF_APPROVAL:'Une autre personne doit approuver ce brouillon.',STALE_REVISION:'Le brouillon a changé. Actualisez avant de continuer.',SIMULATION_REQUIRED:'Simulez cette révision avant publication.',ALLOCATION_MISMATCH:'La répartition des objectifs est déséquilibrée.',PUBLICATION_CONFLICT:'Conflit avec une politique publiée.',PERIOD_CLOSED:'Période clôturée.',COHORT_CHANGED:'Le périmètre a changé.',NOT_CONFIGURED:'Période non configurée.'};
export function mountObjectiveStudio(root,{request}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const status=el('p'),refresh=el('button','Actualiser'),body=el('section');status.setAttribute('role','status');refresh.type='button';
 root.replaceChildren(el('h1','Studio des objectifs'),refresh,status,body);
 let locked=false,busy=false,state=null;
 async function reload(){if(locked||busy)return;busy=true;refresh.disabled=true;body.replaceChildren();state=null;status.textContent='Chargement…';
 try{const r=await request(null);if(locked)return;if(r.code!==200||r.status!=='OK'){status.textContent=labels[r.status]??'Service indisponible.';return}state=r;render();status.textContent='Révision '+r.revision+' chargée.'}
 catch{if(!locked)status.textContent='Service indisponible.'}finally{busy=false;if(!locked)refresh.disabled=false}}
 function render(){body.replaceChildren();const r=state;if(!r)return;
 body.append(el('p',r.closed?'Période clôturée':r.published?'Objectifs publiés':r.simulated?'Révision simulée':'Brouillon'));
 const table=el('table'),head=el('tr');for(const name of ['Périmètre','Objectif','Priorité']){const th=el('th',name);th.scope='col';head.append(th)}const thead=el('thead');thead.append(head);table.append(thead);const tb=el('tbody'),inputs=[];
 for(const row of r.roster){const prior=r.plan?.find(x=>x.kind===row.kind&&x.id===row.id),tr=el('tr'),th=el('th',(row.kind==='unit'?'Équipe : ':'Individuel : ')+row.id);th.scope='row';tr.append(th);const cells=[];
 for(const key of ['target','priority']){const td=el('td'),input=el('input');input.type='number';input.min='0';input.step='1';input.required=true;input.value=prior?String(prior[key]):'';input.setAttribute('aria-label',(key==='target'?'Objectif ':'Priorité ')+row.kind+' '+row.id);input.disabled=r.closed||r.published||!r.capabilities.includes('author');td.append(input);tr.append(td);cells.push(input)}
 inputs.push({row,cells});tb.append(tr)}
 table.append(tb);const wrap=el('div');wrap.style.overflowX='auto';wrap.append(table);body.append(wrap);
 if(!r.closed&&!r.published&&r.capabilities.includes('author')){
  const label=el('label','Plan JSON issu de la simulation'),field=el('textarea'),apply=el('button','Charger le plan candidat');apply.type='button';field.maxLength=262144;label.append(field);body.append(label,apply);
  apply.addEventListener('click',()=>{if(locked||busy||state!==r)return;try{
   const plan=JSON.parse(field.value),keys=new Set(),priorities=new Set();
   if(!Array.isArray(plan)||plan.length!==inputs.length||!plan.every(x=>x&&Object.keys(x).length===4&&['unit','personal'].includes(x.kind)&&typeof x.id==='string'&&Number.isSafeInteger(x.target)&&x.target>=0&&Number.isSafeInteger(x.priority)&&x.priority>=0&&!keys.has(x.kind+':'+x.id)&&!priorities.has(x.priority)&&(keys.add(x.kind+':'+x.id),priorities.add(x.priority),true)))throw Error('INVALID_PLAN');
   if(!inputs.every(x=>keys.has(x.row.kind+':'+x.row.id)))throw Error('INVALID_PLAN');
   for(const x of inputs){const row=plan.find(y=>y.kind===x.row.kind&&y.id===x.row.id);x.cells[0].value=String(row.target);x.cells[1].value=String(row.priority)}
   status.textContent='Plan chargé. Enregistrez puis simulez avant publication.';
  }catch{status.textContent='Plan incompatible avec le périmètre courant.'}});
 }
 const actions=el('div'),buttons=[];
 function add(action,label,allowed){const b=el('button',label);b.type='button';b.disabled=!allowed;b.addEventListener('click',()=>void submit(action));buttons.push(b);actions.append(b)}
 add('save','Enregistrer le brouillon',!r.closed&&!r.published&&r.capabilities.includes('author'));
 add('simulate','Simuler la révision',!r.closed&&!r.published&&r.revision>0&&r.capabilities.includes('author'));
 add('publish','Publier les objectifs',!r.closed&&!r.published&&r.simulated&&!r.ownDraft&&r.capabilities.includes('approve'));
 add('close','Clôturer la période',!r.closed&&r.published&&r.capabilities.includes('close'));
 body.append(actions);
 async function submit(action){if(locked||busy||!state)return;let plan=null;
 if(action==='save'){if(inputs.some(x=>x.cells.some(i=>i.value.trim()===''||!Number.isSafeInteger(Number(i.value))||Number(i.value)<0))){status.textContent='Renseignez tous les objectifs et priorités.';return}plan=inputs.map(({row,cells})=>({...row,target:Number(cells[0].value),priority:Number(cells[1].value)}))}
 busy=true;refresh.disabled=true;buttons.forEach(b=>b.disabled=true);
 try{const result=await request({action,expectedRevision:r.revision,plan});if(locked)return;status.textContent=result.code===200?'Action enregistrée.':labels[result.status]??'Action refusée.';}
 catch{if(!locked)status.textContent='Réponse non confirmée. Actualisez avant toute nouvelle action.'}
 finally{busy=false;if(!locked){refresh.disabled=false;body.replaceChildren();state=null;}}
 }
 }
 refresh.addEventListener('click',()=>void reload());return {reload,lock(){locked=true;state=null;root.replaceChildren(el('p','Session verrouillée.'));}};
}
