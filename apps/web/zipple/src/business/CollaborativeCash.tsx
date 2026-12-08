import React,{useRef,useState} from "react";
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
type Quote={mode:"M1"|"M2"|"M3";group_ready:boolean;can_collect:boolean;review_required:boolean;group_due_xaf:number|null;group_order_ids:string[];bill:{orders:any[]}};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validGroupQuote(q:any):q is Quote{
 return !!q&&["M1","M2","M3"].includes(q.mode)&&typeof q.group_ready==="boolean"&&typeof q.can_collect==="boolean"&&typeof q.review_required==="boolean"&&Array.isArray(q.bill?.orders)&&Array.isArray(q.group_order_ids)&&q.group_order_ids.every((id:any)=>typeof id==="string"&&uuid.test(id))&&new Set(q.group_order_ids).size===q.group_order_ids.length&&(!q.group_ready||(q.mode!=="M2"&&!q.review_required&&Number.isSafeInteger(q.group_due_xaf)&&q.group_due_xaf>0&&q.group_order_ids.length>=1&&q.group_order_ids.length<=50));
}
export function CollaborativeCash({tables,cash,call,en,disabled,onRefresh}:{tables:any[];cash:string;call:Call;en:boolean;disabled:boolean;onRefresh:()=>Promise<void>}){
 const [session,S]=useState(""),[quote,Q]=useState<Quote|null>(null),[method,M]=useState("cash"),[reference,R]=useState(""),[received,A]=useState(false),[busy,B]=useState(false),[message,T]=useState(""),[uncertain,U]=useState(false);
 const pending=useRef<Record<string,unknown>|null>(null),lock=useRef(false);
 const t=(fr:string,eng:string)=>en?eng:fr;
 const eligible=tables.filter(x=>x.kind==="table"&&x.session_id);
 const exists=eligible.some(x=>x.session_id===session);
 const fmt=(x:number)=>new Intl.NumberFormat("fr-CM").format(x)+" FCFA";
 async function refresh(){if(disabled||lock.current||pending.current||!exists)return;lock.current=true;B(true);T("");Q(null);A(false);try{const data=await call("collaboration_bill",{table_session_id:session});if(!validGroupQuote(data))throw Error("QUOTE");Q(data)}catch{T("quote_error")}finally{lock.current=false;B(false)}}
 async function collect(){
  if(disabled||lock.current||!cash||(!pending.current&&(!exists||!quote?.group_ready||!quote.can_collect||!received||(method!=="cash"&&reference.trim().length<4))))return;
  if(!pending.current)pending.current={table_session_id:session,cash_id:cash,method,reference:method==="cash"?null:reference.trim(),amount_xaf:quote!.group_due_xaf,order_ids:quote!.group_order_ids,request_id:crypto.randomUUID()};
  lock.current=true;B(true);U(true);T("");
  try{const body=pending.current;if(await call("collaboration_intent_prepare",body)!==true)throw Error("UNCONFIRMED");const result=await call("collaboration_intent_resume",{request_id:body.request_id});if(typeof result!=="string"||!uuid.test(result))throw Error("UNCONFIRMED");pending.current=null;U(false);Q(null);A(false);R("");T("paid");try{await onRefresh()}catch{/* collection already confirmed */}}
  catch{T("uncertain")}finally{lock.current=false;B(false)}
 }
 return <details className="zp-personal-actions"><summary>{t("Additions collaboratives","Collaborative bills")}</summary>
 <p>{t("Consultez le montant confirmé par le serveur. Enregistrez uniquement un règlement déjà reçu.","Check the server-confirmed amount. Only record a payment already received.")}</p>
 <label>{t("Table ouverte","Open table")}<select value={session} disabled={busy||uncertain} onChange={e=>{S(e.target.value);Q(null);A(false);T("")}}><option value="">—</option>{eligible.map(x=><option key={x.session_id} value={x.session_id}>{x.label}</option>)}</select></label>
 <button type="button" disabled={disabled||busy||uncertain||!exists} onClick={()=>void refresh()}>{t("Consulter l’addition","View bill")}</button>
 {quote&&<><h4>{quote.mode}</h4>{quote.mode==="M2"?<p>{t("Règlements individuels : utilisez les encaissements par commande.","Individual payments: use per-order collection.")}</p>:quote.review_required?<p>{t("Addition à vérifier avant tout règlement commun.","Review this bill before group settlement.")}</p>:quote.group_ready?<><p><strong>{fmt(quote.group_due_xaf!)}</strong> · {quote.group_order_ids.length} {t("commandes","orders")}</p>
 <label>{t("Moyen reçu","Received method")}<select disabled={busy||uncertain} value={method} onChange={e=>{M(e.target.value);R("");A(false)}}>{["cash","mtn_momo","orange_money","bank","card"].map(v=><option key={v}>{v}</option>)}</select></label>
 {method!=="cash"&&<label>{t("Référence","Reference")}<input disabled={busy||uncertain} maxLength={160} value={reference} onChange={e=>{R(e.target.value);A(false)}}/></label>}
 <label><input type="checkbox" checked={received} disabled={busy||uncertain} onChange={e=>A(e.target.checked)}/>{t("Je confirme avoir reçu exactement ce montant.","I confirm receipt of this exact amount.")}</label>
 <button type="button" disabled={disabled||busy||!cash||(!uncertain&&(!exists||!quote.can_collect||!received||(method!=="cash"&&reference.trim().length<4)))} onClick={()=>void collect()}>{uncertain?t("Réessayer la même confirmation","Retry same confirmation"):t("Enregistrer le règlement commun","Record group payment")}</button></>:<p>{t("Aucun règlement commun disponible.","No group payment available.")}</p>}</>}
 {uncertain&&pending.current&&<p>{t("Référence de suivi à conserver","Keep this tracking reference")} : <code style={{overflowWrap:"anywhere"}}>{String(pending.current.request_id)}</code></p>}
 {message&&<p role="status">{message==="paid"?t("Règlement commun confirmé.","Group payment confirmed."):message==="uncertain"?t("Résultat non confirmé. Ne percevez pas un second paiement ; réessayez la même confirmation.","Result unconfirmed. Do not take another payment; retry the same confirmation."):t("Addition collaborative indisponible. Vérifiez la table.","Collaborative bill unavailable. Check the table.")}</p>}
 </details>
}
