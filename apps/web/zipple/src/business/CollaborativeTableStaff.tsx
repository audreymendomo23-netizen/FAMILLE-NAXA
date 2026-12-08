import React,{useRef,useState} from "react";
import {ParticipantReview} from "./ParticipantReview";
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
export const validAdmissionChallenge=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.trim());
export function CollaborativeTableStaff({sessionId,call,en,disabled,canRecover=false}:{sessionId:string;call:Call;en:boolean;disabled:boolean;canRecover?:boolean}){
 const [active,A]=useState(false),[activateConsent,AC]=useState(false),[present,P]=useState(false),[challenge,C]=useState(""),[busy,B]=useState(false),[status,S]=useState("");
 const lock=useRef(false), recovery=useRef<Record<string,unknown>|null>(null);
 const [reason,Reason]=useState(""),[replace,Replace]=useState(false),[uncertain,U]=useState(false);
 const t=(fr:string,eng:string)=>en?eng:fr;
 async function submit(approval:boolean){
  if(disabled||lock.current||uncertain||(!approval&&!activateConsent)||(approval&&(!active||!present||!validAdmissionChallenge(challenge))))return;
  lock.current=true;B(true);S("");
  try{
   const result=await call(approval?"collaboration_approve":"collaboration_activate",{table_session_id:sessionId,...(approval?{challenge:challenge.trim()}:{})});
   if(result!==true)throw Error("UNCONFIRMED");
   if(approval){C("");P(false);S("approved")}else{A(true);AC(false);S("active")}
  }catch{S("unconfirmed")}finally{lock.current=false;B(false)}
 }
 async function recover(){
  if(!canRecover||disabled||lock.current||!active||(!recovery.current&&(!present||!replace||!validAdmissionChallenge(challenge)||reason.trim().length<5)))return;
  if(!recovery.current)recovery.current={table_session_id:sessionId,challenge:challenge.trim(),request_id:crypto.randomUUID(),reason:reason.trim()};
  const body=recovery.current;lock.current=true;B(true);U(true);S("");
  try{
   // Server approves and replaces atomically; physical presence attested above.
   if(await call("collaboration_recover",body)!==true)throw Error("UNCONFIRMED");
   recovery.current=null;U(false);C("");Reason("");P(false);Replace(false);S("recovered");
  }catch{S("recovery_uncertain")}finally{lock.current=false;B(false)}
 }
 return <details className="zp-personal-actions"><summary>{t("Service collaboratif","Collaborative service")}</summary>
 {!active?<><p>{t("À activer uniquement avant la première commande, avec l’accord des clients. Le QR classique reste disponible tant que cette table n’est pas activée.","Activate only before the first order, with the guests’ agreement. The ordinary QR remains available until activation.")}</p>
 <label><input type="checkbox" checked={activateConsent} disabled={disabled||busy} onChange={e=>AC(e.target.checked)}/>{t("Les clients souhaitent utiliser la commande collaborative.","Guests want collaborative ordering.")}</label>
 <button type="button" disabled={disabled||busy||!activateConsent} onClick={()=>void submit(false)}>{t("Activer ou retrouver la session collaborative","Activate or resume collaborative session")}</button></>:<>
 <label>{t("Code présenté par le client","Code shown by guest")}<input value={challenge} autoComplete="off" maxLength={36} disabled={disabled||busy||uncertain} onChange={e=>{C(e.target.value);P(false);S("")}}/></label>
 <label><input type="checkbox" checked={present} disabled={disabled||busy||uncertain} onChange={e=>P(e.target.checked)}/>{t("Je confirme que ce client est présent à cette table.","I confirm this guest is present at this table.")}</label>
 <button type="button" disabled={disabled||busy||uncertain||!present||!validAdmissionChallenge(challenge)} onClick={()=>void submit(true)}>{t("Valider le participant","Approve participant")}</button>{canRecover&&<details><summary>{t("Remplacer l’organisateur M3","Replace M3 organizer")}</summary>
 <p>{t("Avant toute commande uniquement. Le téléphone précédent perd son accès. Après une commande, contactez le responsable : aucun historique ni reçu ne sera transféré.","Before any order only. The previous device loses access. After an order, contact the manager: no history or receipt will be transferred.")}</p>
 <label>{t("Motif","Reason")}<textarea maxLength={500} value={reason} disabled={disabled||busy||uncertain} onChange={e=>Reason(e.target.value)}/></label>
 <label><input type="checkbox" checked={replace} disabled={disabled||busy||uncertain} onChange={e=>Replace(e.target.checked)}/>{t("Je confirme le remplacement de l’organisateur avec l’accord du groupe.","I confirm replacement with the group's agreement.")}</label>
 <button type="button" disabled={disabled||busy||(!uncertain&&(!present||!replace||!validAdmissionChallenge(challenge)||reason.trim().length<5))} onClick={()=>void recover()}>{uncertain?t("Réessayer la même demande","Retry same request"):t("Confirmer le remplacement","Confirm replacement")}</button>
 </details>}{canRecover&&<ParticipantReview key={sessionId} sessionId={sessionId} call={call} en={en} disabled={disabled||busy||uncertain}/>}</>}
 {status&&<p role="status">{status==="active"?t("Session collaborative confirmée.","Collaborative session confirmed."):status==="recovered"?t("Nouvel organisateur confirmé. L’ancien accès est invalidé.","New organizer confirmed. Previous access invalidated."):status==="recovery_uncertain"?t("Remplacement non confirmé. Ne changez pas de client ; réessayez la même demande ou demandez une revue au responsable.","Replacement unconfirmed. Do not change guests; retry the same request or ask the manager to review."):status==="approved"?t("Participant validé. Il peut actualiser sa page.","Guest approved. They can refresh their page."):t("Opération non confirmée. Vérifiez la table et le code, puis réessayez.","Operation unconfirmed. Check the table and code and retry.")}</p>}
 </details>
}
