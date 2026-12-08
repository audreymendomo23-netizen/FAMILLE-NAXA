import React,{useEffect,useRef,useState} from "react";
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
export function CollaborativeCashHistory({call,en,disabled}:{call:Call;en:boolean;disabled:boolean}){
 const [rows,R]=useState<any[]|null>(null),[busy,B]=useState(false),[error,E]=useState(false);
 const [tracking,Track]=useState(""),[lookup,L]=useState<any>(null);
 const [intents,I]=useState<any[]|null>(null),[chosen,C]=useState(""),[received,A]=useState(false),[notice,N]=useState("");
 const validTracking=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const sequence=useRef(0),lock=useRef(false);
 const t=(fr:string,eng:string)=>en?eng:fr;
 useEffect(()=>()=>{sequence.current++;lock.current=false},[]);
 useEffect(()=>{if(disabled){sequence.current++;lock.current=false;R(null);B(false);E(false);L(null);Track("");I(null);C("");A(false);N("")}},[disabled]);
 async function refresh(){
  if(disabled||lock.current)return;lock.current=true;const id=++sequence.current;B(true);E(false);R(null);
  try{const r=await call("collaboration_collection_history");if(id!==sequence.current)return;if(!Array.isArray(r?.collections))throw Error("UNCONFIRMED");R(r.collections)}
  catch{if(id===sequence.current)E(true)}finally{if(id===sequence.current){lock.current=false;B(false)}}
 }
 async function lookupTracking(){
  if(disabled||lock.current||!validTracking.test(tracking.trim()))return;lock.current=true;const id=++sequence.current;B(true);L(null);
  try{const request=tracking.trim().toLowerCase();const r=await call("collaboration_collection_status",{request_id:request});if(id!==sequence.current)return;if(r?.status==="unknown")L({status:"unknown"});else if(r?.status==="released"&&r.request_id===request)L({status:"released"});else if(r?.status==="confirmed"&&r.request_id===request&&validTracking.test(r.group_id)&&Number.isSafeInteger(r.amount_xaf)&&r.amount_xaf>0)L(r);else throw Error("UNCONFIRMED")}
  catch{if(id===sequence.current)L({status:"unknown"})}finally{if(id===sequence.current){lock.current=false;B(false)}}
 }
 async function loadIntents(){
  if(disabled||lock.current)return;lock.current=true;const id=++sequence.current;B(true);I(null);C("");A(false);N("");
  try{const r=await call("collaboration_intent_list");if(id!==sequence.current)return;if(!Array.isArray(r?.pending)||r.pending.some((p:any)=>!validTracking.test(p.request_id)||!Number.isSafeInteger(p.amount_xaf)||p.amount_xaf<=0))throw Error("UNCONFIRMED");I(r.pending)}
  catch{if(id===sequence.current)N("unknown")}finally{if(id===sequence.current){lock.current=false;B(false)}}
 }
 async function resumeIntent(){
  if(disabled||lock.current||!received||!intents?.some(p=>p.request_id===chosen))return;
  lock.current=true;const id=++sequence.current;B(true);N("");
  try{const result=await call("collaboration_intent_resume",{request_id:chosen});if(id!==sequence.current)return;if(typeof result!=="string"||!validTracking.test(result))throw Error("UNCONFIRMED");I(v=>v?.filter(p=>p.request_id!==chosen)??null);C("");A(false);N("confirmed")}
  catch{if(id===sequence.current)N("unknown")}finally{if(id===sequence.current){lock.current=false;B(false)}}
 }
 return <details className="zp-personal-actions"><summary>{t("Mes règlements communs enregistrés","My recorded group payments")}</summary>
 <p>{t("Les 100 derniers règlements confirmés de votre compte sur cet établissement, même après clôture. Une opération absente ne prouve pas un échec : ne percevez pas une seconde fois sans vérification.","Your last 100 confirmed group payments at this site, including closed sessions. A missing entry is not proof of failure: do not collect again without verification.")}</p>
 <button type="button" disabled={disabled||busy} onClick={()=>void refresh()}>{t("Consulter les règlements","View recorded payments")}</button>
 <h4>{t("Règlements à vérifier","Payments to review")}</h4>
 <button type="button" disabled={disabled||busy} onClick={()=>void loadIntents()}>{t("Retrouver mes opérations en attente","Find my pending operations")}</button>
 {intents?.length===0&&<p>{t("Aucune intention en attente dans ce journal.","No pending intention in this journal.")}</p>}
 {intents?.map(p=><label key={p.request_id}><input type="radio" name="zp-intent" disabled={disabled||busy} checked={chosen===p.request_id} onChange={()=>{C(p.request_id);A(false);N("")}}/>{new Intl.NumberFormat("fr-CM").format(p.amount_xaf)} FCFA · {p.method} · {p.request_id}</label>)}
 {chosen&&<><label><input type="checkbox" disabled={disabled||busy} checked={received} onChange={e=>A(e.target.checked)}/>{t("J’ai vérifié le règlement déjà reçu ; je ne perçois aucun nouveau paiement.","I verified the payment already received; I am not collecting again.")}</label><button type="button" disabled={disabled||busy||!received} onClick={()=>void resumeIntent()}>{t("Reprendre la même confirmation","Resume the same confirmation")}</button></>}
 {notice&&<p role="status">{notice==="confirmed"?t("Règlement confirmé.","Payment confirmed."):t("Résultat non confirmé ; vérifiez avec votre responsable, sans percevoir à nouveau.","Result unconfirmed; review with your manager without collecting again.")}</p>}
 <label>{t("Référence de suivi du règlement","Payment tracking reference")}<input disabled={disabled||busy} value={tracking} onChange={e=>{Track(e.target.value.slice(0,36));L(null)}} autoComplete="off"/></label>
 <button type="button" disabled={disabled||busy||!validTracking.test(tracking.trim())} onClick={()=>void lookupTracking()}>{t("Vérifier ce règlement","Verify this payment")}</button>
 {lookup&&<p role="status">{lookup.status==="confirmed"?t("Règlement confirmé : ","Payment confirmed: ")+new Intl.NumberFormat("fr-CM").format(lookup.amount_xaf)+" FCFA · "+lookup.group_id:lookup.status==="released"?t("Intention libérée par le responsable, sans encaissement enregistré. Ne réutilisez pas cette référence.","Intent released by manager, no collection recorded. Do not reuse this reference."):t("Résultat non confirmé. Ne percevez pas une seconde fois sans vérification.","Result unconfirmed. Do not collect again without verification.")}</p>}
 {error&&<p role="status">{t("Historique non confirmé. Réessayez en ligne.","History unconfirmed. Retry online.")}</p>}
 {!disabled&&rows?.length===0&&<p>{t("Aucun règlement confirmé dans cet historique.","No confirmed payment in this history.")}</p>}
 {!disabled&&rows?.map(r=><div key={r.group_id}><strong>{r.table_label} · {new Intl.NumberFormat("fr-CM").format(r.amount_xaf)} FCFA</strong><p>{new Date(r.settled_at).toLocaleString(en?"en-CM":"fr-CM",{timeZone:"Africa/Douala"})}</p><p>{t("Référence de confirmation","Confirmation ID")} : <code style={{overflowWrap:"anywhere"}}>{r.group_id}</code></p></div>)}
 </details>
}
