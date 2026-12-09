import React, {useState} from "react";
import {createRoot} from "react-dom/client";
import "@famille/design-system/tokens.css";
import {classifySmsIntake} from "./sms-intake.mjs";
import {checkFloatTransition} from "./balance-reconciliation.mjs";
import {previewCashFloat} from "./cash-float-preview.mjs";
import "./kiosko.css";
if ("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
document.documentElement.dataset.app="kiosko";
const amount=(s:string)=>/^\d+$/.test(s)?Number(s):NaN;
const fcfa=(n:number)=>new Intl.NumberFormat("fr-CM").format(n)+" FCFA";
function App(){
 const [kind,setKind]=useState("deposit");
 const [input,setInput]=useState("5000");
 const [reported,setReported]=useState("45000");
 const opening={cash:50000,float:50000};
 const result=previewCashFloat(opening,{kind,amount:amount(input)});
 const intake=classifySmsIntake("DEMO","Transaction fictive de démonstration",["DEMO"]);
 const reconciliation=checkFloatTransition({previous:opening.float,amount:amount(input),reported:amount(reported),kind});
 return <main className="k-shell">
  <header><strong>KIOSKO</strong><span>Laboratoire métier</span></header>
  <section aria-labelledby="title"><p className="k-eyebrow">DÉMONSTRATION • DONNÉES FICTIVES</p><h1 id="title">Caisse &amp; Mobile Money</h1><p>Vérifiez une opération simulée avant son rapprochement. Aucun paiement ni compte réel n'est utilisé.</p></section>
  <section className="k-grid" aria-label="Soldes de démonstration"><article><span>Espèces initiales</span><h2>{fcfa(opening.cash)}</h2></article><article><span>Float initial</span><h2>{fcfa(opening.float)}</h2></article></section>
  <section className="k-panel"><h2>Simuler une opération</h2><div className="k-grid"><label>Type<select value={kind} onChange={e=>setKind(e.target.value)}><option value="deposit">Dépôt client</option><option value="withdrawal">Retrait client</option></select></label><label>Montant fictif (FCFA)<input inputMode="numeric" value={input} onChange={e=>setInput(e.target.value)}/></label><label>Float constaté fictif (FCFA)<input inputMode="numeric" value={reported} onChange={e=>setReported(e.target.value)}/></label></div>
  <div aria-live="polite">{result.status==="preview"?<p>Espèces simulées : <strong>{fcfa(result.cash)}</strong> · Float simulé : <strong>{fcfa(result.float)}</strong></p>:<p>{result.status==="insufficient"?"Solde insuffisant pour cette simulation.":"Montant invalide."}</p>}<p>Rapprochement : {result.status==="preview"&&reconciliation==="consistent"?"Cohérent dans la simulation":"À vérifier manuellement"}</p></div><p>Hors commissions, frais et approvisionnements. Rien n'est enregistré ni transmis.</p></section>
  <section className="k-panel"><h2>Réception SMS — contrôle synthétique</h2><p>{intake==="manual_review"?"Message fictif en attente de vérification manuelle.":"Message fictif rejeté."}</p><p>La reconnaissance automatique des SMS opérateurs reste désactivée.</p></section>
 </main>;
}
createRoot(document.getElementById("root")!).render(<React.StrictMode><App/></React.StrictMode>);
