import React,{useEffect,useState} from 'react';
import type {BrowserSession} from './duo-browser-host.mjs';
const keys=['total','open','assigned','inProgress','completed','overdue'] as const;
type Key=typeof keys[number];type Metrics=Record<Key,number>;
export function DuoTaskDashboard({session,site,lang,offline}:{session:BrowserSession;site:string;lang:'fr'|'en';offline:boolean}){
 const hotel=session.appId==='naxa-hotel',fr=lang==='fr',permission=hotel?'hotel.tasks.read':'campus.tasks.read';
 const [expired,setExpired]=useState(false);
 useEffect(()=>{let timer:ReturnType<typeof setTimeout>|undefined;let disposed=false;const check=()=>{if(disposed)return;const remaining=session.expiresAt-Date.now();setExpired(remaining<=0);if(remaining>0)timer=setTimeout(check,Math.min(remaining,2147483647));};check();return()=>{disposed=true;if(timer!==undefined)clearTimeout(timer)}},[session.expiresAt]);
 const allowed=!expired&&!offline&&session.siteIds.includes(site)&&session.permissions.includes(permission)&&session.expiresAt>Date.now();
 const scope=JSON.stringify([session.appId,session.organizationId,session.userId,session.deviceId,site,session.expiresAt,session.permissions]);const [snapshot,setSnapshot]=useState<{scope:string;metrics:Metrics}|null>(null),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;const controller=new AbortController();setSnapshot(null);if(allowed)void(async()=>{try{const r=await fetch('/api/duo/tasks',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal});if(!r.ok)return;const b=await r.json(),m=b.metrics;if(active&&session.expiresAt>Date.now()&&b.siteId===site&&m&&keys.every(k=>Number.isSafeInteger(m[k])&&m[k]>=0)&&m.open+m.assigned+m.inProgress+m.completed===m.total&&m.overdue<=m.total-m.completed)setSnapshot({scope,metrics:Object.fromEntries(keys.map(k=>[k,m[k]])) as Metrics})}catch{}})();return()=>{active=false;controller.abort()}},[scope,allowed,refresh]);
 if(!allowed)return null;const labels:Record<Key,string>=fr?{total:'Total',open:'À affecter',assigned:'Affectées',inProgress:'En cours',completed:'Terminées',overdue:'En retard'}:{total:'Total',open:'Unassigned',assigned:'Assigned',inProgress:'In progress',completed:'Completed',overdue:'Overdue'};
 return <section data-testid="task-dashboard"><h2>{fr?'Pilotage des tâches':'Task dashboard'}</h2><button onClick={()=>{setSnapshot(null);setRefresh(v=>v+1)}}>{fr?'Actualiser':'Refresh'}</button>{snapshot?.scope===scope?<dl>{keys.map(k=><React.Fragment key={k}><dt>{labels[k]}</dt><dd data-testid={'task-metric-'+k}>{snapshot.metrics[k]}</dd></React.Fragment>)}</dl>:<p role="status">{fr?'Indicateurs indisponibles ou en chargement':'Metrics unavailable or loading'}</p>}</section>;
}
