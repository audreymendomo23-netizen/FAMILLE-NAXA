import {loadCockpit,describeMetric} from './cockpit-model.mjs';
// Reference French panel, opt-in VP360; no demo values or new metric calculations.
export function mountCockpit(root,{catalog,asOf,preview}){
 const make=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const refresh=make('button','Actualiser les indicateurs');refresh.type='button';
 const status=make('p');status.setAttribute('role','status');const results=make('section');results.setAttribute('aria-label','Indicateurs');
 root.replaceChildren(make('h1','Pilotage commercial'),make('p','Indicateurs calculés selon les politiques publiées. Les lectures sont indépendantes.'),refresh,status,results);
 let generation=0,locked=false;
 async function reload(){
  if(locked)return;const g=++generation;refresh.disabled=true;results.replaceChildren();status.textContent='Chargement…';
  try{const data=await loadCockpit({catalog,asOf,preview});if(locked||g!==generation)return;
   status.textContent=(data.status==='OK'?'Indicateurs disponibles.':'Certains indicateurs sont indisponibles.')+' Date de référence : '+data.asOf;
   for(const row of data.rows){const article=make('article');const title=make('h2',row.label),value=make('p',describeMetric(row));value.className='vp-metric';article.append(title,value);
    if(row.status==='OK')article.append(make('p','Politique '+row.policyId+' · version '+row.policyVersion));
    results.append(article);}
  }catch{if(!locked&&g===generation)status.textContent='Indicateurs indisponibles.';}
  finally{if(!locked&&g===generation)refresh.disabled=false;}
 }
 refresh.addEventListener('click',()=>void reload());
 return {reload,lock(){locked=true;generation++;root.replaceChildren(make('p','Session verrouillée.'));}};
}
