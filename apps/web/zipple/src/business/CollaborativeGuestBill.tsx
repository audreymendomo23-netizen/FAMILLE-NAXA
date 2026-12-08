import React,{useEffect,useRef,useState} from "react";
import {downloadGuestReceipt,downloadGroupSummary} from "./GuestReceipt";
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
export function validGuestBill(v:any){
 return v?.enabled===true&&["M1","M2","M3"].includes(v.mode)&&Array.isArray(v.own_orders)&&Array.isArray(v.groups)&&Number.isSafeInteger(v.order_count)&&Number.isSafeInteger(v.paid_count)&&v.paid_count>=0&&v.paid_count<=v.order_count&&(v.ordered_total_xaf===null||Number.isSafeInteger(v.ordered_total_xaf)&&v.ordered_total_xaf>=0);
}
export function CollaborativeGuestBill({call,en,online}:{call:Call;en:boolean;online:boolean}){
 const [bill,B]=useState<any>(null),[error,E]=useState(false),[busy,S]=useState(false);
 const sequence=useRef(0),lock=useRef(false);
 const t=(fr:string,eng:string)=>en?eng:fr;
 const money=(n:number)=>new Intl.NumberFormat("fr-CM").format(n)+" FCFA";
 useEffect(()=>{
  let alive=true;let timer:number|undefined;B(null);E(false);S(false);lock.current=false;
  const id=++sequence.current;
  async function refresh(){
   if(!alive||!online)return;
   try{const r=await call("guest_collaboration_bill");if(alive&&id===sequence.current){B(validGuestBill(r.data)?r.data:null);E(false)}}
   catch{if(alive&&id===sequence.current){B(null);E(true)}}
   if(alive)timer=window.setTimeout(refresh,5000);
  }
  if(online)void refresh();
  return()=>{alive=false;sequence.current++;if(timer!==undefined)window.clearTimeout(timer)};
 },[online]);
 async function receipt(orderId:string){
  if(!online||lock.current)return;lock.current=true;S(true);E(false);const id=sequence.current;
  try{const r=await call("guest_receipt",{order_id:orderId});if(id!==sequence.current)return;if(r.data?.available!==true)throw Error("UNCONFIRMED");await downloadGuestReceipt(r.data,en)}
  catch{if(id===sequence.current)E(true)}finally{if(id===sequence.current){lock.current=false;S(false)}}
 }
 async function summary(groupId:string){
  if(!online||lock.current)return;lock.current=true;S(true);E(false);const id=sequence.current;
  try{const r=await call("guest_collaboration_bill");if(id!==sequence.current)return;if(!validGuestBill(r.data))throw Error("UNCONFIRMED");const g=r.data.groups.find((g:any)=>g.group_id===groupId);if(!g)throw Error("UNCONFIRMED");await downloadGroupSummary(g,en)}
  catch{if(id===sequence.current)E(true)}finally{if(id===sequence.current){lock.current=false;S(false)}}
 }
 if(!bill)return error?<p role="status">{t("Suivi de l’addition indisponible pour le moment.","Bill tracking temporarily unavailable.")}</p>:null;
 return <section className="zp-personal-actions" aria-label={t("Suivi de mon addition","My bill tracking")}>
 <h2>{t("Suivi de mon addition","My bill tracking")}</h2>
 <p>{bill.mode} · {bill.paid_count}/{bill.order_count} {t("commandes réglées","orders paid")}</p>
 {bill.ordered_total_xaf!==null&&<p>{t("Total des commandes (hors corrections)","Order total before adjustments")} : <strong>{money(bill.ordered_total_xaf)}</strong></p>}
 {bill.closed&&<p>{t("Table fermée","Table closed")}</p>}
 {bill.own_orders.map((o:any)=><div key={o.id} className="zp-guest-item"><p>#{o.number??"—"} · {money(o.total_xaf)} · {o.payment_status==="paid"?t("Réglée","Paid"):o.status==="cancelled"?t("Annulée","Cancelled"):t("Règlement à confirmer","Payment to be confirmed")}</p>
 {o.receipt?.available===true&&<button type="button" disabled={!online||busy} onClick={()=>void receipt(o.id)}>{t("Télécharger mon reçu PDF","Download my PDF receipt")}</button>}</div>)}
 {bill.groups.map((g:any)=><div key={g.group_id}><h3>{t("Règlement commun confirmé","Group payment confirmed")}</h3><p>{money(g.paid_xaf)} · {new Date(g.settled_at).toLocaleString(en?"en-CM":"fr-CM",{timeZone:"Africa/Douala"})}</p>{g.refunded_xaf>0&&<p>{t("Remboursements","Refunds")} : {money(g.refunded_xaf)}</p>}<p>{t("Récapitulatif du groupe, pas une preuve de paiement personnel. Vos reçus individuels sont disponibles ci-dessus.","Group summary, not proof of personal payment. Your individual receipts are available above.")}</p><button type="button" disabled={!online||busy} onClick={()=>void summary(g.group_id)}>{t("Télécharger le récapitulatif PDF","Download PDF summary")}</button></div>)}
 {error&&<p role="alert">{t("Téléchargement non confirmé. Réessayez en ligne.","Download unconfirmed. Try again online.")}</p>}
 </section>
}
