import React,{useEffect,useRef,useState} from "react";
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
export function CollaborativeReview({call,en,disabled}:{call:Call;en:boolean;disabled:boolean}){
 const t=(a:string,b:string)=>en?b:a;
 const [data,D]=useState<any>(null),[selected,S]=useState<any>(null),[reason,R]=useState(""),[attested,A]=useState(false),[busy,B]=useState(false),[notice,N]=useState("");
 const lock=useRef(false),generation=useRef(0);
 const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 useEffect(()=>{if(disabled){generation.current++;lock.current=false;D(null);S(null);R("");A(false);B(false);N("")}return()=>{generation.current++;lock.current=false}},[disabled]);
 async function run(release=false){
  if(disabled||lock.current||release&&(!selected||!attested||reason.trim().length<10))return;
  lock.current=true;const g=++generation.current;B(true);N("");
  try{
   if(release){const v=await call("collaboration_review_release",{member_id:selected.member_id,request_id:selected.request_id,no_funds_retained:true,reason:reason.trim()});if(g!==generation.current)return;if(v!==true)throw Error("UNCONFIRMED");S(null);R("");A(false);N("released")}
   const v=await call("collaboration_review_list");if(g!==generation.current)return;if(!Array.isArray(v?.pending)||!Array.isArray(v?.released)||v.pending.some((p:any)=>!id.test(p.member_id)||!id.test(p.request_id)||!Number.isSafeInteger(p.amount_xaf)||p.amount_xaf<=0))throw Error("UNCONFIRMED");D(v);
  }catch{if(g===generation.current){D(null);N("unknown")}}finally{if(g===generation.current){lock.current=false;B(false)}}
 }
 return <details className="zp-personal-actions"><summary>{t("Contrôle des règlements en attente","Review pending payments")}</summary>
 <p>{t("Ne libérez une opération qu’après avoir contrôlé la caisse et les justificatifs : aucun fonds ne doit rester détenu. Cette action ne rembourse pas et ne confirme aucun paiement.","Release an operation only after checking cash and evidence: no funds may remain held. This action neither refunds nor confirms a payment.")}</p>
 <button type="button" disabled={disabled||busy} onClick={()=>void run()}>{t("Consulter les opérations à contrôler","View operations to review")}</button>
 {data?.pending.length===0&&<p>{t("Aucune opération à contrôler.","No operations to review.")}</p>}
 {data?.pending.map((p:any)=><div key={p.member_id+":"+p.request_id}><strong>{p.table_label} · {p.amount_xaf} FCFA · {p.method}</strong><p>{p.request_id}</p><button type="button" disabled={disabled||busy} onClick={()=>{S(p);R("");A(false);N("")}}>{t("Contrôler cette opération","Review this operation")}</button></div>)}
 {selected&&data?.pending.some((p:any)=>p.member_id===selected.member_id&&p.request_id===selected.request_id)&&<><p>{selected.table_label} · {selected.amount_xaf} FCFA</p><label>{t("Justificatif du contrôle","Review evidence")}<textarea value={reason} maxLength={500} disabled={disabled||busy} onChange={e=>R(e.target.value)}/></label><label><input type="checkbox" checked={attested} disabled={disabled||busy} onChange={e=>A(e.target.checked)}/>{t("J’atteste qu’aucun fonds n’est conservé au titre de cette opération.","I confirm no funds are retained for this operation.")}</label><button type="button" disabled={disabled||busy||!attested||reason.trim().length<10} onClick={()=>void run(true)}>{t("Libérer sans encaissement","Release without collection")}</button></>}
 {data?.released.length>0&&<><h4>{t("Historique des libérations","Release history")}</h4>{data.released.map((p:any)=><p key={p.member_id+":"+p.request_id}>{p.request_id} · {p.reason}</p>)}</>}
 {notice&&<p role="status">{notice==="released"?t("Intention libérée, aucun encaissement enregistré.","Intent released; no collection recorded."):t("Résultat non confirmé. Ne percevez rien de nouveau avant vérification.","Result unconfirmed. Do not collect again before checking.")}</p>}
 </details>
}
