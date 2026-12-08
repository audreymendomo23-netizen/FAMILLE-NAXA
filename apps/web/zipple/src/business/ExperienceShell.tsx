import React from "react";
import "./experience-shell.css";
export type Destination={id:string;label:string};
export type ExperienceGroup={title:string;ids:string[]};
export type ExperienceCapabilities={station:boolean;courier:boolean;posts:string[]};
export const emptyCapabilities:ExperienceCapabilities={station:false,courier:false,posts:[]};
export function experienceAccess(role:string,roles:string[],space:string|undefined,cap:ExperienceCapabilities,id:string,portalAllowed:boolean,commerceAllowed:boolean){
 const manager=role==="promoteur"||role==="manager";
 const service=roles.includes("server")||roles.includes("floor"),cash=roles.includes("cashier");
 if(id==="delivery")return space==="restaurant"&&role==="promoteur";
 if(id==="missions")return space!=="snack_bar"&&((manager&&space==="restaurant")||(role==="staff"&&cap.courier));
 if(portalAllowed)return manager||role==="staff";
 if(commerceAllowed)return manager;
 if(role!=="staff"&&!manager)return false;
 switch(id){
 case "home":case "attendance":return true;
 case "orders":return manager||service||cash;
 case "tables":case "support":return manager||service;
 case "floor":return manager||service||cash; // existing bill capability; reservations still require floor
 case "cash":return manager||cash;
 case "station":return manager||cap.station;
 case "catalog":case "erp":case "crm":case "pilotage":case "billing":return manager;
 default:return false;
 }
}
// Positive evidence comes from the independent, scoped mission endpoint, not order access.
export function courierEvidence(mode:string|undefined,response:any){return mode!=="snack_bar"&&response?.restaurant===true&&response?.can_courier===true}
export function homeDestinations(profile:{priority:string[]},available:string[]){
 return [...new Set(profile.priority)].filter(id=>id!=="home"&&id!=="profile"&&available.includes(id)).slice(0,3);
}
export function experienceProfile(role:string,roles:string[],en:boolean,cap:ExperienceCapabilities=emptyCapabilities){
 const t=(fr:string,eng:string)=>en?eng:fr;
 const service=roles.includes("server")||roles.includes("floor"),cash=roles.includes("cashier");
 if(role==="promoteur")return {title:t("Espace promoteur","Owner workspace"),intro:t("Pilotez votre activité","Manage your business"),priority:["home","pilotage","orders","erp"]};
 if(role==="manager")return {title:t("Espace responsable","Manager workspace"),intro:t("Organisez votre service","Organize your service"),priority:["home","orders","team","pilotage"]};
 if(service&&cash)return {title:t("Service et caisse","Service and checkout"),intro:t("Retrouvez vos tâches du service","Your service tasks"),priority:["home","orders","tables","cash"]};
 if(service)return {title:t("Espace service","Service workspace"),intro:t("Suivez vos tables et commandes","Follow your tables and orders"),priority:["home","orders","tables","support"]};
 if(cash)return {title:t("Espace caisse","Checkout workspace"),intro:t("Retrouvez vos encaissements et ventes","Your payments and sales"),priority:["home","cash","orders","attendance"]};
 if(cap.station&&cap.courier)return {title:t("Préparation et livraison","Preparation and delivery"),intro:t("Retrouvez vos tâches attribuées","Your assigned tasks"),priority:["home","station","missions","attendance"]};
 if(cap.station){
  const kitchen=cap.posts.includes("kitchen"),bar=cap.posts.includes("bar"),snack=cap.posts.includes("snack");
  const title=kitchen&&!bar&&!snack?t("Espace cuisine","Kitchen workspace"):bar&&!kitchen&&!snack?t("Espace bar","Bar workspace"):snack&&!kitchen&&!bar?t("Préparation Snack-Bar","Snack preparation"):t("Espace préparation","Preparation workspace");
  return {title,intro:t("Suivez les préparations de vos postes","Follow your assigned stations"),priority:["home","station","attendance","notifications"]};
 }
 if(cap.courier)return {title:t("Espace livreur","Courier workspace"),intro:t("Retrouvez vos missions attribuées","Follow your assigned missions"),priority:["home","missions","attendance","notifications"]};
 return {title:t("Mon espace professionnel","My workspace"),intro:t("Retrouvez vos tâches et votre équipe","Your tasks and team"),priority:["home","attendance","notifications","planning"]};
}
// Focus changes presentation only; the complete set of authorized destinations stays reachable.
export function experienceFocuses(role:string,roles:string[],cap:ExperienceCapabilities,en:boolean){
 if(role!=="staff")return [];
 const result:{id:string;profile:ReturnType<typeof experienceProfile>}[]=[];
 if(roles.includes("server")||roles.includes("floor"))result.push({id:"service",profile:experienceProfile(role,roles.filter(r=>r==="server"||r==="floor"),en)});
 if(roles.includes("cashier"))result.push({id:"cash",profile:experienceProfile(role,["cashier"],en)});
 if(cap.station)result.push({id:"station",profile:experienceProfile(role,[],en,{...cap,courier:false})});
 if(cap.courier)result.push({id:"courier",profile:experienceProfile(role,[],en,{station:false,courier:true,posts:[]})});
 return result;
}
export function ExperienceNavigation({profile,destinations,groups,active,onNavigate,en}:{profile:ReturnType<typeof experienceProfile>;destinations:Destination[];groups:ExperienceGroup[];active:string;onNavigate:(id:string)=>void;en:boolean}){
 const unique=[...new Map(destinations.map(d=>[d.id,d])).values()];
 const quick=[...new Set(profile.priority)].filter(id=>id!=="profile").flatMap(id=>unique.filter(d=>d.id===id)).slice(0,4);
 const assigned=new Set(quick.map(d=>d.id));assigned.add("profile");
 const rest=groups.map(g=>{const entries=unique.filter(d=>!assigned.has(d.id)&&g.ids.includes(d.id));entries.forEach(d=>assigned.add(d.id));return {...g,entries}}).filter(g=>g.entries.length);
 const other=unique.filter(d=>!assigned.has(d.id));
 const button=(d:Destination)=><button type="button" key={d.id} aria-pressed={active===d.id} aria-current={active===d.id?"page":undefined} onClick={()=>onNavigate(d.id)}>{d.label}</button>;
 return <nav className="business-tabs zp-experience-nav" aria-label={en?"Workspace navigation":"Navigation métier"}>
  {quick.length>0&&<section className="zp-priority-nav"><h3>{en?"Your essentials":"Vos essentiels"}</h3>{quick.map(button)}</section>}
  {rest.map(g=><details key={g.title} open={g.entries.some(d=>d.id===active)||undefined} className="zp-nav-category"><summary>{g.title}<span>{g.entries.length}</span></summary><div>{g.entries.map(button)}</div></details>)}
  {other.length>0&&<details className="zp-nav-category" open={other.some(d=>d.id===active)||undefined}><summary>{en?"Other destinations":"Autres destinations"}</summary><div>{other.map(button)}</div></details>}
 </nav>
}
// Presentation only: do not manufacture a destination or operational metric.
export function ExperienceHome({actions,en,onNavigate}:{actions:{id:string;title:string;desc:string}[];en:boolean;onNavigate:(id:string)=>void}){
 return <section className="zp-home-actions" aria-label={en?"Your essential actions":"Vos actions essentielles"}>
 <h3>{en?"Your essentials":"Vos essentiels"}</h3>
 {actions.length===0?<p>{en?"Your assigned workspaces are available in the menu.":"Vos espaces attribués sont disponibles dans le menu."}</p>:<div className="zipple-home-grid zp-bento-grid">{actions.slice(0,3).map((x,i)=><button type="button" className="zipple-home-card zp-action-card" data-primary={i===0} key={x.id} onClick={()=>onNavigate(x.id)}><span className="zp-action-kicker">{i===0?(en?"Start here":"À portée de main"):(en?"Quick access":"Accès rapide")}</span><strong>{x.title}</strong><span>{x.desc}</span><span className="zp-action-arrow" aria-hidden="true">↗</span></button>)}</div>}
 </section>
}
export function ExperienceHeading({profile,mode,online,en,onRefresh,busy,onProfile,photo}:{profile:ReturnType<typeof experienceProfile>;mode:string;online:boolean;en:boolean;onRefresh:()=>void;busy:boolean;onProfile?:()=>void;photo?:string|null}){
 return <header className="zipple-workspace-heading zp-experience-heading">
 <img className="zp-experience-photo" src="/zipple-restaurant-bar.webp" alt="" aria-hidden="true" decoding="async"/><div className="zp-experience-copy"><span className="zp-experience-eyebrow" data-testid="zipple-site-mode">{mode}</span><h2>{profile.title}</h2><p>{profile.intro}</p></div>
 <div className="zp-experience-actions">{onProfile&&<button type="button" className="zp-profile-entry" aria-label={en?"My profile":"Mon profil"} onClick={onProfile}>{photo?<img className="zp-avatar-small" src={"data:image/jpeg;base64,"+photo} alt="" width={32} height={32}/>:<span aria-hidden="true">●</span>} {en?"My profile":"Mon profil"}</button>}<span className="zp-connection" data-online={online}>{online?(en?"Connected":"Connecté"):(en?"Offline":"Hors connexion")}</span><button type="button" disabled={busy||!online} onClick={onRefresh}>{en?"Refresh":"Actualiser"}</button></div>
 </header>
}
