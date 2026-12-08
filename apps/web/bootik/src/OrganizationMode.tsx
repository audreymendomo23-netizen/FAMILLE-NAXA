import React,{useState} from 'react';import{MultisiteSummary}from './MultisiteSummary';
import{organizationModes,organizationMode,authorizedSiteSelection,readModePreference,writeModePreference}from './organization-mode.mjs';
export function OrganizationMode({base,session,role,organization,member,sites,site,available,onNavigate,onSite,busy}:{base:string,session:any,role:string,organization:string,member:string,sites:{id:string,name:string}[],site:string,available:[string,string,string][],onNavigate:(route:string)=>void,onSite:(site:string)=>void,busy:boolean}){
 const [selected,S]=useState(()=>{try{return readModePreference(window.localStorage,organization,member)}catch{return ''}});
 const choices=organizationModes(role);if(!choices.length)return null;
 const current=organizationMode(role,selected,available.map(r=>r[0]));
 return <article className="bootik-org-mode"><h2>Comment travaillez-vous ?</h2><p>Choisissez votre mode de travail. Vous pourrez le modifier sans changer de compte, d’abonnement ou de données.</p>
 <div role="group" aria-label="Mode d’organisation" className="bootik-org-choices">{choices.map(m=><button type="button" key={m.id} aria-pressed={selected===m.id} onClick={()=>{S(m.id);try{writeModePreference(window.localStorage,organization,member,m.id)}catch{}}}><strong>{m.title}</strong><span>{m.description}</span></button>)}</div>
 {current&&<section><h3>{current.title}</h3><div className="bootik-quick-links">{current.quick.map(id=><button type="button" key={id} onClick={()=>onNavigate(id)}>{available.find(r=>r[0]===id)?.[1]}</button>)}</div>
 {selected==='multisite'&&<><h4>Mes établissements autorisés ({sites.length})</h4>{sites.map(s=><button type="button" key={s.id} disabled={busy||site===s.id} onClick={()=>{const id=authorizedSiteSelection(sites,s.id);if(id)onSite(id)}}>{s.name}{site===s.id?' — Site actif':''}</button>)}<p>Les sites supplémentaires sont ajoutés par le parcours d’administration autorisé.</p><MultisiteSummary base={base} session={session}/></>}
 </section>}<small>Préférence de présentation mémorisée sur cet appareil si disponible, sans modification des habilitations.</small></article>
}
