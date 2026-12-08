import {FinanceRead,SalesRead} from "./SpecialistOffice";
import {SpecialistCounts,SpecialistTask} from "./SpecialistOperations";
import {SpecialistReceipts} from "./SpecialistReceipts";
import React,{useEffect,useState,useRef} from "react";
import {businessRequest} from "./client";
import {specialistDashboardLabels,type DashboardContext} from "./ExperienceShell";
const roles=["stock","plonge","security","accountant","sales"] as const;
type SpecialistRole=typeof roles[number];
const labels:Record<SpecialistRole,[string,string]>={stock:["Gestionnaire de stock","Stock manager"],plonge:["Plonge","Dishwashing"],security:["Sécurité","Security"],accountant:["Comptable","Accountant"],sales:["Commercial","Salesperson"]};
export function specialistRoleAllowed(role:SpecialistRole,space:string){return !["plonge","sales"].includes(role)||space==="restaurant"}
export function specialistRoles(data:any):SpecialistRole[]{return roles.filter(r=>Array.isArray(data?.roles)&&data.roles.includes(r)&&specialistRoleAllowed(r,data.space))}
export function SpecialistWorkspace({base,token,site,role,online,en,onContext}:{base:string;token:string;site:string;role:string;online:boolean;en:boolean;onContext?:(value:DashboardContext|null)=>void}){
 const [data,D]=useState<any>(null),[error,E]=useState(false),[busy,B]=useState(false),[member,M]=useState(""),[selected,S]=useState<SpecialistRole>("stock"),[refresh,R]=useState(0);
 const live=useRef(0),locked=useRef(false);
 const t=(a:string,b:string)=>en?b:a;
 const name=(r:SpecialistRole)=>labels[r][en?1:0];
 const call=async(action:string,body:Record<string,unknown>={})=>{if(!online)throw Error("OFFLINE");return (await businessRequest(base,action,{...body,site_id:site},token)).data};
 useEffect(()=>{const id=++live.current;D(null);E(false);B(false);locked.current=false;M("");
  if(!online)return;
  async function load(){try{const v=(await businessRequest(base,"specialist_workspace",{site_id:site},token)).data;if(!v||!Array.isArray(v.roles)||!Array.isArray(v.stock)||!Array.isArray(v.tasks)||!Array.isArray(v.members)||!Array.isArray(v.grants)||!Array.isArray(v.sites))throw Error("UNCONFIRMED");if(id===live.current){D(v);E(false)}}catch{if(id===live.current){D(null);E(true)}}}
  void load();const timer=setInterval(load,15000);
  return()=>{++live.current;clearInterval(timer)};
 },[base,token,site,online,refresh]);
 useEffect(()=>{
  if(!onContext)return;
  if(!online||!data||!["restaurant","snack_bar"].includes(data.space)){onContext(null);return}
  onContext({space:data.space,roles:role==="staff"?specialistRoles(data):[],siteCount:role==="promoteur"?new Set(data.sites.map((s:any)=>s.id).filter((id:unknown)=>typeof id==="string"&&id)).size:0});
  return()=>onContext(null);
 },[data,role,online,onContext]);
 async function grant(id:string,r:SpecialistRole,enabled:boolean){
  if(!online||role!=="promoteur"||locked.current||enabled&&(!data?.can_grant||!specialistRoleAllowed(r,data.space)))return;
  locked.current=true;B(true);E(false);const generation=live.current;
  try{const response=await businessRequest(base,"specialist_grant",{site_id:site,member_id:id,role:r,enabled},token);if(response.data!==true)throw Error("UNCONFIRMED");if(generation===live.current)R(x=>x+1)}
  catch{if(generation===live.current){E(true);D(null)}}finally{if(generation===live.current){B(false);locked.current=false}}
 }
 if(!online)return null;
 if(!data)return error?<p role="status">{t("Affectations spécialisées non confirmées.","Specialist assignments unconfirmed.")} <button type="button" onClick={()=>R(x=>x+1)}>{t("Actualiser","Refresh")}</button></p>:null;
 if(role==="manager")return <><SpecialistCounts call={call} en={en} manage/><SpecialistReceipts call={call} en={en} manage/>{data.space==="restaurant"&&<SalesRead key={site+":"+token} call={call} en={en} manage/>}</>;
 if(role==="promoteur")return <section className="business-panel" aria-label={t("Affectations et établissements","Assignments and sites")}>
  <h3>{t("Affectations métier","Business assignments")}</h3>
  <p>{t("Les affectations n’accordent aucun droit d’encaissement. Le comptable dispose de lectures financières dédiées.","Assignments never grant collection rights. Accountants have dedicated financial read access.")}</p>
  {data.can_grant&&<><label>{t("Employé","Employee")}<select value={member} disabled={busy} onChange={e=>M(e.target.value)}><option value="">—</option>{data.members.map((m:any)=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label><label>{t("Métier","Assignment")}<select value={selected} disabled={busy} onChange={e=>S(e.target.value as SpecialistRole)}>{roles.filter(r=>specialistRoleAllowed(r,data.space)).map(r=><option key={r} value={r}>{name(r)}</option>)}</select></label><button type="button" disabled={busy||!data.members.some((m:any)=>m.id===member)||!specialistRoleAllowed(selected,data.space)} onClick={()=>void grant(member,selected,true)}>{t("Attribuer","Assign")}</button></>}
  {data.grants.filter((g:any)=>roles.includes(g.role)&&(g.role!=="sales"||data.space==="restaurant")).map((g:any)=><div key={g.member_id+g.role}><strong>{data.members.find((m:any)=>m.id===g.member_id)?.label??g.member_id} · {name(g.role)}</strong><button type="button" disabled={busy} onClick={()=>void grant(g.member_id,g.role,false)}>{t("Retirer cette affectation","Revoke assignment")}</button></div>)}
  <SpecialistCounts call={call} en={en} manage/><SpecialistReceipts call={call} en={en} manage/>{data.space==="restaurant"&&<SalesRead key={site+":"+token} call={call} en={en} manage/>}<FinanceRead call={call} en={en} multisite/>
  <h3>{t("Mes établissements autorisés","My authorized sites")}</h3>{data.sites.map((s:any)=><p key={s.id}>{s.name} · {s.space==="snack_bar"?"Snack-Bar":s.space==="restaurant"?"Restaurant-Bar":t("À configurer","Not configured")}</p>)}
 </section>;
 const assigned=specialistRoles(data);if(!assigned.length)return null;
 return <section className="business-panel zp-specialist-home" aria-label={t("Mes affectations métier","My business assignments")}>
 <h2>{t("Mes espaces métier","My specialist workspaces")}</h2>
 {assigned.map(r=><section className="zp-specialist-card" data-assignment={r} key={site+":"+token+":"+data.space+":"+r}><header><span className="zp-action-kicker">{t("Mon activité","My assignment")}</span><h3>{name(r)}</h3><p>{specialistDashboardLabels[r][en?3:2]}</p></header>
 {r==="accountant"?<FinanceRead call={call} en={en}/>:r==="sales"?<SalesRead call={call} en={en} manage={false}/>:r==="stock"?<><p className="zp-specialist-summary">{data.stock.length} {t("articles dans votre périmètre","items in your scope")}</p>{data.stock.length===0&&<p>{t("Aucun article enregistré.","No stock items recorded.")}</p>}{data.stock.map((x:any)=><div key={x.id}><strong>{x.name}</strong><p>{Number(x.available_milli)/1000} {x.unit} · {Number(x.available_milli)<=Number(x.reorder_milli)?t("Au seuil","At threshold"):t("Disponible","Available")}</p></div>)}<SpecialistCounts call={call} en={en} manage={false}/><SpecialistReceipts call={call} en={en} manage={false}/></>:<>{data.tasks.filter((x:any)=>r==="security"?x.category==="safety":["plonge","cleaning"].includes(x.category)).map((x:any)=><SpecialistTask key={x.id+":"+x.state} task={x} role={r} call={call} en={en} onChange={()=>R(v=>v+1)}/>)}<p>{t("Consultez également vos tâches et consignes dans les espaces personnels.","See your personal workspaces for assignments and instructions.")}</p></>}
 </section>)}
 <button type="button" onClick={()=>R(x=>x+1)}>{t("Actualiser","Refresh")}</button></section>
}
