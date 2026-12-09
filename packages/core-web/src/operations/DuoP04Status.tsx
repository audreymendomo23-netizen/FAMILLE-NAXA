import React,{useEffect,useState} from 'react';
import type {BrowserSession} from './duo-browser-host.mjs';
type Row={id:string;kind:string;state:string;updatedAt:number};
const kinds:Record<string,string>={folio:'Folio',invoice:'Facture',loyalty:'Fidélité',event:'Événement',group:'Groupe',portfolio:'Livret scolaire',transfer:'Transfert',gate:'Accès',bus:'Transport',recovery:'Rattrapage',community:'Communauté'};
const states:Record<string,string>={pending:'En attente',committed:'Confirmé par le serveur',review_required:'À vérifier',cancelled:'Annulé',expired:'Expiré',unavailable:'Indisponible'};
export function DuoP04Status({session,site,offline}:{session:BrowserSession;site:string;offline:boolean}){
 const [result,setResult]=useState<{scope:string;rows:Row[]}|null>(null);
 const scope=JSON.stringify([session.appId,session.organizationId,session.userId,session.deviceId,site,session.expiresAt,session.permissions]);
 useEffect(()=>{let active=true;const controller=new AbortController();setResult(null);if(!offline&&session.permissions.some(p=>p.startsWith('p04.read.'))){void (async()=>{try{const r=await fetch('/api/duo/p04-status',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal});if(!r.ok)return;const b=await r.json();if(!active||b.siteId!==site||!Array.isArray(b.rows)||b.rows.length>200)return;const permitted=session.appId==='naxa-hotel'?['folio','invoice','loyalty','event','group']:['portfolio','transfer','gate','bus','recovery','community'];const rows=b.rows.filter((x:Row)=>x&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x.id)&&permitted.includes(x.kind)&&session.permissions.includes('p04.read.'+x.kind)&&Object.hasOwn(states,x.state)&&Number.isSafeInteger(x.updatedAt)&&x.updatedAt>=0&&x.updatedAt<=Date.now());if(active)setResult({scope,rows:rows.filter((x:Row)=>rows.filter((y:Row)=>y.id===x.id).length===1)})}catch{}})()}return()=>{active=false;controller.abort()}},[scope,offline]);
 if(offline||session.expiresAt<=Date.now()||!session.permissions.some(p=>p.startsWith('p04.read.')))return null;
 return <section data-testid="p04-status"><h2>Suivi des opérations</h2>{result?.scope===scope?result.rows.map(r=><p key={r.id}>{kinds[r.kind]} — {states[r.state]}</p>):<p>Suivi indisponible</p>}</section>;
}
