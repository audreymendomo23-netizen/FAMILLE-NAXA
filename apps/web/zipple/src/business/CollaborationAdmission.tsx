import React,{useEffect,useRef,useState} from "react";
type Mode="M1"|"M2"|"M3";
export const collaborationModes:{id:Mode;fr:string;en:string;description:string;english:string}[]=[
 {id:"M1",fr:"Commander ensemble",en:"Order together",description:"Chacun commande sur son téléphone ; addition commune.",english:"Each person orders on their phone; shared bill."},
 {id:"M2",fr:"Commander séparément",en:"Order separately",description:"Chacun commande et règle sa propre addition.",english:"Each person orders and pays separately."},
 {id:"M3",fr:"Commander pour tout le groupe",en:"Order for everyone",description:"Un organisateur commande et règle pour le groupe.",english:"One organizer orders and pays for everyone."}
];
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
export function CollaborationAdmission({call,online,en,onOrderAllowed}:{call:Call;online:boolean;en:boolean;onOrderAllowed:(allowed:boolean)=>void}){
 const [view,V]=useState<any>(null),[busy,B]=useState(false),[error,E]=useState(false);
 const generation=useRef(0),lock=useRef(false);
 const t=(fr:string,eng:string)=>en?eng:fr;
 async function refresh(mode?:Mode){
  if(!online||lock.current)return;lock.current=true;B(true);E(false);const id=++generation.current;
  try{
   const r=await call("guest_collaboration_admission");
   if(id!==generation.current)return;
   if(r.data?.enabled===false){V({legacy:true});onOrderAllowed(true);return}
   if(r.data?.enabled!==true||typeof r.data.approved!=="boolean")throw Error("ADMISSION_UNCONFIRMED");
   if(!r.data.approved){V(r.data);onOrderAllowed(false);return}
   const m=await call("guest_collaboration_select",mode?{mode}:{});
   if(id!==generation.current)return;
   const data=m.data;
   if(!data||!(data.mode===null||collaborationModes.some(v=>v.id===data.mode))||typeof data.can_order!=="boolean")throw Error("MODE_UNCONFIRMED");
   V({...r.data,...data});onOrderAllowed(data.mode!==null&&data.can_order===true);
  }catch{if(id===generation.current){V(null);E(true);onOrderAllowed(false)}}
  finally{if(id===generation.current){lock.current=false;B(false)}}
 }
 useEffect(()=>{onOrderAllowed(false);V(null);lock.current=false;B(false);if(online)void refresh();const timer=online?setInterval(()=>void refresh(),15000):null;return()=>{generation.current++;lock.current=false;if(timer!==null)clearInterval(timer)}},[online]);
 if(view?.legacy&&!error)return null;
 return <section className="zp-personal-actions" aria-label={t("Commande collaborative","Collaborative ordering")}>
 <h2>{t("Votre table, votre choix","Your table, your choice")}</h2>
 {error||!online?<p role="status">{t("Confirmation indisponible. Demandez au personnel ou réessayez en ligne.","Confirmation unavailable. Ask staff or retry online.")}</p>:!view?<p role="status">{t("Vérification de la table…","Checking table…")}</p>:!view.approved?<><p>{t("Présentez ce code au personnel présent à votre table.","Show this code to staff at your table.")}</p><code style={{overflowWrap:"anywhere"}}>{view.challenge}</code><p>{t("Le code expire après cinq minutes.","The code expires after five minutes.")}</p></>:view.mode?<><p><strong>{collaborationModes.find(m=>m.id===view.mode)?.[en?"en":"fr"]}</strong></p>{!view.can_order&&<p>{t("L’organisateur commande pour votre groupe.","The organizer orders for your group.")}</p>}</>:<>{collaborationModes.map(m=><button type="button" key={m.id} disabled={busy} onClick={()=>void refresh(m.id)}><strong>{en?m.en:m.fr}</strong> — {en?m.english:m.description}</button>)}</>}
 {online&&!error&&view?.approved&&typeof view.participant_reference==="string"&&<p>{t("Ma référence participant (ce n’est pas un code d’accès)","My participant reference (not an access code)")} : <code style={{overflowWrap:"anywhere"}}>{view.participant_reference}</code></p>}
 <button type="button" disabled={!online||busy} onClick={()=>void refresh()}>{t("Actualiser","Refresh")}</button>
 </section>
}

export function ParticipantReference({call,online,en}:{call:Call;online:boolean;en:boolean}){
 const [ref,R]=useState("");
 useEffect(()=>{let live=true;R("");if(!online)return;async function load(){try{const v=await call("guest_collaboration_admission");if(live)R(v.data?.enabled===true&&v.data?.approved===true&&typeof v.data?.participant_reference==="string"?v.data.participant_reference:"")}catch{if(live)R("")}}void load();const timer=setInterval(load,15000);return()=>{live=false;clearInterval(timer)}},[online]);
 return online&&ref?<p>{en?"My participant reference (not an access code)":"Ma référence participant (ce n’est pas un code d’accès)"} : <code style={{overflowWrap:"anywhere"}}>{ref}</code></p>:null;
}
