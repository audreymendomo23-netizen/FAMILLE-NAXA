import React,{useState} from "react";
import "./account-experience.css";
export function PersonalActions({en,onNavigate,onLogout,largeText,onLargeText,preferenceStatus}:{en:boolean;onNavigate:(id:string)=>void;onLogout?:()=>void;largeText:boolean;onLargeText:(v:boolean)=>void;preferenceStatus?:string}){
 const t=(fr:string,eng:string)=>en?eng:fr;
 return <section className="zp-personal-actions" aria-label={t("Mon compte","My account")}>
  <h3>{t("Préférences et assistance","Preferences and help")}</h3>
  <label><input type="checkbox" checked={largeText} onChange={e=>onLargeText(e.target.checked)}/>{t("Agrandir le texte","Larger text")}</label>{preferenceStatus&&<small>{preferenceStatus}</small>}
  <button type="button" onClick={()=>onNavigate("tickets")}>{t("FAQ et historique de mes demandes","FAQ and support history")}</button>
  <button type="button" onClick={()=>onNavigate("notifications")}>{t("Mes notifications","My notifications")}</button>
  {onLogout&&<button type="button" onClick={onLogout}>{t("Déconnexion","Sign out")}</button>}
 </section>
}
export function SupportWidget({en,onOpen}:{en:boolean;onOpen:()=>void}){
 const [open,O]=useState(false);const t=(fr:string,eng:string)=>en?eng:fr;
 return <aside className="zp-support-widget" aria-label={t("Assistance NAXA","NAXA support")}>
  {open&&<section className="zp-support-card" aria-label={t("Aide et assistance","Help and support")}>
   <h3>{t("Assistance NAXA","NAXA support")}</h3>
   <p>{t("Consultez les réponses fréquentes, créez une demande et suivez son transfert au support central.","Find answers, create a request and track its forwarding to central support.")}</p>
   <p>{t("Conversation instantanée avec un agent non confirmée.","Instant conversation with an agent is not confirmed.")}</p>
   <button type="button" onClick={()=>{O(false);onOpen()}}>{t("Ouvrir mes demandes","Open my requests")}</button>
  </section>}
  <button type="button" className="zp-support-launch" aria-expanded={open} onClick={()=>O(v=>!v)}>{open?t("Fermer l’assistance","Close support"):t("Assistance NAXA","NAXA support")}</button>
 </aside>
}
