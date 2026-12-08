import React,{useEffect,useState} from "react";
const names:Record<string,[string,string]>={photo_updated:["Photo de profil modifiée","Profile photo updated"],photo_deleted:["Photo de profil supprimée","Profile photo removed"],accessibility_updated:["Préférences d’accessibilité modifiées","Accessibility preferences updated"]};
export function PersonalHistory({en,online,call}:{en:boolean;online:boolean;call:(action:string,body?:Record<string,unknown>)=>Promise<any>}){
 const [events,E]=useState<{id:string;event:string;created_at:string}[]>([]),[state,S]=useState("loading"),[refresh,R]=useState(0);
 const t=(fr:string,eng:string)=>en?eng:fr;
 useEffect(()=>{let live=true;E([]);S(online?"loading":"offline");
 if(online)call("own_history").then(v=>{if(!Array.isArray(v?.events))throw Error("HISTORY");if(live){E(v.events.filter((x:any)=>typeof x.id==="string"&&Object.hasOwn(names,x.event)&&Number.isFinite(Date.parse(x.created_at))));S("ready")}}).catch(()=>{if(live)S("error")});
 return()=>{live=false};
 },[online,refresh]);
 return <section className="zp-personal-actions"><h3>{t("Mon activité de profil","My profile activity")}</h3><p>{t("Derniers changements personnels sur cet établissement. Les commandes et demandes d’assistance ont leur propre historique.","Recent personal changes at this site. Orders and support requests have separate history.")}</p>
 <button type="button" disabled={!online||state==="loading"} onClick={()=>R(v=>v+1)}>{t("Actualiser","Refresh")}</button>
 {state!=="ready"?<p role="status">{state==="loading"?t("Chargement…","Loading…"):t("Historique indisponible. Réessayez en ligne.","History unavailable. Try again online.")}</p>:events.length===0?<p>{t("Aucune modification enregistrée.","No recorded changes.")}</p>:<ol className="zp-personal-history">{events.map(x=><li key={x.id}><strong>{names[x.event][en?1:0]}</strong><time dateTime={x.created_at}>{new Date(x.created_at).toLocaleString(en?"en-GB":"fr-CM",{timeZone:"Africa/Douala"})}</time></li>)}</ol>}
 </section>
}
