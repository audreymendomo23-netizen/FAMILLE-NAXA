// Customer-only reference UI. Authenticated transport must be supplied by trusted session bootstrap.
export function createPortalTransport({tenantId,workspaceId,getToken,fetcher=globalThis.fetch}){
 const path='/v1/tenants/'+encodeURIComponent(tenantId)+'/portal/'+encodeURIComponent(workspaceId);
 return async command=>{const token=await getToken();if(typeof token!=='string'||!token||/[\s,]/.test(token))throw Error('SESSION_REQUIRED');const r=await fetcher(path,{method:command?'POST':'GET',headers:{authorization:'Bearer '+token,...(command?{'content-type':'application/json'}:{})},...(command?{body:JSON.stringify(command)}:{}),cache:'no-store',redirect:'error',credentials:'same-origin'});return {code:r.status,...await r.json()}};
}
export function mountCustomerPortal(root,{request,newId=()=>crypto.randomUUID()}){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n};
 const status=el('p'),main=el('section'),refresh=el('button','Actualiser'),retry=el('button','Réessayer la demande');
 status.setAttribute('role','status');retry.hidden=true;root.replaceChildren(el('h1','Espace client'),refresh,retry,status,main);let locked=false,busy=false,pending=null;const urls=new Set();const clear=()=>{for(const u of urls)URL.revokeObjectURL(u);urls.clear();for(const a of main.querySelectorAll('[data-download]'))a.remove()};
 function render(r){
  main.replaceChildren(el('h2',r.customer.name),el('h3','Mes documents'));
  for(const d of r.documents){const p=el('section');p.append(el('h4',d.title),el('p',d.status+' · '+d.totalMinor+' '+d.currency+' · v'+d.version));for(const l of d.lines)p.append(el('p',l.label+' · '+l.quantity+' × '+l.unitMinor));for(const a of d.attachments??[]){const b=el('button','Télécharger '+a.filename);b.type='button';b.onclick=()=>void download(a);p.append(b)}main.append(p)}
  main.append(el('h3','Abonnement et paiements'));
  if(r.billing?.status==='OK'){const s=r.billing.subscription;main.append(el('p',r.billing.productId+' · '+s.cadence+' · '+(s.suspended?'Suspendu':'Non suspendu')+' · échéance '+(s.validUntil??'Non renseignée')),el('p','Observation de référence : '+r.billing.observedAt));for(const p of r.billing.payments)main.append(el('p',p.confirmedAt+' · '+p.amountMinor+' '+p.currency+' · '+(p.status==='REFUNDED'?'Remboursé':'Confirmé')));main.append(el('p','Historique de paiements, non une facture officielle.'));if(s.validUntil){const open=r.requests.some(x=>x.kind==='renewal'&&x.productId===r.billing.productId&&x.expectedValidUntil===s.validUntil&&x.status==='open');const button=el('button',open?'Demande de renouvellement en cours':'Demander un renouvellement');button.type='button';button.disabled=open;button.onclick=()=>{if(!busy&&!pending&&!locked)void send({requestId:newId(),action:'portal-renewal-request',data:{productId:r.billing.productId,expectedValidUntil:s.validUntil}})};main.append(button,el('p','Demande adressée au support ; aucun paiement ni prolongation automatique.'))}}
  else main.append(el('p','Données d’abonnement indisponibles.'));
  main.append(el('h3','Préférences de communication marketing'));
  for(const p of r.marketingPreferences??[]){const line=el('section');line.append(el('p',p.productId+' · '+(p.granted?'Autorisé':'Retiré')));if(p.granted){const b=el('button','Retirer mon consentement');b.type='button';b.onclick=()=>{if(!locked&&!busy&&!pending)void send({requestId:newId(),action:'portal-marketing-withdraw',data:{productId:p.productId,expectedRevision:p.revision}})};line.append(b)}main.append(line)}
  if(!(r.marketingPreferences??[]).length)main.append(el('p','Aucune préférence marketing enregistrée.'));
  main.append(el('h3','Mes droits sur les données'),el('p','Demandez une prise en charge sans transmettre de justificatifs sensibles dans ce formulaire.'));
  for(const [category,label] of [['access','Accès'],['correction','Correction'],['erasure','Suppression'],['portability','Portabilité']]){const b=el('button',label);b.type='button';b.disabled=r.requests.some(x=>x.kind==='privacy'&&x.category===category&&x.status==='open');b.onclick=()=>{if(!locked&&!busy&&!pending)void send({requestId:newId(),action:'portal-data-request',data:{category}})};main.append(b)}
  main.append(el('h3','Mes demandes'));
  for(const item of r.requests){const p=el('section');p.append(el('h4',item.subject),el('p',item.body),el('p',item.status));for(const x of item.replies)p.append(el('p',x.body));if(item.localExportAvailable){const b=el('button','Télécharger ma copie locale');b.type='button';b.onclick=()=>void downloadCopy(item.id);p.append(b)}main.append(p)}
  const form=el('form'),subject=el('input'),body=el('textarea'),label1=el('label','Objet'),label2=el('label','Message');subject.required=body.required=true;subject.maxLength=200;body.maxLength=4000;label1.append(subject);label2.append(body);const submit=el('button','Envoyer une demande');submit.type='submit';form.append(label1,label2,submit);main.append(form);
  form.onsubmit=e=>{e.preventDefault();if(busy||pending||locked)return;void send({requestId:newId(),action:'portal-request',data:{subject:subject.value,body:body.value}})};
 }
 async function downloadCopy(id){if(locked||busy||pending)return;clear();busy=true;refresh.disabled=true;try{
  const r=await request({requestId:newId(),action:'portal-data-export',data:{id}});
  if(locked)return;if(r.code!==200||r.status!=='OK'){if(r.code===401||r.code===403)main.replaceChildren();status.textContent='Copie indisponible ou à actualiser.';return}
  const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  const bytes=new TextEncoder().encode(canonical(r.data)),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(locked)return;if(digest!==r.digest){status.textContent='Intégrité non confirmée.';return}
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/json'})),link=el('a','Enregistrer la copie locale');urls.add(url);link.href=url;link.download='naxa360-copie-locale.json';link.dataset.download='1';main.append(link);status.textContent='Copie locale vérifiée ; export non exhaustif.';
 }catch{if(!locked)status.textContent='Copie indisponible.'}finally{busy=false;if(!locked)refresh.disabled=false}}
 async function download(a){if(locked||busy||pending)return;clear();busy=true;refresh.disabled=true;try{
 const ticket=await request({requestId:newId(),action:'attachment-ticket',data:{attachmentId:a.attachmentId}});
 if(locked)return;if(ticket.code!==200||ticket.status!=='AUTHORIZED'){main.replaceChildren();status.textContent='Accès indisponible.';return}
 const result=await request({requestId:newId(),action:'attachment-read',data:{ticket:ticket.ticket}});
 if(locked)return;if(result.code!==200||result.status!=='OK'){main.replaceChildren();status.textContent='Accès indisponible.';return}
 const bytes=Uint8Array.from(atob(result.base64),x=>x.charCodeAt(0)),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(locked)return;if(digest!==a.digest||digest!==result.digest||bytes.length!==a.size||result.filename!==a.filename){status.textContent='Intégrité non confirmée.';return}
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),link=el('a','Enregistrer '+a.filename);urls.add(url);link.href=url;link.download=a.filename;link.dataset.download='1';main.append(link);status.textContent='Pièce vérifiée.';
 }catch{if(!locked)status.textContent='Téléchargement indisponible.'}finally{busy=false;if(!locked)refresh.disabled=false}}
 async function reload(){if(locked||busy||pending)return;clear();busy=true;refresh.disabled=true;try{const r=await request(null);if(locked)return;if(r.code!==200||r.status!=='OK'){main.replaceChildren();status.textContent='Accès indisponible.';return}render(r);status.textContent='Espace actualisé.'}catch{if(!locked){main.replaceChildren();status.textContent='Service indisponible.'}}finally{busy=false;if(!locked)refresh.disabled=false}}
 async function send(command){if(locked||busy)return;pending=command;busy=true;refresh.disabled=true;retry.hidden=true;try{const r=await request(command);if(locked)return;if(r.code>=500){status.textContent='Réponse non confirmée.';retry.hidden=false;return}pending=null;if(r.code!==200){if(r.code===401||r.code===403){clear();main.replaceChildren();}status.textContent='Demande refusée.';return}busy=false;await reload();if(!locked&&command.action==='portal-renewal-request'&&r.status==='REQUESTED')status.textContent='Demande enregistrée. Aucun paiement effectué.';}catch{if(!locked){status.textContent='Réponse non confirmée.';retry.hidden=false}}finally{busy=false;if(!locked)refresh.disabled=!!pending}}
 refresh.onclick=()=>void reload();retry.onclick=()=>{if(pending)void send(pending)};
 return {reload,lock(){clear();locked=true;pending=null;root.replaceChildren(el('p','Session verrouillée.'))}};
}
