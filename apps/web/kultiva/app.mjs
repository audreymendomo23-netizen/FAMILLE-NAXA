import {mountExchange} from './exchange-ui.mjs';
import {mountProduction} from './production-ui.mjs';
import {mountCycleCosts} from './cycle-costs-ui.mjs';
import {mountLearningFlow} from './learning-flow-ui.mjs';
import {mountInputLots} from './input-lots-ui.mjs';
import {mountWorkforce} from './workforce-ui.mjs';
import {mountProcurement} from './procurement-ui.mjs';
import {mountHerdSafety} from './herd-safety-ui.mjs';
import {mountLedger} from './ledger-ui.mjs';
import {reduceLocal,createLocalBackup,restoreEmptyNotebook} from './local-recovery.mjs';
import {shellLanguage,translateShell} from './shell-i18n.mjs';
import {route,makeTask,toggleTask,pending} from './domain.mjs';
import {initial,applyFarm} from './farm.mjs';
import {mountFarm} from './farm-ui.mjs';
import {applyMarket} from './market.mjs';
import {mountMarket} from './market-ui.mjs';
import {farmTwin} from './twin.mjs';
import {applyOperations} from './operations.mjs';
import {mountOperations,mountLab} from './operations-ui.mjs';
import {applySectors} from './sectors.mjs';
import {mountSectors} from './sectors-ui.mjs';
import {applySupply} from './supply.mjs';
import {mountSupply} from './supply-ui.mjs';
import {applyStudio} from './studio.mjs';
import {mountStudio} from './studio-ui.mjs';
import {mountScientificEvidence} from './scientific-evidence-ui.mjs';
import {applyLaunch} from './launch.mjs';
import {mountLaunch} from './launch-ui.mjs';
import {createSessionController} from './session-controller.mjs';
import {mountSessionPanel} from './session-ui.mjs';
import {mountOverview} from './overview-ui.mjs';
import {applyField} from './field.mjs';
import {mountField} from './field-ui.mjs';
import {farmBrain} from './intelligence.mjs';
import {localJournalAudit} from './sync.mjs';
import {references} from './knowledge.mjs';
let agriculture=initial();let candidateSession=null;
// Explicit host integration, never a persisted or fabricated login.
export function connectCandidateSession(config){candidateSession?.close();candidateSession=config?createSessionController(config):null;render();}
const main=document.querySelector('main'), status=document.querySelector('#status'), dialog=document.querySelector('#task-dialog'), input=document.querySelector('#task-title');
// Reserve the measured mobile navigation and status area, including enlarged text.
const nav=document.querySelector('nav');
function measureMobileChrome(){
 const root=document.documentElement;
 root.style.setProperty('--mobile-nav-height',Math.ceil(nav.getBoundingClientRect().height)+'px');
 root.style.setProperty('--mobile-status-height',Math.ceil(status.getBoundingClientRect().height)+'px');
}
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(measureMobileChrome);observer.observe(nav);observer.observe(status)}
window.addEventListener('resize',measureMobileChrome);measureMobileChrome();
let language='fr';try{language=shellLanguage(localStorage.getItem('agricolte-shell-language'))}catch{}let words=translateShell(document,language);
document.querySelector('#shell-language').onchange=e=>{language=shellLanguage(e.target.value);try{localStorage.setItem('agricolte-shell-language',language)}catch{}words=translateShell(document,language);render();network()};
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();main.focus();main.scrollIntoView({block:'start'})});
let tasks=[],db,screen=route(location.hash),detail=null;const scrolls=new Map();let busy=false;
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('kultiva-demo',1);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
function read(key='tasks'){return new Promise((resolve,reject)=>{const r=db.transaction('state').objectStore('state').get(key);r.onsuccess=()=>resolve(r.result??[]);r.onerror=()=>reject(r.error);});}
function write(next,key='tasks',expected){return new Promise((resolve,reject)=>{const t=db.transaction('state','readwrite');const store=t.objectStore('state');let stale=false;
 if(expected===undefined)store.put(next,key);else{const r=store.get(key);r.onsuccess=()=>{const actual=r.result??(key==='agriculture'?initial():[]);if(JSON.stringify(actual)!==JSON.stringify(expected)){stale=true;t.abort();return}store.put(next,key)}}
 t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(stale?new Error('LOCAL_VERSION_CONFLICT'):t.error);});}
