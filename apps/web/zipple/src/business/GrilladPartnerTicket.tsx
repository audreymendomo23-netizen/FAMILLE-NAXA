import React,{useEffect,useRef,useState} from "react";
type Ticket={url:string;expires_at:string;partner_count:number};
type Props={call:(action:string,body?:Record<string,unknown>)=>Promise<any>;disabled:boolean;en:boolean};
export function GrilladPartnerTicket({call,disabled,en}:Props){
 const [ticket,Ticket]=useState<Ticket|null>(null),[busy,Busy]=useState(false),[notice,Notice]=useState("");
 const live=useRef(true),lock=useRef(false);
 const t=(fr:string,eng:string)=>en?eng:fr;
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 useEffect(()=>{if(!ticket)return;const timer=window.setTimeout(()=>Ticket(null),Math.max(0,Date.parse(ticket.expires_at)-Date.now()));return()=>window.clearTimeout(timer)},[ticket]);
 async function issue(){
  if(disabled||lock.current||!navigator.onLine)return;
  lock.current=true;Busy(true);Notice("");Ticket(null);
  try{
   // The call uses ZIPPLE's existing Guest header. No raw table QR or guest credential is included in the partner link.
   const result=await call("guest_grillad_ticket",{consent:true}),v=result?.data;
   if(!v||typeof v.url!=="string"||!/^https:\/\/grillad\.pages\.dev\/#table=[a-f0-9]{64}$/.test(v.url)||typeof v.expires_at!=="string"||!Number.isFinite(Date.parse(v.expires_at))||Date.parse(v.expires_at)<=Date.now()||Date.parse(v.expires_at)>Date.now()+16*60*1000||!Number.isSafeInteger(v.partner_count)||v.partner_count<1)throw Error("PARTNER_UNAVAILABLE");
   if(live.current)Ticket({url:v.url,expires_at:v.expires_at,partner_count:v.partner_count});
  }catch{if(live.current)Notice(t("Aucun accès partenaire disponible. Vous pouvez continuer à commander chez ZIPPLE.","Partner access unavailable. You can continue ordering from ZIPPLE."))}
  finally{lock.current=false;if(live.current)Busy(false)}
 }
 return <section aria-label="GrillaD Connect" className="zp-grillad-partner">
  <h3>{t("Grillades partenaires","Partner grills")}</h3>
  <p>{t("Accès facultatif et temporaire. Vos commandes et règlements ZIPPLE et GrillaD restent séparés.","Optional, temporary access. ZIPPLE and GrillaD orders and payments remain separate.")}</p>
  {ticket&&!disabled?<a onClick={event=>{if(!navigator.onLine||Date.parse(ticket.expires_at)<=Date.now()){event.preventDefault();Ticket(null);Notice(t("Accès expiré ou hors connexion.","Link expired or offline."))}}} href={ticket.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{t("Voir les grillades GrillaD","Open GrillaD grills")} · {ticket.partner_count}</a>:<button type="button" disabled={disabled||busy} onClick={()=>void issue()}>{busy?t("Vérification…","Checking…"):t("Autoriser l’accès aux grillades partenaires","Allow partner grill access")}</button>}
  {notice&&<p role="status">{notice}</p>}
 </section>
}
