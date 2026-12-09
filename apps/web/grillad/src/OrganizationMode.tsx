import React,{useState,useEffect,useRef} from 'react';
import {organizationPreference,preferenceKey} from './organization-mode.mjs';
const labels:Record<string,string>={solo:'Je travaille seul',team:'Je travaille avec une équipe',multisite:'Je gère plusieurs points de vente'};
export function OrganizationMode({context,user,org,site,disabled,navigate,request}:{context:any;user:string;org:string;site:string;disabled:boolean;navigate:(page:string)=>void;request:(body:any)=>Promise<any>}){
 const key=preferenceKey(user,org);
 const [choice,C]=useState(()=>{try{return key?localStorage.getItem(key)??'':''}catch{return ''}});
 const [editing,E]=useState(!choice),[revision,R]=useState<number|null>(null),[loading,L]=useState(true),[uncertain,U]=useState(false),[message,M]=useState('');
 const requestRef=useRef(request);requestRef.current=request;
 const live=useRef(0);
 useEffect(()=>{const generation=++live.current;R(null);L(true);U(false);M('');
  requestRef.current({action:'organization_preference_get'}).then(v=>{
   if(live.current!==generation)return;
   if(!Number.isInteger(v?.revision)||v.revision<0||(v.mode!==null&&!Object.hasOwn(labels,v.mode)))throw Error('INVALID_PREFERENCE');
   R(v.revision);C(v.mode??'');E(!v.mode);
   try{if(key){if(v.mode)localStorage.setItem(key,v.mode);else localStorage.removeItem(key)}}catch{}
  }).catch(()=>{if(live.current===generation)M('Synchronisation indisponible. Le mode affiché reste local.')}).finally(()=>{if(live.current===generation)L(false)});
  return()=>{live.current++};
 },[key,site]);
 const mode=organizationPreference(context,choice);
 async function save(m:string){
  if(disabled||loading||uncertain||!context.modes.includes(m))return;
  if(revision===null){C(m);E(false);try{if(key)localStorage.setItem(key,m)}catch{};M('Préférence locale, non synchronisée.');return}
  const generation=live.current;L(true);M('');
  try{const v=await requestRef.current({action:'organization_preference_set',mode:m,revision});if(live.current!==generation)return;if(v?.mode!==m||!Number.isInteger(v.revision)||v.revision<revision)throw Error('INVALID_PREFERENCE_RECEIPT');C(m);R(v.revision);E(false);try{if(key)localStorage.setItem(key,m)}catch{};M('Préférence synchronisée.')}
  catch{if(live.current===generation){U(true);M('Modification non confirmée. Actualisez pour vérifier le mode enregistré.')}}finally{if(live.current===generation)L(false)}
 }
 if(!mode)return null;
 return <article aria-label="Mode d’organisation"><h2>Comment travaillez-vous ?</h2><p>{labels[mode]}{mode==='multisite'?' · '+(context.centralized?'Centralisé':'Indépendant'):''}</p>{context.actual==null?<p>Organisation en cours de vérification.</p>:<p>{context.sites} point(s) autorisé(s)</p>}<button type="button" disabled={disabled||loading} onClick={()=>E(!editing)}>{editing?'Fermer':'Modifier le mode'}</button>{editing&&<div role="group" aria-label="Choix du mode">{context.modes.map((m:string)=><button type="button" key={m} disabled={disabled||loading||uncertain||(context.actual==='multisite'&&m!=='multisite')||(context.actual==='team'&&m==='solo')} aria-pressed={mode===m} onClick={()=>void save(m)}>{labels[m]}</button>)}</div>}<div>{mode==='solo'?<><button type="button" disabled={disabled} onClick={()=>navigate('Ventes')}>Accéder à la vente</button><button type="button" disabled={disabled} onClick={()=>navigate('Équipe')}>Ajouter un collaborateur</button></>:<button type="button" disabled={disabled} onClick={()=>navigate('Équipe')}>Gérer les collaborateurs</button>}{mode==='multisite'&&<><button type="button" disabled={disabled} onClick={()=>navigate('Profil')}>Gérer les points de vente</button><button type="button" disabled={disabled} onClick={()=>navigate('Rapports')}>Consulter les résultats</button></>}</div>{message&&<p role="status">{message}</p>}<small>Le mode de présentation ne modifie ni les droits ni la formule.</small></article>
}
