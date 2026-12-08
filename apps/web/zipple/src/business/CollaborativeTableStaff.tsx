import React,{useRef,useState} from "react";
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
export const validAdmissionChallenge=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.trim());
export function CollaborativeTableStaff({sessionId,call,en,disabled}:{sessionId:string;call:Call;en:boolean;disabled:boolean}){
 const [active,A]=useState(false),[activateConsent,AC]=useState(false),[present,P]=useState(false),[challenge,C]=useState(""),[busy,B]=useState(false),[status,S]=useState("");
 const lock=useRef(false);
 const t=(fr:string,eng:string)=>en?eng:fr;
 async function submit(approval:boolean){
  if(disabled||lock.current||(!approval&&!activateConsent)||(approval&&(!active||!present||!validAdmissionChallenge(challenge))))return;
  lock.current=true;B(true);S("");
  try{
   const result=await call(approval?"collaboration_approve":"collaboration_activate",{table_session_id:sessionId,...(approval?{challenge:challenge.trim()}:{})});
   if(result!==true)throw Error("UNCONFIRMED");
   if(approval){C("");P(false);S("approved")}else{A(true);AC(false);S("active")}
  }catch{S("unconfirmed")}finally{lock.current=false;B(false)}
 }
 return <details className="zp-personal-actions"><summary>{t("Service collaboratif","Collaborative service")}</summary>
 {!active?<><p>{t("À activer uniquement avant la première commande, avec l’accord des clients. Le QR classique reste disponible tant que cette table n’est pas activée.","Activate only before the first order, with the guests’ agreement. The ordinary QR remains available until activation.")}</p>
 <label><input type="checkbox" checked={activateConsent} disabled={disabled||busy} onChange={e=>AC(e.target.checked)}/>{t("Les clients souhaitent utiliser la commande collaborative.","Guests want collaborative ordering.")}</label>
 <button type="button" disabled={disabled||busy||!activateConsent} onClick={()=>void submit(false)}>{t("Activer ou retrouver la session collaborative","Activate or resume collaborative session")}</button></>:<>
 <label>{t("Code présenté par le client","Code shown by guest")}<input value={challenge} autoComplete="off" maxLength={36} disabled={disabled||busy} onChange={e=>{C(e.target.value);P(false);S("")}}/></label>
 <label><input type="checkbox" checked={present} disabled={disabled||busy} onChange={e=>P(e.target.checked)}/>{t("Je confirme que ce client est présent à cette table.","I confirm this guest is present at this table.")}</label>
 <button type="button" disabled={disabled||busy||!present||!validAdmissionChallenge(challenge)} onClick={()=>void submit(true)}>{t("Valider le participant","Approve participant")}</button></>}
 {status&&<p role="status">{status==="active"?t("Session collaborative confirmée.","Collaborative session confirmed."):status==="approved"?t("Participant validé. Il peut actualiser sa page.","Guest approved. They can refresh their page."):t("Opération non confirmée. Vérifiez la table et le code, puis réessayez.","Operation unconfirmed. Check the table and code and retry.")}</p>}
 </details>
}
