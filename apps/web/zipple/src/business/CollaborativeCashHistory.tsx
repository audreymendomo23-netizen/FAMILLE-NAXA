import React,{useEffect,useRef,useState} from "react";
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
export function CollaborativeCashHistory({call,en,disabled}:{call:Call;en:boolean;disabled:boolean}){
 const [rows,R]=useState<any[]|null>(null),[busy,B]=useState(false),[error,E]=useState(false);
 const sequence=useRef(0),lock=useRef(false);
 const t=(fr:string,eng:string)=>en?eng:fr;
 useEffect(()=>()=>{sequence.current++;lock.current=false},[]);
 useEffect(()=>{if(disabled){sequence.current++;lock.current=false;R(null);B(false);E(false)}},[disabled]);
 async function refresh(){
  if(disabled||lock.current)return;lock.current=true;const id=++sequence.current;B(true);E(false);R(null);
  try{const r=await call("collaboration_collection_history");if(id!==sequence.current)return;if(!Array.isArray(r?.collections))throw Error("UNCONFIRMED");R(r.collections)}
  catch{if(id===sequence.current)E(true)}finally{if(id===sequence.current){lock.current=false;B(false)}}
 }
 return <details className="zp-personal-actions"><summary>{t("Mes règlements communs enregistrés","My recorded group payments")}</summary>
 <p>{t("Les 100 derniers règlements confirmés de votre compte sur cet établissement, même après clôture. Une opération absente ne prouve pas un échec : ne percevez pas une seconde fois sans vérification.","Your last 100 confirmed group payments at this site, including closed sessions. A missing entry is not proof of failure: do not collect again without verification.")}</p>
 <button type="button" disabled={disabled||busy} onClick={()=>void refresh()}>{t("Consulter les règlements","View recorded payments")}</button>
 {error&&<p role="status">{t("Historique non confirmé. Réessayez en ligne.","History unconfirmed. Retry online.")}</p>}
 {!disabled&&rows?.length===0&&<p>{t("Aucun règlement confirmé dans cet historique.","No confirmed payment in this history.")}</p>}
 {!disabled&&rows?.map(r=><div key={r.group_id}><strong>{r.table_label} · {new Intl.NumberFormat("fr-CM").format(r.amount_xaf)} FCFA</strong><p>{new Date(r.settled_at).toLocaleString(en?"en-CM":"fr-CM",{timeZone:"Africa/Douala"})}</p><p>{t("Référence de confirmation","Confirmation ID")} : <code style={{overflowWrap:"anywhere"}}>{r.group_id}</code></p></div>)}
 </details>
}
