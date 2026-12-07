// Reference pipeline panel. Session and opportunity selected by trusted host.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
export function createPipelineTransport({tenantId,opportunityId,getToken,fetcher=(...args)=>window.fetch(...args)}){
 if(!id(tenantId)||!id(opportunityId)||typeof getToken!=='function')throw Error('INVALID_PIPELINE_CONTEXT');
 return async (body=null)=>{
  const token=await getToken();if(typeof token!=='string'||!token||/[\s,]/.test(token))throw Error('SESSION_REQUIRED');
  const r=await fetcher('/v1/tenants/'+encodeURIComponent(tenantId)+'/crm/opportunities/'+encodeURIComponent(opportunityId),{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(![200,201,401,403,409,422].includes(r.status))throw Error('TRANSPORT_UNCONFIRMED');
  return {code:r.status,...await r.json()};
 };
}
export function mountPipeline(root,{request,newId=()=>crypto.randomUUID()}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const status=el('p');status.setAttribute('role','status');
 const details=el('p'),refresh=el('button','Actualiser'),stage=el('select'),reason=el('textarea'),submit=el('button','Appliquer la transition'),retry=el('button','Réessayer la même demande');
 refresh.type=retry.type='button';submit.type='submit';stage.id='pipeline-stage';reason.id='pipeline-reason';reason.maxLength=500;
 const form=el('form'),sl=el('label','Nouvelle étape'),rl=el('label','Motif');sl.htmlFor=stage.id;rl.htmlFor=reason.id;stage.required=true;form.append(sl,stage,rl,reason,submit);
 root.replaceChildren(el('h1','Pipeline commercial'),el('p','Une opportunité gagnée ne confirme pas un paiement.'),details,refresh,form,retry,status);
 let locked=false,busy=false,current=null,pending=null,choices=[];
 function controls(){refresh.disabled=busy||!!pending;stage.disabled=reason.disabled=submit.disabled=busy||!!pending||!current||!choices.length;retry.hidden=!pending;retry.disabled=busy||!pending;}
 function clear(){current=null;choices=[];details.textContent='';stage.replaceChildren();}
 function render(r){current=r.opportunity;choices=r.transitions;details.textContent='Étape : '+current.stageId+' · Révision '+current.revision;stage.replaceChildren(...choices.map(x=>{const o=el('option',x.toStageId);o.value=x.toStageId;return o}));reason.value='';reason.required=choices.find(x=>x.toStageId===stage.value)?.requiresReason===true;}
 async function load(){const r=await request();if(locked)return;if(r.code!==200||r.status!=='OK'||!r.opportunity||!Array.isArray(r.transitions)){clear();status.textContent='Accès ou données indisponibles.';return}render(r);status.textContent='Opportunité actualisée.';}
 async function run(fn){if(locked||busy)return;busy=true;controls();try{await fn()}catch{if(!locked)status.textContent=pending?'Réponse non confirmée. Réessayez la même demande.':'Service indisponible.'}finally{busy=false;if(!locked)controls()}}
 async function send(){const r=await request(pending);if(locked)return;
  if([200,201].includes(r.code)&&r.status==='RECORDED'){pending=null;await load();if(!locked)status.textContent='Transition enregistrée.';return}
  if([401,403].includes(r.code)){pending=null;clear();status.textContent='Accès refusé.';return}
  if([409,422].includes(r.code)){pending=null;await load();if(!locked)status.textContent='Transition refusée ou état modifié. Vérifiez avant de réessayer.';return}
  throw Error('UNCONFIRMED');
 }
 stage.addEventListener('change',()=>{reason.required=choices.find(x=>x.toStageId===stage.value)?.requiresReason===true});
 form.addEventListener('submit',e=>{e.preventDefault();if(locked||busy||pending||!current)return;pending={requestId:newId(),toStageId:stage.value,expectedRevision:current.revision,reason:reason.value.trim()||null};void run(send)});
 retry.addEventListener('click',()=>void run(send));refresh.addEventListener('click',()=>void run(load));controls();
 return {reload:()=>run(load),lock(){locked=true;pending=null;clear();root.replaceChildren(el('p','Session verrouillée.'));}};
}
