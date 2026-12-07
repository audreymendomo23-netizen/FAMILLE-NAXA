// Hierarchical cockpit using existing metric formatting; no calculation in the browser.
import {describeMetric} from './cockpit-model.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
export function createCascadeTransport({tenantId,rootId,productId,asOf,getToken,fetcher=(...args)=>window.fetch(...args)}){
 if(![tenantId,rootId,productId].every(id)||typeof getToken!=='function')throw Error('INVALID_CONTEXT');
 return async()=>{const token=await getToken();if(typeof token!=='string'||!token||/[\s,]/.test(token))throw Error('SESSION_REQUIRED');
 const r=await fetcher('/v1/tenants/'+encodeURIComponent(tenantId)+'/performance/cascade/'+encodeURIComponent(rootId)+'/'+encodeURIComponent(productId)+'?asOf='+encodeURIComponent(asOf),{headers:{authorization:'Bearer '+token},cache:'no-store',credentials:'same-origin',redirect:'error'});
 if(![200,401,403].includes(r.status))throw Error('UNCONFIRMED');return {code:r.status,...await r.json()};};
}
export function mountCascade(root,{request}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const status=el('p'),refresh=el('button','Actualiser la cascade'),body=el('section');status.setAttribute('role','status');body.setAttribute('aria-label','Objectifs hiérarchiques');refresh.type='button';
 root.replaceChildren(el('h1','Objectifs et performance hiérarchique'),refresh,status,body);
 let locked=false,busy=false;
 async function reload(){if(locked||busy)return;busy=true;refresh.disabled=true;body.replaceChildren();status.textContent='Chargement…';
 try{const r=await request();if(locked)return;
 if(r.code!==200||r.status!=='OK'){
  status.textContent=r.status==='ALLOCATION_MISMATCH'?'Allocation déséquilibrée.':r.status==='CONFIGURATION_REQUIRED'?'Configuration requise.':r.status==='DATA_UNAVAILABLE'?'Données indisponibles.':'Accès ou service indisponible.';
  if(r.status==='ALLOCATION_MISMATCH'&&Array.isArray(r.discrepancies))for(const d of r.discrepancies)body.append(el('p',d.unitId+' : écart '+d.difference));
  return;
 }
 status.textContent='Objectifs et réalisations disponibles.';body.append(el('p','Période : '+r.periodStart+' — '+r.periodEnd+' · Date de référence : '+r.asOf));
 const table=el('table'),head=el('thead'),tr=el('tr');for(const s of ['Périmètre','Objectif','Réalisé','Atteinte','Politique']){const th=el('th',s);th.scope='col';tr.append(th)}head.append(tr);table.append(head);const tbody=el('tbody');
 const units=new Map(r.rows.filter(x=>x.kind==='unit').map(x=>[x.id,x]));
 function append(row,depth){const tr=el('tr'),c=row.calculation.result;const name=el('th',(row.kind==='personal'?'Individuel : ':'Équipe : ')+row.id);name.scope='row';name.style.paddingInlineStart=Math.min(depth,10)*12+8+'px';tr.append(name);
 for(const s of [row.target,row.actual,describeMetric({type:'target',status:c.status,value:c}),row.calculation.policyId+' v'+row.calculation.policyVersion])tr.append(el('td',s));tbody.append(tr);
 if(row.kind==='unit')for(const child of r.rows.filter(x=>x.parentId===row.id))append(child,depth+1);}
 append(units.get(r.rootId),0);table.append(tbody);const wrap=el('div');wrap.style.overflowX='auto';wrap.append(table);body.append(wrap,el('p',r.metric==='net_count'?'Unité : ventes nettes':'Unité : unités mineures '+r.currency));
 }catch{if(!locked){body.replaceChildren();status.textContent='Service indisponible.'}}finally{busy=false;if(!locked)refresh.disabled=false}}
 refresh.addEventListener('click',()=>void reload());return {reload,lock(){locked=true;root.replaceChildren(el('p','Session verrouillée.'))}};
}
