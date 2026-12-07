// Vertical prospect panel: only accepted local submissions offered; server revalidates ownership.
import {mountPipeline,createPipelineTransport} from './pipeline-panel.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
export function createProspectTransport({tenantId,getToken,fetcher=(...args)=>window.fetch(...args)}){
 if(!id(tenantId)||typeof getToken!=='function')throw Error('INVALID_CONTEXT');
 return async (path,body=null)=>{
  if(!/^\/(?:[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}(?:\/opportunities)?)?$/.test(path))throw Error('INVALID_PATH');
  const token=await getToken();if(typeof token!=='string'||!token||/[\s,]/.test(token))throw Error('SESSION_REQUIRED');
  const r=await fetcher('/v1/tenants/'+encodeURIComponent(tenantId)+'/crm/prospects'+(path==='/'?'':path),{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(![200,201,401,403,409,422].includes(r.status))throw Error('UNCONFIRMED');
  return {code:r.status,...await r.json()};
 };
}
export function mountProspectPanel(root,{queue,tenantId,getToken,request=createProspectTransport({tenantId,getToken}),pipelineTransport=id=>createPipelineTransport({tenantId,opportunityId:id,getToken}),newId=()=>crypto.randomUUID()}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const status=el('p');status.setAttribute('role','status');status.id='prospect-status';
 const selector=el('select'),label=el('label','Activité synchronisée');selector.id='source-event';label.htmlFor=selector.id;
 const refresh=el('button','Actualiser les activités'),convert=el('button','Créer le prospect'),create=el('button','Créer une opportunité'),retry=el('button','Réessayer la création');
 for(const x of [refresh,convert,create,retry])x.type='button';
 const detail=el('p'),list=el('ul'),pipeline=el('section');pipeline.setAttribute('aria-label','Dossier commercial');
 root.replaceChildren(el('h1','Prospection commerciale'),el('p','Sélectionnez une activité synchronisée. La création d’une opportunité ne confirme aucun paiement.'),label,selector,refresh,convert,detail,create,retry,list,status,pipeline);
 let busy=false,locked=false,prospect=null,pending=null,child=null;
 function controls(){refresh.disabled=selector.disabled=convert.disabled=busy||!!pending;convert.disabled||=!selector.value;create.disabled=busy||!!pending||!prospect;retry.hidden=!pending;retry.disabled=busy||!pending;}
 function clear(){child?.lock();child=null;pipeline.replaceChildren();prospect=null;detail.textContent='';list.replaceChildren();}
 async function run(fn){if(locked||busy)return;busy=true;controls();try{await fn()}catch{if(!locked)status.textContent=pending?'Réponse non confirmée. Réessayez la création.':'Service indisponible.'}finally{busy=false;if(!locked)controls()}}
 async function loadSources(){const rows=await queue.list();if(locked)return;selector.replaceChildren(...rows.filter(x=>x.state==='acknowledged'&&id(x.event.eventId)&&x.event.tenantId===tenantId).map(x=>{const o=el('option',x.event.eventId);o.value=x.event.eventId;return o}));status.textContent='Activités actualisées.'}
 async function loadProspect(){const r=await request('/'+prospect.id);if(locked)return false;if(r.code!==200||r.status!=='OK'){clear();status.textContent='Dossier indisponible.';return false}prospect=r.prospect;detail.textContent='Prospect : '+prospect.label;list.replaceChildren(...r.opportunities.map(o=>{const item=el('li'),open=el('button','Ouvrir '+o.stageId+' · '+o.id);open.type='button';open.addEventListener('click',()=>void run(()=>openPipeline(o.id)));item.append(open);return item}));return true}
 async function openPipeline(id){child?.lock();pipeline.replaceChildren();child=mountPipeline(pipeline,{request:pipelineTransport(id),newId});await child.reload()}
 async function createOpportunity(){const r=await request('/'+prospect.id+'/opportunities',pending);if(locked)return;
  if([200,201].includes(r.code)&&r.status==='RECORDED'&&id(r.opportunityId)){pending=null;if(await loadProspect()){await openPipeline(r.opportunityId);if(!locked)status.textContent='Opportunité enregistrée.'}return}
  if([401,403,409,422].includes(r.code)){pending=null;status.textContent='Création refusée : '+r.status;if([401,403].includes(r.code))clear();return}
  throw Error('UNCONFIRMED')
 }
 refresh.addEventListener('click',()=>void run(loadSources));selector.addEventListener('change',controls);
 convert.addEventListener('click',()=>void run(async()=>{clear();const r=await request('/',{eventId:selector.value});if(locked)return;if([200,201].includes(r.code)&&r.status==='RECORDED'&&id(r.prospect?.id)){prospect=r.prospect;if(await loadProspect())status.textContent='Prospect enregistré.'}else status.textContent='Conversion refusée : '+r.status}));
 create.addEventListener('click',()=>{if(!prospect||pending||busy||locked)return;pending={requestId:newId()};void run(createOpportunity)});retry.addEventListener('click',()=>void run(createOpportunity));controls();
 return {reload:()=>run(loadSources),lock(){locked=true;child?.lock();queue.lock();pending=null;clear();root.replaceChildren(el('p','Session verrouillée.'));}};
}
