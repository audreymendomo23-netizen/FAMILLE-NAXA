import React,{useState} from 'react';
import{organizationModes,organizationMode,authorizedSiteSelection}from './organization-mode.mjs';
export function OrganizationMode({role,sites,site,available,onNavigate,onSite,busy}:{role:string,sites:{id:string,name:string}[],site:string,available:[string,string,string][],onNavigate:(route:string)=>void,onSite:(site:string)=>void,busy:boolean}){
 const [selected,S]=useState('');
 const choices=organizationModes(role);if(!choices.length)return null;
 const current=organizationMode(role,selected,available.map(r=>r[0]));
 return <article className="bootik-org-mode"><h2>Comment travaillez-vous ?</h2><p>Choisissez votre mode de travail. Vous pourrez le modifier sans changer de compte, d’abonnement ou de données.</p>
 <div role="group" aria-label="Mode d’organisation" className="bootik-org-choices">{choices.map(m=><button type="button" key={m.id} aria-pressed={selected===m.id} onClick={()=>S(m.id)}><strong>{m.title}</strong><span>{m.description}</span></button>)}</div>
 {current&&<section><h3>{current.title}</h3><div className="bootik-quick-links">{current.quick.map(id=><button type="button" key={id} onClick={()=>onNavigate(id)}>{available.find(r=>r[0]===id)?.[1]}</button>)}</div>
 {selected==='multisite'&&<><h4>Mes établissements autorisés ({sites.length})</h4>{sites.map(s=><button type="button" key={s.id} disabled={busy||site===s.id} onClick={()=>{const id=authorizedSiteSelection(sites,s.id);if(id)onSite(id)}}>{s.name}{site===s.id?' — Site actif':''}</button>)}<p>Les sites supplémentaires sont ajoutés par le parcours d’administration autorisé.</p></>}
 </section>}<small>Préférence de présentation pour cette session, sans modification des habilitations.</small></article>
}
