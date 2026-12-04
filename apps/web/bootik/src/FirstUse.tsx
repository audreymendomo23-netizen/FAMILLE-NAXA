import React,{useState,useEffect}from'react';import{authorizedRequest}from './session.mjs';
const discovery=[['🧭','Votre activité, votre gestion','Les modules s’adaptent aux activités attribuées à votre compte.'],['📦','Opérations et stocks','Suivez les articles, les achats, les mouvements et les coûts.'],['📊','Pilotage au quotidien','Suivez ventes, caisse et indicateurs autorisés.'],['🛡️','Votre organisation reste protégée','Les accès suivent vos rôles et vos sites.']];
const tour=[['📊','Tableau de bord','Retrouvez vos indicateurs et votre activité selon vos droits.'],['🧾','Caisse et ventes','Ouvrez une caisse, préparez une vente et consultez vos opérations.'],['📦','Stock et achats','Recherchez les articles, suivez les quantités et les approvisionnements.'],['🛡️','Sécurité et abonnement','Consultez les appareils, vos droits et les échéances autorisées.'],['💬','Assistance','Demandez de l’aide depuis votre espace.']];
export function FirstUse({base,session,onDone,onLogout}:{base:string,session:any,onDone:()=>void,onLogout:()=>void}){
 const [state,S]=useState<any>(null),[step,P]=useState(0),[busy,B]=useState(false),[msg,M]=useState('');
 const call=(route:string,p:object)=>authorizedRequest(base,route,p,session.access_token);
 async function load(){B(true);M('');try{S(await call('onboarding-state',{}))}catch{M('Impossible de charger votre parcours.')}finally{B(false)}}
 useEffect(()=>{void load()},[]);
 async function complete(p:object){if(busy)return;B(true);M('');try{S(await call('onboarding-step',p));P(0)}catch{M('Étape non confirmée. Réessayez.')}finally{B(false)}}
 const documents=Array.isArray(state?.documents)?state.documents:null;
 const legalUnavailable=Boolean(state&&(state.legal_unavailable||!documents||documents.some((d:any)=>!d||(!d.accepted&&(typeof d.text!=='string'||!d.text.trim())))));
 const d=documents?.find((x:any)=>x&&!x.accepted);
 useEffect(()=>{if(state?.discovery_completed&&state?.tour_completed&&!legalUnavailable&&!d)onDone()},[state,legalUnavailable,d]);
 const isDiscovery=!state?.discovery_completed,items=isDiscovery?discovery:session.role==='staff'?[['📊','Mon espace','Retrouvez votre site et vos opérations autorisées.'],...tour.slice(1)]:tour,item=items[Math.min(step,items.length-1)];
 return <main><header><img src='/bootik-logo.jpg' alt='BOOTIK'/><h1>Bienvenue dans BOOTIK</h1></header><article aria-label="Première connexion">
  {!state?<><p>{busy?'Chargement…':msg}</p><button disabled={busy} onClick={load}>Réessayer</button></>
  :legalUnavailable?<><h2>Documents requis indisponibles</h2><p role="alert">La première connexion reprendra quand les documents BOOTIK seront disponibles.</p><button disabled={busy} onClick={load}>Réessayer</button></>
  :d?<><h2 id="bootik-legal-title">{d.kind==='terms'?'Conditions d’utilisation':'Politique de confidentialité'}</h2><p>Version {d.version} · {d.locale}</p><pre role="region" aria-labelledby="bootik-legal-title" tabIndex={0} lang={d.locale} style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'45vh',overflow:'auto'}}>{d.text}</pre><button disabled={busy} onClick={()=>complete({step:'legal',kind:d.kind,version:d.version,sha256:d.sha256,locale:d.locale,accepted:true})}>J’accepte ce document</button></>
  :<><p>{step+1} / {items.length}</p><p aria-hidden="true">{item[0]}</p><h2>{item[1]}</h2><p>{item[2]}</p>{step>0&&<button disabled={busy} onClick={()=>P(step-1)}>Précédent</button>}<button disabled={busy} onClick={()=>complete({step:isDiscovery?'discovery':'tour'})}>{isDiscovery?'Passer la découverte':'Passer le tutoriel'}</button><button disabled={busy} onClick={()=>step===items.length-1?complete({step:isDiscovery?'discovery':'tour'}):P(step+1)}>{step===items.length-1?(isDiscovery?'Commencer':'Terminer'):(isDiscovery?'Suivant':'J’ai compris')}</button></>}
  <p role="status">{msg}</p><button disabled={busy} onClick={onLogout}>Se déconnecter</button></article></main>
}
