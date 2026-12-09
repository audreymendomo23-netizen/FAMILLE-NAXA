import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import "@famille/design-system/tokens.css";
import {previewCashFloat} from "./cash-float-preview.mjs";
import {createDemo,command,report,quote} from "./manual-domain.mjs";
import {exportDemo} from "./report-export.mjs";
import {previewKioskoStock} from "./recovered/stock-import.mjs";
import {organizationModes,authorizedSiteSelection} from "./recovered/organization-mode.mjs";
import {businessAdvice} from "./recovered/business-advisor.mjs";
import {objectivePeriod} from "./recovered/planning";
import {calculerEcartCaisse} from "./recovered/cash-calculations";
import {supportDraft} from "./recovered/central-support-request.mjs";
import {referralCodeFromHash} from "./recovered/referral-link.mjs";
import {ConnectedEntry} from "./connected-workspace";
import "./kiosko.css";
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
document.documentElement.dataset.app="kiosko";
const modules=["Organisation","Réseaux","Transactions","Caisse & floats","Catalogue & vente","Stocks & fournisseurs","Clients & crédits","Équipes","Finance","Logistique float","Multisite","Alertes","Assistance","NAXA SECURITY","Parrainage","Assistant","Abonnements","Rapports"];
const fcfa=(v:number)=>new Intl.NumberFormat("fr-CM").format(v)+" FCFA";
function App(){
 const [csv,setCsv]=useState("nom;sku;unite;prix_fcfa;quantite_initiale;code_barres\nCable;CB1;piece;2000;5;00123"),[importResult,setImportResult]=useState(""),[mode,setMode]=useState("solo");
 const [state,setState]=useState(createDemo),[site,setSite]=useState("A"),[tab,setTab]=useState(0),[amount,setAmount]=useState("5000"),[note,setNote]=useState(""),[cost,setCost]=useState("0"),[network,setNetwork]=useState("OM"),[item,setItem]=useState("P1"),[ref,setRef]=useState(""),[msg,setMsg]=useState(""),[plan,setPlan]=useState("ESSENTIEL"),[months,setMonths]=useState(1);
 const s=state.sites.find(x=>x.id===site),r=report(state,site),n=/^\d+$/.test(amount)?Number(amount):NaN;
 const scoped=(a:any[])=>a.filter(x=>x.site===site);
 function act(kind:string,extra:object={}){const a=command(state,{id:crypto.randomUUID(),site,actor:"DEMO",at:Date.now(),kind,amount:n,note,network,item,ref,...extra},previewCashFloat);if(a.ok)setState(a.state);setMsg(a.ok?"Action fictive enregistrée.":"Action refusée : "+a.code)}
 const buttons=(a:[string,()=>void][])=> <div className="k-actions">{a.map(([label,fn])=><button key={label} onClick={fn}>{label}</button>)}</div>;
 const money=<label>Montant ou quantité<input inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value)}/></label>;
 const label=<label>Libellé fictif<input value={note} onChange={e=>setNote(e.target.value)}/></label>;
 const wallet=<label>Réseau<select value={network} onChange={e=>setNetwork(e.target.value)}><option value="OM">Orange Money</option><option value="MTN">MTN MoMo</option></select></label>;
 const product=<label>Article<select value={item} onChange={e=>setItem(e.target.value)}>{state.items.map(p=><option key={p.id} value={p.id}>{p.name} • stock {p.stock[site]??0}</option>)}</select></label>;
 const pick=(a:any[])=> <label>Référence<select value={ref} onChange={e=>setRef(e.target.value)}><option value="">Choisir</option>{a.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>;
 const rows=(a:any[])=>a.length?<ul>{a.map(x=><li key={x.id}>{x.name??x.kind??x.id} {x.amount!==undefined?fcfa(x.amount):""} {x.balance!==undefined?fcfa(x.balance):""} {x.status??""}</li>)}</ul>:<p>Aucune donnée fictive.</p>;
 return <main className="k-shell"><header><strong>KIOSKO</strong><span>ERP Callbox 360°</span></header><p className="k-eyebrow">DÉMONSTRATION — AUCUN PAIEMENT RÉEL</p><label>Établissement<select value={site} onChange={e=>{setSite(authorizedSiteSelection(state.sites,e.target.value)??site);setRef("");setMsg("")}}>{state.sites.map(x=><option key={x.id} value={x.id}>Point {x.id}</option>)}</select></label><nav className="k-nav">{modules.map((m,i)=><button key={m} aria-pressed={i===tab} onClick={()=>{setTab(i);setRef("");setMsg("")}}>{m}</button>)}</nav><h1>{modules[tab]}</h1><section className="k-grid"><article>Espèces<h2>{fcfa(s.cash)}</h2></article><article>Orange Money<h2>{fcfa(s.float.OM)}</h2></article><article>MTN MoMo<h2>{fcfa(s.float.MTN)}</h2></article><article>Caisse commerciale<h2>{fcfa(s.pos)}</h2></article></section><section className="k-panel">
 {tab===0&&<><p>Organisation fictive avec deux sites. Comptes réels et droits à connecter.</p><label>Mode d'exploitation (préférence de démonstration)<select value={mode} onChange={e=>setMode(e.target.value)}>{organizationModes("owner").map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label></>}
 {tab===1&&<>{wallet}<p>Comptes opérateurs fictifs, aucune connexion externe.</p></>}
 {tab===2&&<>{wallet}{money}{buttons([["Dépôt",()=>act("deposit")],["Retrait",()=>act("withdrawal")],["Approvisionnement",()=>act("supply")]])}<p>Saisie déclarative, shift ouvert requis.</p>{rows(r.journal)}</>}
 {tab===3&&<>{money}{label}<p>Shift : {s.open?"ouvert":"fermé"}</p>{Number.isSafeInteger(n)&&n>=0&&<p>Écart indicatif : {fcfa(calculerEcartCaisse(n,s.cash))}</p>}{buttons([["Ouvrir",()=>act("open")],["Clôturer (montant compté)",()=>act("close")],["Dépense",()=>act("expense")],["Commission",()=>act("commission")]])}</>}
 {tab===4&&<>{product}{money}{label}<label>Coût unitaire<input value={cost} onChange={e=>setCost(e.target.value)}/></label>{buttons([["Vendre (quantité)",()=>act("sale")],["Créer article (prix)",()=>act("item",{item:crypto.randomUUID(),cost:/^\d+$/.test(cost)?Number(cost):NaN})]])}</>}
 {tab===5&&<>{label}{money}{product}{pick(scoped(state.suppliers))}{buttons([["Ajouter fournisseur",()=>act("supplier")],["Réception stock",()=>act("receive")]])}{rows(scoped(state.suppliers))}<h3>Prévisualiser un import CSV</h3><label>Données fictives<textarea rows={5} value={csv} onChange={e=>setCsv(e.target.value)}/></label><button onClick={()=>{try{setImportResult(JSON.stringify(previewKioskoStock("kiosko","accessories",csv),null,2))}catch{setImportResult("Import refusé")}}}>Prévisualiser sans modifier le stock</button><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{importResult}</pre></>}
 {tab===6&&<>{label}{money}{pick(scoped(state.credits))}{buttons([["Créance",()=>act("credit")],["Remboursement déclaré",()=>act("repay")]])}{rows(scoped(state.credits))}<p>Registre déclaratif indépendant, sans mouvement de caisse.</p></>}
 {tab===7&&<><p>Période de planning : {objectivePeriod("monthly").period_start} – {objectivePeriod("monthly").period_end}</p>{label}{pick(scoped(state.staff))}{buttons([["Ajouter agent",()=>act("staff")],["Arrivée",()=>act("in")],["Départ",()=>act("out")]])}{rows(scoped(state.staff))}</>}
 {(tab===8||tab===17)&&<><p>CA : {fcfa(r.revenue)} • Commissions : {fcfa(r.commission)} • Charges : {fcfa(r.expense)} • Marge indicative : {fcfa(r.margin)}</p><p>Principal Mobile Money exclu du CA.</p>{rows(r.journal)}{tab===17&&buttons([["Exporter PDF fictif",()=>exportDemo(state,site,"pdf")],["Exporter Excel fictif",()=>exportDemo(state,site,"xlsx")]])}</>}
 {tab===9&&<>{wallet}{money}{buttons([["Demander du float",()=>act("request",{target:site==="A"?"B":"A"})]])}{rows(scoped(state.requests))}<p>Aucun transfert exécuté.</p></>}
 {tab===10&&<>{state.sites.map(x=><p key={x.id}>Point {x.id} : {fcfa(x.cash)}</p>)}<p>Espèces consolidées : {fcfa(state.sites.reduce((a,x)=>a+x.cash,0))}</p></>}
 {(tab===11||tab===15)&&<>{r.alerts.length?r.alerts.map(x=><p key={x}>Float bas : {x} — contrôle humain.</p>):<p>Aucune alerte au seuil fictif de 10 000 FCFA.</p>}{tab===15&&<ul>{businessAdvice({gross_margin_fcfa:r.margin,supplier_payable_fcfa:"0",low_stock_count:state.items.filter(p=>(p.stock[site]??0)<3).length,open_purchase_orders:0,sales_lines:r.journal.filter(x=>x.kind==="sale").length}).map((x,i)=><li key={i}>{x}</li>)}</ul>}</>}
 {tab===12&&<><p>FAQ : ouvrir le shift, saisir une opération, compter et clôturer.</p>{label}{buttons([["Brouillon ticket",()=>{try{const draft=supportDraft({subject:note,description:"Demande fictive",category:"other",consent:true});act("ticket",{note:draft.title})}catch{setMsg("Brouillon invalide")}}]])}{rows(scoped(state.tickets))}</>}
 {tab===13&&<p>Connecteur NAXA SECURITY non raccordé.</p>}
 {tab===14&&<>{label}{buttons([["Référence parrainage",()=>{const code=referralCodeFromHash("#referral="+note);if(code)act("referral",{note:code});else setMsg("Code fictif invalide : 32 caractères hexadécimaux") }]])}{rows(scoped(state.referrals))}<p>Aucune récompense déclenchée.</p></>}
 {tab===16&&<><label>Formule<select value={plan} onChange={e=>setPlan(e.target.value)}>{["ESSENTIEL","PLUS","RESEAU","ENTREPRISE"].map(p=><option key={p}>{p}</option>)}</select></label><label>Durée<select value={months} onChange={e=>setMonths(Number(e.target.value))}><option value={1}>Mensuelle</option><option value={12}>Annuelle</option></select></label><p>Devis : {fcfa(quote(plan,months))}. Aucun paiement ni activation.</p></>}
 <p role="status">{msg}</p></section><p>Données fictives en mémoire, perdues au rechargement. Ne pas saisir de données réelles.</p></main>
}
createRoot(document.getElementById("root")!).render(<React.StrictMode>{import.meta.env.VITE_KIOSKO_MODE==="connected"?<ConnectedEntry/>:<App/>}</React.StrictMode>);
