import React,{useCallback,useEffect,useRef,useState} from "react";
import {createRpcTransport,readWorkspaceContext} from "./rpc-transport.mjs";
import {treasuryCommand} from "./treasury-contract.mjs";
import {IdentityScreen} from "./identity-screen";
import {createIdentityClient} from "./identity-client.mjs";
import {exportConnectedJournal} from "./connected-report.mjs";
import {createDurableTreasury,recoveryMessage} from "./durable-treasury.mjs";
import {OfflineCapturePanel} from "./offline-capture-panel";
import {OperationsPanel} from "./operations-panel";
import {SupportAgentPanel} from "./support-workflow-panel";
import {ConnectedBusiness} from "./connected-business";
import {readOrganizationSubscription,createBillingEvidence} from "./central-contract.mjs";
import {createWorkspaceBridge} from "./workspace-bridge.mjs";
const fmt=(n:number|string)=>new Intl.NumberFormat("fr-CM").format(BigInt(n))+" FCFA";
const month=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Africa/Douala"}).format(new Date()).slice(0,7)+"-01";
export function configuredTransport(origin:string,key:string,sessionPath:string){
 // Candidate same-origin central session broker: no tokens in URLs or localStorage.
 if(!sessionPath.startsWith("/")||sessionPath.startsWith("//")||new URL(sessionPath,location.origin).origin!==location.origin)throw Error("SESSION_CONFIG");
 return createRpcTransport({origin,publishableKey:key,getAccessToken:async()=>{
  const r=await fetch(sessionPath,{credentials:"same-origin",cache:"no-store",redirect:"error",headers:{Accept:"application/json"}});
  if(!r.ok)throw Error("AUTH_REQUIRED");const j=await r.json();
  if(j?.app_code!=="kiosko"||typeof j.access_token!=="string")throw Error("AUTH_REQUIRED");return j.access_token;
 }});
}
export function ConnectedWorkspace({invoke}:{invoke:(op:string,args:Record<string,unknown>)=>Promise<any>}){
 const [ctx,C]=useState<any>(null),[site,S]=useState(""),[error,E]=useState(""),[reload,R]=useState(0);
 useEffect(()=>{let active=true;C(null);S("");E("");readWorkspaceContext(invoke).then(x=>{if(active){C(x);S(x.sites.find((s:any)=>s.read)?.site_id??"")}}).catch(()=>{if(active)E("Session indisponible ou accès refusé. Reconnectez-vous auprès de NAXA.")});return()=>{active=false}},[invoke,reload]);
 const chosen=ctx?.sites.find((x:any)=>x.site_id===site&&x.read);
 return <main className="k-shell"><header><strong>KIOSKO</strong><span>Espace connecté</span></header>
 {error&&<p role="alert">{error}</p>}{!ctx&&<button onClick={()=>R(x=>x+1)}>Vérifier la session</button>}
 {ctx&&!chosen&&<><p>Aucun établissement opérationnel autorisé. Contactez votre administrateur.</p><BillingOnly context={ctx} invoke={invoke} onReload={()=>R(x=>x+1)}/><SupportAgentPanel key={ctx.actor+":"+ctx.app_id} context={ctx} invoke={invoke}/></>}
 {chosen&&<ScopedWorkspace key={ctx.actor+":"+chosen.org_id+":"+site} context={ctx} chosen={chosen} invoke={invoke} changeSite={S}/>}
 </main>;
}
function BillingEvidencePanel({orgId,appId,userId,invoke,disabled=false}:any){
 const bridge=React.useMemo(()=>createBillingEvidence({orgId,appId,userId},invoke),[orgId,appId,userId,invoke]);
 const [history,H]=useState<any[]>([]),[claims,C]=useState<any[]>([]),[intent,I]=useState(""),[provider,P]=useState("OM"),[reference,F]=useState(""),[amount,A]=useState(""),[status,M]=useState(""),[busy,B]=useState(false),[loaded,L]=useState(false);
 const pending=useRef<Record<string,unknown>|null>(null),guard=useRef(false);
 async function refresh(){const [h,c]=await Promise.all([bridge.history(),bridge.claims()]);H(h);C(c);L(true)}
 async function run(fn:()=>Promise<void>){if(guard.current||disabled)return;guard.current=true;B(true);M("");try{await fn()}catch{M(pending.current?"Réponse non confirmée. Reprendre le même justificatif ou vérifier son état.":"Accès ou données indisponibles.")}finally{guard.current=false;B(false)}}
 async function send(){await run(async()=>{if(!pending.current){const selected=history.find(x=>x.id===intent&&["pending","submitted","matched"].includes(x.status));if(!selected)throw Error("INVALID_INTENT");if(!/^\d+$/.test(amount))throw Error("INVALID_AMOUNT");const event=await bridge.stableEvent(intent,provider,reference,Number(amount));pending.current=bridge.prepare(intent,provider,reference,Number(amount),event)}const r=await bridge.submit(pending.current);pending.current=null;F("");A("");M(r.amount_matches?"Justificatif enregistré, en attente de rapprochement.":"Justificatif enregistré : montant à examiner.");await refresh()})}
 const locked=busy||disabled,fieldsLocked=locked||!!pending.current;
 return <section className="k-panel"><h3>Justificatifs de paiement My NAXA</h3><p>Déclarez uniquement un règlement déjà effectué. Ne saisissez jamais de PIN, OTP ou SMS brut. Aucun paiement ni activation ne sera déclenché ici.</p>
 <button disabled={locked} onClick={()=>run(async()=>{await refresh();if(pending.current){const c=(await bridge.claims()).find(x=>x.event_id===pending.current?.p_id&&x.intent_id===pending.current?.p_intent&&x.provider===pending.current?.p_provider&&x.reference===pending.current?.p_reference&&x.amount_xaf===String(pending.current?.p_amount));if(c){pending.current=null;F("");A("");M("Justificatif retrouvé dans le registre.")}}})}>Actualiser les intentions et justificatifs</button>
 {loaded&&<><label>Intention de paiement<select disabled={fieldsLocked} value={intent} onChange={e=>I(e.target.value)}><option value="">Choisir</option>{history.filter(x=>["pending","submitted","matched"].includes(x.status)).map(x=><option key={x.id} value={x.id}>{fmt(x.amount_xaf)} · {x.status} · {x.id.slice(-8)}</option>)}</select></label>
 <label>Réseau<select disabled={fieldsLocked} value={provider} onChange={e=>P(e.target.value)}><option value="OM">Orange Money</option><option value="MTN">MTN MoMo</option></select></label>
 <label>Référence opérateur<input disabled={fieldsLocked} value={reference} maxLength={64} onChange={e=>F(e.target.value)}/></label><label>Montant réellement réglé (FCFA)<input disabled={fieldsLocked} inputMode="numeric" value={amount} onChange={e=>A(e.target.value)}/></label>
 <button disabled={locked||!pending.current&&(!intent||!reference||!amount)} onClick={send}>{pending.current?"Reprendre le même justificatif":"Déclarer le justificatif"}</button>
 {claims.length===0&&<p>Aucun justificatif enregistré.</p>}{claims.map(x=><article key={x.event_id}><p>{x.provider} · {x.reference} · {fmt(x.amount_xaf)} · {x.status==="canonical_match"?"Rapprochement central confirmé":"À examiner"}</p>{x.acknowledged_at?<p>Accusé local enregistré.</p>:x.status==="canonical_match"&&<button disabled={fieldsLocked} onClick={()=>run(async()=>{await bridge.acknowledge(x.event_id);await refresh()})}>Enregistrer l’accusé local</button>}</article>)}</>}
 <p role="status">{status}</p></section>
}
function BillingOnly({context,invoke,onReload}:any){
 const [billing,L]=useState<any>(null),[status,M]=useState(""),[busy,B]=useState(false),[org,O]=useState("");
 const guard=useRef(false);
 return <section className="k-panel"><h2>Abonnements</h2>{(context.billing_orgs??[]).map((o:any)=><button disabled={busy} key={o.org_id} onClick={async()=>{if(guard.current)return;guard.current=true;B(true);L(null);O("");M("");try{L(await readOrganizationSubscription({orgId:o.org_id,appId:context.app_id},invoke));O(o.org_id)}catch{M("Abonnement indisponible")}finally{guard.current=false;B(false)}}}>{o.name}</button>)}{billing&&<><p>{billing.workspace_allowed?"Accès autorisé":"Accès métier suspendu"}</p>{billing.subscriptions.map((x:any)=><p key={x.id}>{x.plan_code} · {x.status} · {fmt(x.amount_xaf)}</p>)}<button onClick={onReload}>Revérifier mon accès auprès de My NAXA</button></>}{org&&<BillingEvidencePanel key={org} orgId={org} appId={context.app_id} userId={context.actor} invoke={invoke}/>}<p role="status">{status}</p></section>
}
function ScopedWorkspace({context,chosen,invoke,changeSite}:any){
 const [bridge]=useState(()=>createWorkspaceBridge({appCode:"kiosko",orgId:chosen.org_id,appId:context.app_id,siteId:chosen.site_id,userId:context.actor},invoke));
 const [data,D]=useState<any>(null),[amount,A]=useState(""),[network,N]=useState("OM"),[busy,B]=useState(false),[status,M]=useState(""),[billing,L]=useState<any>(null),[budget,G]=useState<any>(null);
 const [businessLocked,setBusinessLocked]=useState(false),[varianceReason,setVarianceReason]=useState("");
 const pending=useRef<any>(null),lock=useRef(false),alive=useRef(true);
 const durable=useRef<any>(null);const [ready,setReady]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;B(true);try{await fn()}catch(e){if(alive.current)M(recoveryMessage(e))}finally{lock.current=false;if(alive.current)B(false)}}
 async function load(){const r=await bridge.treasury();if(alive.current)D(r)}
 useEffect(()=>{void run(async()=>{await load();durable.current=await createDurableTreasury({appCode:"kiosko",orgId:chosen.org_id,appId:context.app_id,siteId:chosen.site_id,userId:context.actor},invoke);pending.current=await durable.current.restore();setReady(true);if(pending.current)M("Une opération précédente attend confirmation. Reprendre la même demande.")})},[]);
 async function send(kind?:string){
  if(businessLocked||lock.current)return;
  await run(async()=>{
   if(!chosen.write||!data||!ready||!durable.current)throw Error("ACCESS_DENIED");
   const n=kind==="open"?0:/^\d+$/.test(amount)?Number(amount):NaN;
   if(!pending.current){
    if(!kind||!Number.isSafeInteger(n)||n<0)throw Error("INVALID_AMOUNT");
    if(kind==="close"&&n!==data.cash&&!varianceReason){M("Sélectionnez le motif de l’écart avant de clôturer.");return}
    const candidate={eventId:crypto.randomUUID(),kind,network:["open","close"].includes(kind)?null:network,amount:n,version:data.version,...(kind==="close"&&n!==data.cash?{varianceReason}:{})};
    treasuryCommand({appCode:"kiosko",orgId:chosen.org_id,appId:context.app_id,siteId:chosen.site_id,userId:context.actor},candidate);await durable.current.stage(candidate);pending.current=candidate;
   }
   await durable.current.send(pending.current.eventId);pending.current=null;
   if(alive.current){D(null);M("Opération déclarative enregistrée. Aucun paiement opérateur confirmé.");A("");setVarianceReason("")}
   await load();
  });
 }
 const locked=busy||!!pending.current||businessLocked||!ready||!data;
 return <><label>Établissement<select value={chosen.site_id} disabled={locked} onChange={e=>changeSite(e.target.value)}>{context.sites.filter((s:any)=>s.read).map((s:any)=><option key={s.site_id} value={s.site_id}>{s.name}</option>)}</select></label>
 <h1>Trésorerie</h1>{data&&<section className="k-grid">{[["Espèces",data.cash],["Orange Money",data.om],["MTN MoMo",data.mtn]].map(([label,n])=><article key={label}>{label}<h2>{fmt(n)}</h2></article>)}</section>}
 <section className="k-panel" aria-label="Opérations de trésorerie" aria-busy={busy||businessLocked||!ready}><p>{data?data.shift_open?"Caisse ouverte":"Caisse fermée":"Solde non chargé"}</p>
 <button disabled={locked} onClick={()=>run(load)}>Actualiser les soldes</button>
 {chosen.write&&data&&<><label>Réseau<select value={network} disabled={locked} onChange={e=>N(e.target.value)}><option value="OM">Orange Money</option><option value="MTN">MTN MoMo</option></select></label><label>Montant FCFA<input inputMode="numeric" value={amount} disabled={locked} onChange={e=>A(e.target.value)}/></label>
 {data.shift_open&&/^\d+$/.test(amount)&&Number.isSafeInteger(Number(amount))&&Number(amount)!==data.cash&&<div><p>Pour la clôture : écart compté/théorique {fmt(Number(amount)-data.cash)}. Le solde théorique reste inchangé.</p><label>Motif de l’écart de clôture<select value={varianceReason} disabled={locked} onChange={e=>setVarianceReason(e.target.value)}><option value="">Choisir</option>{[["count_error","Erreur de comptage"],["cash_missing","Espèces manquantes"],["cash_surplus","Excédent d’espèces"],["unrecorded_operation","Opération non enregistrée"],["investigation_pending","Écart à investiguer"]].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>}
 {data.declarative_enabled===true&&<p>Les nouvelles opérations passent par les déclarations opérateurs.</p>}
 <div className="k-actions">{(data.shift_open?[["deposit","Dépôt"],["withdrawal","Retrait"],["supply","Approvisionnement"],["close","Clôturer (montant compté)"]]:[["open","Ouvrir la caisse"]]).filter(([kind])=>data.declarative_enabled!==true||["open","close"].includes(kind)).map(([kind,label])=><button key={kind} disabled={locked} onClick={()=>send(kind)}>{label}</button>)}</div>
 {pending.current&&<button disabled={busy} onClick={()=>send()}>Reprendre la même demande</button>}</>}
 <p role="status">{status}</p>{!ready&&!busy&&<button onClick={()=>location.reload()}>Réessayer la récupération sécurisée</button>}{ready&&!data&&!busy&&<button onClick={()=>run(load)}>Recharger les soldes</button>}</section>
 <section className="k-panel"><h2>Abonnement</h2><button disabled={locked} onClick={()=>run(async()=>L(await bridge.subscription()))}>Consulter l’abonnement</button>{billing&&<><p>{billing.workspace_allowed?"Accès autorisé":"Accès indisponible"}</p>{billing.subscriptions.map((x:any)=><p key={x.id}>{x.plan_code} · {x.status} · {fmt(x.amount_xaf)}</p>)}</>}
 <h2>Budget mensuel</h2><button disabled={locked} onClick={()=>run(async()=>G(await bridge.budget(month())))}>Consulter le budget</button>{budget&&<ul>{budget.lines.map((x:any)=><li key={x.category}>{x.category} : {x.budget_xaf===null?"Non défini":fmt(x.budget_xaf)} · Charges déclarées {fmt(x.declared_expense_xaf)}</li>)}</ul>}</section>
 <BillingEvidencePanel orgId={chosen.org_id} appId={context.app_id} userId={context.actor} invoke={invoke} disabled={locked}/>
 <section className="k-panel"><h2>Export du journal déclaratif</h2>{["pdf","xlsx"].map(f=><button key={f} disabled={locked} onClick={()=>run(async()=>{await exportConnectedJournal({appCode:"kiosko",orgId:chosen.org_id,appId:context.app_id,siteId:chosen.site_id,userId:context.actor},invoke,f);M("Export du journal effectué.")})}>{f.toUpperCase()}</button>)}<p>100 premiers enregistrements au maximum. Aucun paiement opérateur confirmé.</p></section>
 {chosen.write&&<OfflineCapturePanel scope={{appCode:"kiosko",orgId:chosen.org_id,appId:context.app_id,siteId:chosen.site_id,userId:context.actor}} invoke={invoke} disabled={locked} onSynced={load}/>}
 <OperationsPanel scope={{appCode:"kiosko",orgId:chosen.org_id,appId:context.app_id,siteId:chosen.site_id,userId:context.actor}} invoke={invoke} disabled={locked}/>
 <ConnectedBusiness scope={{appCode:"kiosko",orgId:chosen.org_id,appId:context.app_id,siteId:chosen.site_id,userId:context.actor}} invoke={invoke} canWrite={chosen.write} sites={context.sites} onTransfer={load} onLock={setBusinessLocked} externalLock={busy||!!pending.current||!ready}/>
 <p>Les parcours non raccordés restent indisponibles. Aucun basculement automatique vers les données fictives.</p></>;
}
export function ConnectedEntry(){
 const [connected,setConnected]=useState(false);
 const onConnected=useCallback(()=>setConnected(true),[]);
 const [config]=useState(()=>{try{const sessionPath=import.meta.env.VITE_KIOSKO_SESSION_PATH||"/api/session";return {invoke:configuredTransport(import.meta.env.VITE_KIOSKO_RPC_ORIGIN??"",import.meta.env.VITE_KIOSKO_PUBLISHABLE_KEY??"",sessionPath),client:createIdentityClient({endpoint:import.meta.env.VITE_KIOSKO_IDENTITY_ENDPOINT??"",sessionPath,origin:location.origin})}}catch{return null}});
 return config?(connected?<ConnectedWorkspace invoke={config.invoke}/>:<IdentityScreen client={config.client} onConnected={onConnected}/>):<main className="k-shell"><h1>KIOSKO</h1><p role="alert">Espace connecté non configuré. Aucun accès métier disponible.</p></main>;
}
