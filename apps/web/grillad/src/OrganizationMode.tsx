import React,{useState} from 'react';
import {organizationPreference,preferenceKey} from './organization-mode.mjs';
const labels:Record<string,string>={solo:'Je travaille seul',team:'Je travaille avec une équipe',multisite:'Je gère plusieurs points de vente'};
export function OrganizationMode({context,user,org,disabled,navigate}:{context:any;user:string;org:string;disabled:boolean;navigate:(page:string)=>void}){
 const key=preferenceKey(user,org);
 const [choice,C]=useState(()=>{try{return key?localStorage.getItem(key)??'':''}catch{return ''}});
 const [editing,E]=useState(!choice);
 const mode=organizationPreference(context,choice);
 if(!mode)return null;
 return <article aria-label="Mode d’organisation"><h2>Comment travaillez-vous ?</h2><p>{labels[mode]}{mode==='multisite'?' · '+(context.centralized?'Centralisé':'Indépendant'):''}</p>{context.actual==null?<p>Organisation en cours de vérification.</p>:<p>{context.sites} point(s) autorisé(s)</p>}<button type="button" disabled={disabled} onClick={()=>E(!editing)}>{editing?'Fermer':'Modifier le mode'}</button>{editing&&<div role="group" aria-label="Choix du mode">{context.modes.map((m:string)=><button type="button" key={m} disabled={disabled||(context.actual==='multisite'&&m!=='multisite')||(context.actual==='team'&&m==='solo')} aria-pressed={mode===m} onClick={()=>{C(m);E(false);try{if(key)localStorage.setItem(key,m)}catch{}}}>{labels[m]}</button>)}</div>}<div>{mode==='solo'?<><button type="button" disabled={disabled} onClick={()=>navigate('Ventes')}>Accéder à la vente</button><button type="button" disabled={disabled} onClick={()=>navigate('Équipe')}>Ajouter un collaborateur</button></>:<button type="button" disabled={disabled} onClick={()=>navigate('Équipe')}>Gérer les collaborateurs</button>}{mode==='multisite'&&<><button type="button" disabled={disabled} onClick={()=>navigate('Profil')}>Gérer les points de vente</button><button type="button" disabled={disabled} onClick={()=>navigate('Rapports')}>Consulter les résultats</button></>}</div><small>Préférence de présentation sur cet appareil. Les droits et la formule sont vérifiés par le serveur.</small></article>
}
