import React,{useEffect,useRef,useState} from "react";
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
export function ParticipantReview({sessionId,call,en,disabled}:{sessionId:string;call:Call;en:boolean;disabled:boolean}){
 const t=(a:string,b:string)=>en?b:a;
 const [rows,R]=useState<any[]|null>(null),[guest,G]=useState(""),[presented,P]=useState(""),[reason,W]=useState(""),[attested,A]=useState(false),[busy,B]=useState(false),[notice,N]=useState("");
 const lock=useRef(false),generation=useRef(0);
 useEffect(()=>{if(disabled){generation.current++;lock.current=false;R(null);G("");W("");A(false);B(false);N("")}return()=>{generation.current++;lock.current=false}},[disabled,sessionId]);
 async function run(revoke=false){
  if(disabled||lock.current||revoke&&(!guest||presented.trim().toLowerCase()!==guest.toLowerCase()||!attested||reason.trim().length<5))return;
  lock.current=true;const g=++generation.current;B(true);N("");
  try{
   if(revoke){if(await call("collaboration_revoke",{table_session_id:sessionId,guest_id:guest,reason:reason.trim()})!==true)throw Error("UNCONFIRMED");if(g!==generation.current)return;G("");W("");A(false);N("revoked")}
   const v=await call("collaboration_participants",{table_session_id:sessionId});if(g!==generation.current)return;if(!Array.isArray(v?.participants))throw Error("UNCONFIRMED");R(v.participants);
  }catch{if(g===generation.current){R(null);N("unknown")}}finally{if(g===generation.current){B(false);lock.current=false}}
 }
 return <details><summary>{t("Contrôler les accès des participants","Manage participant access")}</summary>
 <p>{t("Retirez un accès collaboratif uniquement après avoir identifié le bon participant. Ses commandes et reçus personnels restent inchangés. Pour remplacer un organisateur avant toute commande, utilisez le remplacement prévu.","Revoke collaborative access only after identifying the correct participant. Their orders and personal receipts remain unchanged. To replace an organizer before orders, use the replacement flow.")}</p>
 <button type="button" disabled={disabled||busy} onClick={()=>void run()}>{t("Consulter les participants","View participants")}</button>
 {rows?.map(p=><div key={p.guest_id}><p>{p.organizer?t("Organisateur","Organizer"):t("Participant","Participant")} · {p.order_count} {t("commandes","orders")} · {p.revoked_at?t("Accès retiré","Revoked"):new Date(p.expires_at).getTime()<=Date.now()?t("Accès expiré","Expired"):t("Accès actif","Active")}</p><code style={{overflowWrap:"anywhere"}}>{p.guest_id}</code>{!p.revoked_at&&<button type="button" disabled={disabled||busy||new Date(p.expires_at).getTime()<=Date.now()} onClick={()=>{G(p.guest_id);P("");W("");A(false)}}>{t("Sélectionner","Select")}</button>}</div>)}
 {guest&&rows?.some(p=>p.guest_id===guest&&!p.revoked_at)&&<><p>{t("Participant sélectionné","Selected participant")} : {guest}</p><label>{t("Référence présentée par le participant","Reference shown by participant")}<input value={presented} maxLength={36} disabled={disabled||busy} onChange={e=>{P(e.target.value);A(false)}}/></label><label>{t("Motif du retrait","Reason for revocation")}<textarea value={reason} maxLength={500} disabled={disabled||busy} onChange={e=>W(e.target.value)}/></label><label><input type="checkbox" checked={attested} disabled={disabled||busy} onChange={e=>A(e.target.checked)}/>{t("Je confirme avoir identifié ce participant.","I confirm I identified this participant.")}</label><button type="button" disabled={disabled||busy||presented.trim().toLowerCase()!==guest.toLowerCase()||!attested||reason.trim().length<5} onClick={()=>void run(true)}>{t("Retirer son accès collaboratif","Revoke collaborative access")}</button></>}
 {notice&&<p role="status">{notice==="revoked"?t("Accès collaboratif retiré.","Collaborative access revoked."):t("Opération non confirmée. Vérifiez la table et le participant.","Operation unconfirmed. Check table and participant.")}</p>}
 </details>
}
