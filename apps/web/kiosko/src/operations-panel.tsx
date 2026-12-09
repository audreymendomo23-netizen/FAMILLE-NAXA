import React,{useState} from "react";
import {createOperationsCenter,centralCatalog} from "./operations-center.mjs";
import {createBusinessBridge} from "./business-bridge.mjs";
import {createDurableBusiness} from "./durable-business.mjs";
const fmt=(v:any)=>v==null?"Non disponible":new Intl.NumberFormat("fr-CM").format(BigInt(v))+" FCFA";
export function OperationsPanel({scope,invoke,disabled}:any){
 const [center]=useState(()=>createOperationsCenter(scope,invoke));const [alert,A]=useState<any>(null),[tickets,T]=useState<any[]>([]),[finance,F]=useState<any>(null),[margin,M]=useState<any>(null),[catalog,C]=useState<any>(null),[status,S]=useState(""),[busy,B]=useState(false);
 async function run(fn:()=>Promise<void>){if(busy||disabled)return;B(true);S("");try{await fn()}catch{S("Accès ou données indisponibles.")}finally{B(false)}}
 const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Africa/Douala"}).format(new Date());
 return <section className="k-panel"><h2>Centre de pilotage</h2>
 <button disabled={busy||disabled} onClick={()=>run(async()=>A(await center.alerts()))}>Consulter les alertes</button>{alert&&<div>{!alert.configured?<p>Seuils non configurés.</p>:["cash","om","mtn"].map((k,i)=><p key={k}>{["Espèces","Orange Money","MTN MoMo"][i]} : {alert[k+"_low"]?"Seuil bas atteint":"Niveau suffisant"} · {fmt(alert[k+"_min"])}</p>)}<p>Alertes consultées dans l’application, sans notification externe.</p></div>}
 <button disabled={busy||disabled} onClick={()=>run(async()=>{F(await center.finance());M(await center.margin(today().slice(0,7)+"-01",today()))})}>Consulter la situation financière</button>{finance&&<div><p>Commissions déclarées : {fmt(finance.declared_commissions_xaf)}</p><p>Charges déclarées : {fmt(finance.declared_expenses_xaf)}</p><p>Créances : {fmt(finance.outstanding_credit_xaf)}</p><p>Bénéfice : non confirmé</p></div>}{margin&&<p>Marge commerciale déclarative du mois : {fmt(margin.declared_gross_margin_xaf)}</p>}
 <button disabled={busy||disabled} onClick={()=>run(async()=>T(await center.tickets()))}>Mes tickets d’assistance</button>{tickets.map(x=><p key={x.id}>{x.subject} · {x.status}</p>)}
 <button disabled={busy||disabled} onClick={()=>run(async()=>C(await centralCatalog(scope,invoke)))}>Formules My NAXA</button>{catalog&&<div>{catalog.plans.map((p:any)=><p key={p.id}>{p.name} · {fmt(p.amount_xaf)} · {p.billing_period==="monthly"?"Mensuel":"Annuel"}</p>)}<p>Paiements centraux rapprochés : {catalog.confirmed_payment_count}. Aucun paiement déclenché ici.</p></div>}
 <p role="status">{status}</p></section>
}
