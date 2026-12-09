// Customer-only reference UI. Authenticated transport must be supplied by trusted session bootstrap.
export function createPortalTransport({tenantId,workspaceId,getToken,fetcher=globalThis.fetch}){
 const path='/v1/tenants/'+encodeURIComponent(tenantId)+'/portal/'+encodeURIComponent(workspaceId);
 return async command=>{const token=await getToken();if(typeof token!=='string'||!token||/[\s,]/.test(token))throw Error('SESSION_REQUIRED');const r=await fetcher(path,{method:command?'POST':'GET',headers:{authorization:'Bearer '+token,...(command?{'content-type':'application/json'}:{})},...(command?{body:JSON.stringify(command)}:{}),cache:'no-store',redirect:'error',credentials:'same-origin'});return {code:r.status,...await r.json()}};
}
export function mountCustomerPortal(root,{request,newId=()=>crypto.randomUUID()}){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n};
 const status=el('p'),main=el('section'),refresh=el('button','Actualiser'),retry=el('button','Réessayer la demande');
 status.setAttribute('role','status');retry.hidden=true;root.replaceChildren(el('h1','Espace client'),refresh,retry,status,main);let locked=false,busy=false,pending=null;
 function render(r){
  main.replaceChildren(el('h2',r.customer.name),el('h3','Mes documents'));
  for(const d of r.documents){const p=el('section');p.append(el('h4',d.title),el('p',d.status+' · '+d.totalMinor+' '+d.currency+' · v'+d.version));for(const l of d.lines)p.append(el('p',l.label+' · '+l.quantity+' × '+l.unitMinor));main.append(p)}
  main.append(el('h3','Mes demandes'));
  for(const item of r.requests){const p=el('section');p.append(el('h4',item.subject),el('p',item.body),el('p',item.status));for(const x of item.replies)p.append(el('p',x.body));main.append(p)}
  const form=el('form'),subject=el('input'),body=el('textarea'),label1=el('label','Objet'),label2=el('label','Message');subject.required=body.required=true;subject.maxLength=200;body.maxLength=4000;label1.append(subject);label2.append(body);const submit=el('button','Envoyer une demande');submit.type='submit';form.append(label1,label2,submit);main.append(form);
  form.onsubmit=e=>{e.preventDefault();if(busy||pending||locked)return;void send({requestId:newId(),action:'portal-request',data:{subject:subject.value,body:body.value}})};
 }
 async function reload(){if(locked||busy||pending)return;busy=true;refresh.disabled=true;try{const r=await request(null);if(locked)return;if(r.code!==200||r.status!=='OK'){main.replaceChildren();status.textContent='Accès indisponible.';return}render(r);status.textContent='Espace actualisé.'}catch{if(!locked){main.replaceChildren();status.textContent='Service indisponible.'}}finally{busy=false;if(!locked)refresh.disabled=false}}
 async function send(command){if(locked||busy)return;pending=command;busy=true;refresh.disabled=true;retry.hidden=true;try{const r=await request(command);if(locked)return;if(r.code>=500){status.textContent='Réponse non confirmée.';retry.hidden=false;return}pending=null;if(r.code!==200){if(r.code===401||r.code===403)main.replaceChildren();status.textContent='Demande refusée.';return}busy=false;await reload();}catch{if(!locked){status.textContent='Réponse non confirmée.';retry.hidden=false}}finally{busy=false;if(!locked)refresh.disabled=!!pending}}
 refresh.onclick=()=>void reload();retry.onclick=()=>{if(pending)void send(pending)};
 return {reload,lock(){locked=true;pending=null;root.replaceChildren(el('p','Session verrouillée.'))}};
}
