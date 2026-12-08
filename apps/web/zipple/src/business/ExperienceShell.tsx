import React from "react";
import "./experience-shell.css";
export type Destination={id:string;label:string};
export type ExperienceGroup={title:string;ids:string[]};
export function experienceProfile(role:string,roles:string[],en:boolean){
 const t=(fr:string,eng:string)=>en?eng:fr;
 const service=roles.includes("server")||roles.includes("floor"),cash=roles.includes("cashier");
 if(role==="promoteur")return {title:t("Espace promoteur","Owner workspace"),intro:t("Pilotez votre activité","Manage your business"),priority:["home","pilotage","orders","erp"]};
 if(role==="manager")return {title:t("Espace responsable","Manager workspace"),intro:t("Organisez votre service","Organize your service"),priority:["home","orders","team","pilotage"]};
 if(service&&cash)return {title:t("Service et caisse","Service and checkout"),intro:t("Retrouvez vos tâches du service","Your service tasks"),priority:["orders","tables","cash","support"]};
 if(service)return {title:t("Espace service","Service workspace"),intro:t("Suivez vos tables et commandes","Follow your tables and orders"),priority:["orders","tables","floor","support"]};
 if(cash)return {title:t("Espace caisse","Checkout workspace"),intro:t("Retrouvez vos encaissements et ventes","Your payments and sales"),priority:["cash","orders","profile","attendance"]};
 return {title:t("Mon espace professionnel","My workspace"),intro:t("Retrouvez vos tâches et votre équipe","Your tasks and team"),priority:["station","missions","attendance","profile"]};
}
export function ExperienceNavigation({profile,destinations,groups,active,onNavigate,en}:{profile:ReturnType<typeof experienceProfile>;destinations:Destination[];groups:ExperienceGroup[];active:string;onNavigate:(id:string)=>void;en:boolean}){
 const quick=profile.priority.flatMap(id=>destinations.filter(d=>d.id===id)).slice(0,4);
 const rest=groups.map(g=>({...g,entries:destinations.filter(d=>g.ids.includes(d.id)&&!quick.some(q=>q.id===d.id))})).filter(g=>g.entries.length);
 const other=destinations.filter(d=>!quick.some(q=>q.id===d.id)&&!rest.some(g=>g.entries.some(e=>e.id===d.id)));
 const button=(d:Destination)=><button type="button" key={d.id} aria-pressed={active===d.id} onClick={()=>onNavigate(d.id)}>{d.label}</button>;
 return <nav className="business-tabs zp-experience-nav" aria-label={en?"Workspace navigation":"Navigation métier"}>
  {quick.length>0&&<section className="zp-priority-nav"><h3>{en?"Your essentials":"Vos essentiels"}</h3>{quick.map(button)}</section>}
  {rest.map(g=><details key={g.title} open={g.entries.some(d=>d.id===active)||undefined} className="zp-nav-category"><summary>{g.title}<span>{g.entries.length}</span></summary><div>{g.entries.map(button)}</div></details>)}
  {other.length>0&&<details className="zp-nav-category" open={other.some(d=>d.id===active)||undefined}><summary>{en?"Other destinations":"Autres destinations"}</summary><div>{other.map(button)}</div></details>}
 </nav>
}
export function ExperienceHeading({profile,mode,online,en,onRefresh,busy}:{profile:ReturnType<typeof experienceProfile>;mode:string;online:boolean;en:boolean;onRefresh:()=>void;busy:boolean}){
 return <header className="zipple-workspace-heading zp-experience-heading">
 <div><span className="zp-experience-eyebrow" data-testid="zipple-site-mode">{mode}</span><h2>{profile.title}</h2><p>{profile.intro}</p></div>
 <div className="zp-experience-actions"><span className="zp-connection" data-online={online}>{online?(en?"Connected":"Connecté"):(en?"Offline":"Hors connexion")}</span><button type="button" disabled={busy||!online} onClick={onRefresh}>{en?"Refresh":"Actualiser"}</button></div>
 </header>
}
