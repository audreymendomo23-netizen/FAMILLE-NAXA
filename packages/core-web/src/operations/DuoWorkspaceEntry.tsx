import React,{useEffect,useRef,useState} from 'react';
import {openBrowserHost} from './duo-browser-host.mjs';
import type {BrowserHost,BrowserSession} from './duo-browser-host.mjs';
import type {ConnectedWorkspace} from './duo-connected-workspace.mjs';
import {DuoTaskDashboard} from './DuoTaskDashboard';
import {DuoConflictCenter} from './DuoConflictCenter';
import {DuoP04Status} from './DuoP04Status';
import {DuoOnlineBusiness} from './DuoOnlineBusiness';
import {DuoConnectedWorkspace} from './DuoConnectedWorkspace';
export function DuoWorkspaceEntry({appId}:{appId:'naxa-hotel'|'campus237'}){
 const [lang,setLang]=useState<'fr'|'en'>('fr'),[session,setSession]=useState<BrowserSession|null>(null),[workspace,setWorkspace]=useState<ConnectedWorkspace|null>(null),[site,setSite]=useState(''),[status,setStatus]=useState('loading');
 const host=useRef<BrowserHost|null>(null),generation=useRef(0),currentSite=useRef('');const fr=lang==='fr';
 async function refresh(h:BrowserHost,g:number){
  try{const next=await h.refresh();if(g!==generation.current)return;const selected=next.session.siteIds.includes(currentSite.current)?currentSite.current:next.session.siteIds[0];currentSite.current=selected;setSite(selected);setSession(next.session);setWorkspace(h.workspace(selected));setStatus(next.offline?'offline':'ready')}
  catch{if(g===generation.current){setSession(null);setWorkspace(null);setSite('');currentSite.current='';setStatus('locked')}}
 }
 useEffect(()=>{const g=++generation.current;let active=true;openBrowserHost({appId,indexedDB:window.indexedDB,origin:location.origin}).then(h=>{if(!active){h.close();return}host.current=h;void refresh(h,g)}).catch(()=>{if(active)setStatus('locked')});return()=>{active=false;generation.current++;host.current?.close();host.current=null}},[appId]);
 useEffect(()=>{if(!session)return;const timeout=window.setTimeout(()=>{setSession(null);setWorkspace(null);setStatus('locked')},Math.max(0,Math.min(2147483647,session.expiresAt-Date.now())));return()=>clearTimeout(timeout)},[session]);
 useEffect(()=>{const recheck=()=>{if(host.current){const g=++generation.current;setWorkspace(null);void refresh(host.current,g)}};window.addEventListener('online',recheck);return()=>window.removeEventListener('online',recheck)},[]);
 return <main><header><div><h1>{appId==='naxa-hotel'?'NAXA HOTEL':'CAMPUS237'}</h1><p>{fr?'Espace professionnel':'Professional workspace'}</p></div><select aria-label="Language / Langue" value={lang} onChange={e=>{const l=e.target.value as 'fr'|'en';setLang(l);document.documentElement.lang=l}}><option value="fr">Français</option><option value="en">English</option></select></header>
 <p><a href="?">{fr?'Retour à la démonstration':'Back to demonstration'}</a></p><section data-testid="connected-status" data-state={status}><h2>{fr?'Accès sécurisé':'Secure access'}</h2><p role="status">{status==='ready'?(fr?'Session vérifiée':'Session verified'):status==='offline'?(fr?'Hors connexion — opérations en attente uniquement':'Offline — pending operations only'):status==='loading'?(fr?'Vérification de la session':'Checking session'):(fr?'Session indisponible. Connectez-vous via le service autorisé.':'Session unavailable. Sign in via the authorized service.')}</p>
 <button data-testid="workspace-refresh" onClick={()=>{if(host.current){const g=++generation.current;setWorkspace(null);void refresh(host.current,g)}}}>{fr?'Actualiser la session':'Refresh session'}</button>
 {session&&<label>{fr?'Établissement':'Site'}<select data-testid="workspace-site" value={site} onChange={e=>{const v=e.target.value;currentSite.current=v;setSite(v);setWorkspace(host.current?.workspace(v)??null)}}>{session.siteIds.map((s,i)=><option key={s} value={s}>{fr?'Établissement':'Site'} {i+1}</option>)}</select></label>}</section>
 {session&&<DuoTaskDashboard session={session} site={site} lang={lang} offline={status!=='ready'}/>} {session&&<DuoConflictCenter session={session} site={site} lang={lang} offline={status!=='ready'} onInvalid={()=>{generation.current++;setSession(null);setWorkspace(null);setStatus('locked')}}/>}{session&&<DuoP04Status session={session} site={site} offline={status!=='ready'}/>} {workspace&&<DuoConnectedWorkspace workspace={workspace} lang={lang}/>}{session&&<DuoOnlineBusiness session={session} site={site} lang={lang} offline={status==='offline'} onInvalid={()=>{generation.current++;setSession(null);setWorkspace(null);setStatus('locked')}}/>}</main>
}
