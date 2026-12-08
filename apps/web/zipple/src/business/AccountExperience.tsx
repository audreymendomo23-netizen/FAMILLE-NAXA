import {supportDraft,submitSupportDraft} from "./central-support-request.mjs";
import React,{useRef,useState} from "react";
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
export function SupportWidget({en,onOpen,call,online=true}:{en:boolean;onOpen:()=>void;call?:(a:string,b?:Record<string,unknown>)=>Promise<any>;online?:boolean}){
 const [open,O]=useState(false),[subject,S]=useState(""),[description,D]=useState(""),[category,C]=useState("account"),[consent,A]=useState(false),[busy,B]=useState(false),[status,T]=useState(""),[pending,P]=useState(false);
 const saved=useRef<ReturnType<typeof supportDraft>|null>(null),lock=useRef(false);
 const t=(fr:string,eng:string)=>en?eng:fr;
 async function send(){
  if(!call||!online||lock.current||!consent)return;
  lock.current=true;B(true);T("");
  try{
   if(!saved.current){saved.current=supportDraft({subject,description,category,consent});P(true)}
   await submitSupportDraft(call,saved.current);saved.current=null;P(false);S("");D("");A(false);T("queued");
  }catch{T(saved.current?.ticket?"forward_retry":"create_retry")}
  finally{lock.current=false;B(false)}
 }
 return <aside className="zp-support-widget" aria-label={t("Assistance NAXA","NAXA support")}>
  {open&&<section className="zp-support-card" aria-label={t("Aide et assistance","Help and support")}>
   <h3>{t("Assistance NAXA","NAXA support")}</h3>
   <p>{t("Envoyez une demande au support central. Ne partagez jamais de mot de passe ni de code confidentiel.","Send a request to central support. Never share passwords or confidential codes.")}</p>
   <p>{t("Conversation instantanée avec un agent non confirmée.","Instant conversation with an agent is not confirmed.")}</p>
   {call&&<form onSubmit={e=>{e.preventDefault();void send()}}>
    <label>{t("Motif","Category")}<select value={category} disabled={pending||busy} onChange={e=>C(e.target.value)}>{[["account","Compte","Account"],["payment","Paiement","Payment"],["technical","Technique","Technical"],["other","Autre","Other"]].map(([id,fr,eng])=><option key={id} value={id}>{t(fr,eng)}</option>)}</select></label>
    <label>{t("Sujet","Subject")}<input required maxLength={160} value={subject} disabled={pending||busy} onChange={e=>S(e.target.value)}/></label>
    <label>{t("Votre message","Your message")}<textarea required maxLength={1000} value={description} disabled={pending||busy} onChange={e=>D(e.target.value)}/></label>
    <label className="zp-support-consent"><input type="checkbox" checked={consent} disabled={pending||busy} onChange={e=>A(e.target.checked)}/>{t("J’autorise le transfert de cette demande à NAXA.","I authorize forwarding this request to NAXA.")}</label>
    <button type="submit" disabled={!online||busy||!subject.trim()||!description.trim()||!consent}>{pending?t("Réessayer la transmission","Retry request"):t("Envoyer ma demande","Send request")}</button>
    {status&&<p role="status">{status==="queued"?t("Demande enregistrée pour transmission. Réception NAXA non encore confirmée.","Request queued for forwarding. NAXA receipt not yet confirmed."):status==="forward_retry"?t("Ticket créé. Transmission non confirmée ; réessayez sans recréer le ticket.","Ticket created. Forwarding unconfirmed; retry without recreating it."):t("Création non confirmée. Réessayez la même demande.","Creation unconfirmed. Retry the same request.")}</p>}
   </form>}
   <button type="button" disabled={busy} onClick={()=>{O(false);onOpen()}}>{t("Ouvrir mes demandes","Open my requests")}</button>
  </section>}
  <button type="button" className="zp-support-launch" disabled={busy} aria-expanded={open} onClick={()=>O(v=>!v)}>{open?t("Fermer l’assistance","Close support"):t("Assistance NAXA","NAXA support")}</button>
 </aside>
}