function network(){status.textContent=(navigator.onLine?words.online:words.offline)+' • '+(db?words.local:words.unavailable);}
function openDetail(title){detail=title;render();main.focus();}
 const commit=async command=>{if(!db||busy)return;busy=true;status.textContent='Enregistrement local en cours…';try{
 const result=reduceLocal(agriculture,command);
 if(!result.ok){status.textContent='Action refusée : '+result.reason;return}
 await write(result.state,'agriculture',agriculture);agriculture=result.state;render();network();
 }catch(e){if(e?.message==='LOCAL_VERSION_CONFLICT'){const saved=await read('agriculture');if(saved?.schema===1)agriculture=saved;render();status.textContent='Modification concurrente : données rechargées, réessayez.'}else status.textContent='Échec de l’enregistrement local.'}finally{busy=false}};
function render(){
 document.querySelectorAll('[data-tab]').forEach(a=>a.getAttribute('data-tab')===screen?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 document.querySelector('#context-tasks').textContent=pending(tasks)+' '+words.pending;
 if(detail){main.innerHTML='<section class="panel"><h1 id="detail-title"></h1><p>Fonction à construire. Aucune intégration active.</p><button id="back">Retour</button></section>';main.querySelector('#detail-title').textContent=detail;main.querySelector('#back').onclick=()=>{detail=null;render();};return;}
 if(screen==='today'){main.innerHTML='<p class="eyebrow">ESPACE DE DÉMONSTRATION</p><h1>Bonjour, cultivateur</h1><p class="muted">Votre journée, en un regard.</p><div class="bento"><section class="hero"><p class="eyebrow">MON EXPLOITATION</p><h2>Préparer la prochaine action</h2><small>Exemple fictif • aucune mesure en direct</small></section><div class="actions"><button data-detail="Observer">◉ Observer</button><button data-add>＋ Tâche</button><button data-detail="Vendre">◇ Vendre</button></div><section class="tile"><p>Tâches à faire</p><strong id="pending"></strong></section><section class="tile"><p>Récolte estimée</p><strong>—</strong><small>Non disponible</small></section><section class="journal"><h2>Mon journal local</h2><div id="tasks"></div></section></div>';main.querySelector('#pending').textContent=pending(tasks);const list=main.querySelector('#tasks');if(!tasks.length)list.textContent='Aucune tâche enregistrée.';for(const task of tasks){const row=document.createElement('div');row.className='task';const check=document.createElement('input');check.type='checkbox';check.id='task-'+task.id;check.checked=task.completed;check.disabled=!db||busy;check.onchange=async()=>{if(busy)return;busy=true;try{const next=toggleTask(tasks,task.id);await write(next,'tasks',tasks);tasks=next;}catch(e){if(e?.message==='LOCAL_VERSION_CONFLICT'){tasks=await read();status.textContent='Modification concurrente : tâches rechargées, réessayez.'}else status.textContent='Échec de l’enregistrement local.';}finally{busy=false;render();}};const label=document.createElement('label');label.htmlFor=check.id;label.textContent=task.title;row.append(check,label);list.append(row);}}
 else if(screen==='farm'||screen==='market'){
 main.replaceChildren();

 (screen==='market'?mountMarket:mountFarm)(main,agriculture,commit,!!db);
 if(screen==='market')mountExchange(main,agriculture,commit,!!db);
 if(screen==='farm'){mountLedger(main,agriculture,commit,!!db);mountCycleCosts(main,agriculture,commit,!!db);mountProduction(main,agriculture,commit,!!db);mountProcurement(main,agriculture,commit,!!db);mountInputLots(main,agriculture,commit,!!db);mountWorkforce(main,agriculture,commit,!!db);mountHerdSafety(main,agriculture,commit,!!db);mountOperations(main,agriculture,commit,!!db);mountSectors(main,agriculture,commit,!!db);mountSupply(main,agriculture,commit,!!db);mountField(main,agriculture,commit,!!db,screen);}mountLaunch(main,agriculture,commit,!!db,screen);
 }
 else if(screen==='assistant'){main.replaceChildren();const h=document.createElement('h1');h.textContent='Farm Twin';main.append(h);const p=document.createElement('p');p.textContent='Synthèse locale calculée, pas un diagnostic ni une IA générative.';main.append(p);for(const farm of agriculture.farms){const t=farmTwin(agriculture,farm.id),card=document.createElement('section');card.className='panel';for(const [tag,value] of [['h2',farm.name],['p','Parcelles : '+t.plots+' · Cycles actifs : '+t.activeCycles],['p','Récoltes non affectées : '+t.unallocatedHarvestG+' g'],['p','Valeur déclarée livrée : '+t.deliveredValueXaf+' FCFA — revenu non vérifié'],['p','Prochaine action proposée : '+t.advice.next],['p','Prévisions, diagnostic et paiements vérifiés indisponibles']]){const x=document.createElement(tag);x.textContent=value;card.append(x)}for(const [key,count] of Object.entries(t.crossWave.counts)){const line=document.createElement('p');line.textContent=({transportProof:'Preuves transport',batchEvidence:'Preuves transformation',environmentMeasure:'Relevés environnement',financeReview:'Bilans financiers locaux',studyEvidence:'Formations liées',coachReview:'Bilans Coach',labReview:'Expériences liées'})[key]+' : '+count;card.append(line)}for(const e of t.crossWave.environment){const line=document.createElement('p');line.textContent=({water:'Eau',energy:'Énergie',waste:'Déchets',fuel:'Carburant'})[e.metric]+' : '+e.declaredTotal+' '+e.unit+' · '+(e.source==='estimated'?'estimations':'mesures déclarées')+' · somme historique non vérifiée ('+e.count+' relevés)';card.append(line)}main.append(card)}if(!agriculture.farms.length){const x=document.createElement('p');x.textContent='Créez d’abord une exploitation.';main.append(x)}mountScientificEvidence(main,'farm_twin');mountLab(main);mountStudio(main,agriculture,commit,!!db);mountLearningFlow(main,agriculture,commit,!!db);mountOverview(main,agriculture);mountSessionPanel(main,candidateSession,()=>agriculture);const brain=document.createElement('section');brain.className='panel';const bh=document.createElement('h2');bh.textContent='Farm Brain — priorités locales';brain.append(bh);for(const farm of agriculture.farms){const r=farmBrain(agriculture,farm.id,new Date().toISOString().slice(0,10));if(!r)continue;const title=document.createElement('h3');title.textContent=farm.name;brain.append(title);for(const a of r.actions){const line=document.createElement('p');line.textContent=a.message;brain.append(line);for(const id of a.sources){const r=references.find(x=>x.id===id);if(r){const link=document.createElement('a');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=r.title;brain.append(link)}}}}const journal=localJournalAudit(agriculture.outbox);const j=document.createElement('p');j.textContent=journal.ok?journal.pendingLocal+' événements locaux · synchronisation distante indisponible':'Journal local à vérifier';brain.append(j);main.append(brain);const backup=document.createElement('section');backup.className='panel';const bh2=document.createElement('h2');bh2.textContent='Sauvegarde locale';const info=document.createElement('p');info.textContent='Export du carnet et des tâches uniquement. Le fichier peut contenir des données privées ; conservez-le en lieu sûr. Aucun jeton ni reçu distant exporté.';const save=document.createElement('button');save.type='button';save.textContent='Exporter une sauvegarde vérifiée';save.disabled=!db||busy;save.onclick=()=>{const value=createLocalBackup(agriculture,tasks);if(!value){status.textContent='Sauvegarde refusée : journal à vérifier.';return}const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='agricolte-carnet-local.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Sauvegarde locale préparée.'};const file=document.createElement('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Fichier de sauvegarde locale');const restore=document.createElement('button');restore.type='button';restore.textContent='Restaurer dans un carnet vide';restore.disabled=!db||busy;const warning=document.createElement('p');warning.textContent='La restauration ne remplace jamais un carnet existant. Utilisez une sauvegarde locale de confiance ; elle ne prouve pas l’authenticité des données.';restore.onclick=async()=>{if(!db||busy)return;const f=file.files?.[0];if(!f||f.size>8_500_000){status.textContent='Fichier absent ou trop volumineux.';return}busy=true;restore.disabled=true;try{const data=JSON.parse(await f.text());const ok=await restoreEmptyNotebook(db,data);if(!ok){status.textContent='Restauration refusée : carnet non vide ou sauvegarde invalide.';return}agriculture=await read('agriculture');tasks=await read();busy=false;render();status.textContent='Carnet local restauré, aucune confirmation distante.'}catch{status.textContent='Restauration non effectuée.'}finally{busy=false;restore.disabled=false}};backup.append(bh2,info,save,warning,file,restore);main.append(backup);mountField(main,agriculture,commit,!!db,screen);mountLaunch(main,agriculture,commit,!!db,screen)}
 else{const info={farm:['Exploitation','Parcelles, cultures et cycles à construire.','Nouvelle tâche'],market:['Marché','Offres et commandes non connectées.','Catalogue'],assistant:['Assistant','Aucun moteur IA actif.','Aide']};const [title,body,action]=info[screen];main.innerHTML='<p class="eyebrow">AGRICOLTE</p><h1 id="module-title"></h1><section class="panel"><p id="module-body"></p><button id="module-action"></button></section>';main.querySelector('#module-title').textContent=title;main.querySelector('#module-body').textContent=body;const b=main.querySelector('#module-action');b.textContent=action;b.disabled=screen==='farm'&&!db;b.onclick=screen==='farm'?()=>dialog.showModal():()=>openDetail(action);}
 main.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>{if(b.dataset.detail==='Vendre')location.hash='market';else if(b.dataset.detail==='Observer')location.hash='farm';else openDetail(b.dataset.detail)});main.querySelectorAll('[data-add]').forEach(b=>{b.disabled=!db;b.onclick=()=>dialog.showModal();});
}
document.querySelectorAll('header [data-detail]').forEach(b=>b.onclick=()=>openDetail(b.dataset.detail));
document.querySelector('#cancel-task').onclick=()=>dialog.close();
document.querySelector('#task-form').onsubmit=async e=>{e.preventDefault();if(!db||busy)return;busy=true;try{const task=makeTask(input.value,crypto.randomUUID(),new Date().toISOString());const next=[...tasks,task];await write(next,'tasks',tasks);tasks=next;input.value='';dialog.close();render();}catch(e){if(e?.message==='LOCAL_VERSION_CONFLICT'){tasks=await read();status.textContent='Modification concurrente : tâches rechargées, réessayez.'}else status.textContent='Tâche non enregistrée. Réessayer.';}finally{busy=false;render();}};
addEventListener('hashchange',()=>{scrolls.set(screen,scrollY);screen=route(location.hash);detail=null;render();scrollTo(0,scrolls.get(screen)||0);});
addEventListener('online',network);addEventListener('offline',network);
try{db=await openDB();tasks=await read();const saved=await read('agriculture');if(saved?.schema===1)agriculture=saved;}catch{db=null;}render();network();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{status.textContent='Cache hors connexion non installé.';});
