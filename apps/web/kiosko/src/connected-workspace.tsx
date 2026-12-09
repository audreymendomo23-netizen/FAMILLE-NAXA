import React,{useCallback,useEffect,useRef,useState} from "react";
import {createRpcTransport,readWorkspaceContext} from "./rpc-transport.mjs";
import {treasuryCommand} from "./treasury-contract.mjs";
import {IdentityScreen} from "./identity-screen";
import {createIdentityClient} from "./identity-client.mjs";
import {exportConnectedJournal} from "./connected-report.mjs";
import {createDurableTreasury,recoveryMessage} from "./durable-treasury.mjs";
import {OfflineCapturePanel} from "./offline-capture-panel";
import {OperationsPanel} from "./operations-panel";
import {ConnectedBusiness} from "./connected-business";
import {readOrganizationSubscription} from "./central-contract.mjs";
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
 {ctx&&!chosen&&<><p>Aucun établissement opérationnel autorisé. Contactez votre administrateur.</p><BillingOnly context={ctx} invoke={invoke}/></>}
 {chosen&&<ScopedWorkspace key={ctx.actor+":"+chosen.org_id+":"+site} context={ctx} chosen={chosen} invoke={invoke} changeSite={S}/>}
 </main>;
}
function BillingOnly({context,invoke}:any){
 const [billing,L]=useState<any>(null),[status,M]=useState("");return <section className="k-panel"><h2>Abonnements</h2>{(context.billing_orgs??[]).map((o:any)=><button key={o.org_id} onClick={async()=>{L(null);M("");try{L(await readOrganizationSubscription({orgId:o.org_id,appId:context.app_id},invoke))}catch{M("Abonnement indisponible")}}}>{o.name}</button>)}{billing&&<><p>{billing.workspace_allowed?"Accès autorisé":"Accès métier suspendu"}</p>{billing.subscriptions.map((x:any)=><p key={x.id}>{x.plan_code} · {x.status} · {fmt(x.amount_xaf)}</p>)}</>}<p role="status">{status}</p></section>
}
function ScopedWorkspace({context,chosen,invoke,changeSite}:any){
 const [bridge]=useState(()=>createWorkspaceBridge({appCode:"kiosko",orgId:chosen.org_id,appId:context.app_id,siteId:chosen.site_id,userId:context.actor},invoke));
 const [data,D]=useState<any>(null),[amount,A]=useState(""),[network,N]=useState("OM"),[busy,B]=useState(false),[status,M]=useState(""),[billing,L]=useState<any>(null),[budget,G]=useState<any>(null);
 const [businessLocked,setBusinessLocked]=useState(false);
 const pending=useRef<any>(null),lock=useRef(false),alive=useRef(true);
 const durable=useRef<any>(null);const [ready,setReady]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;B(true);try{await fn()}catch(e){if(alive.current)M(recoveryMessage(e))}finally{lock.current=false;if(alive.current)B(false)}}
 async function load(){const r=await bridge.treasury();if(alive.current)D(r)}
 useEffect(()=>{void run(async()=>{await load();durable.current=await createDurableTreasury({appCode:"kiosko",orgId:chosen.org_id,appId:context.app_id,siteId:chosen.site_id,userId:context.actor},invoke);pending.current=await durable.current.restore();setReady(true);if(pending.current)M("Une opération précédente attend confirmation. Reprendre la même demande.")})},[]);
 async function send(kind?:string){
  await run(async()=>{
   if(!chosen.write||!data||!ready||!durable.current)throw Error("ACCESS_DENIED");
   const n=kind==="open"?0:/^\d+$/.test(amount)?Number(amount):NaN;
   if(!pending.current){
    if(!kind||!Number.isSafeInteger(n)||n<0)throw Error("INVALID_AMOUNT");
    const candidate={eventId:crypto.randomUUID(),kind,network:["open","close"].includes(kind)?null:network,amount:n,version:data.version};
    treasuryCommand({appCode:"kiosko",orgId:chosen.org_id,appId:context.app_id,siteId:chosen.site_id,userId:context.actor},candidate);await durable.current.stage(candidate);pending.current=candidate;
   }
   await durable.current.send(pending.current.eventId);pending.current=null;
   if(alive.current){D(null);M("Opération déclarative enregistrée. Aucun paiement opérateur confirmé.");A("")}
   await load();
  });
 }
 const locked=busy||!!pending.current||businessLocked||!ready||!data;
 return <><label>Établissement<select value={chosen.site_id} disabled={locked} onChange={e=>changeSite(e.target.value)}>{context.sites.filter((s:any)=>s.read).map((s:any)=><option key={s.site_id} value={s.site_id}>{s.name}</option>)}</select></label>
 <h1>Trésorerie</h1>{data&&<section className="k-grid">{[["Espèces",data.cash],["Orange Money",data.om],["MTN MoMo",data.mtn]].map(([label,n])=><article key={label}>{label}<h2>{fmt(n)}</h2></article>)}</section>}
 <section className="k-panel"><p>{data?data.shift_open?"Caisse ouverte":"Caisse fermée":"Solde non chargé"}</p>
 <button disabled={locked} onClick={()=>run(load)}>Actualiser les soldes</button>
 {chosen.write&&data&&<><label>Réseau<select value={network} disabled={locked} onChange={e=>N(e.target.value)}><option value="OM">Orange Money</option><option value="MTN">MTN MoMo</option></select></label><label>Montant FCFA<input inputMode="numeric" value={amount} disabled={locked} onChange={e=>A(e.target.value)}/></label>
 {data.declarative_enabled===true&&<p>Les nouvelles opérations passent par les déclarations opérateurs.</p>}
 <div className="k-actions">{(data.shift_open?[["deposit","Dépôt"],["withdrawal","Retrait"],["supply","Approvisionnement"],["close","Clôturer (montant compté)"]]:[["open","Ouvrir la caisse"]]).filter(([kind])=>data.declarative_enabled!==true||["open","close"].includes(kind)).map(([kind,label])=><button key={kind} disabled={locked} onClick={()=>send(kind)}>{label}</button>)}</div>
 {pending.current&&<button disabled={busy} onClick={()=>send()}>Reprendre la même demande</button>}</>}
 <p role="status">{status}</p>{!ready&&!busy&&<button onClick={()=>location.reload()}>Réessayer la récupération sécurisée</button>}{ready&&!data&&!busy&&<button onClick={()=>run(load)}>Recharger les soldes</button>}</section>
 <section className="k-panel"><h2>Abonnement</h2><button disabled={locked} onClick={()=>run(async()=>L(await bridge.subscription()))}>Consulter l’abonnement</button>{billing&&<><p>{billing.workspace_allowed?"Accès autorisé":"Accès indisponible"}</p>{billing.subscriptions.map((x:any)=><p key={x.id}>{x.plan_code} · {x.status} · {fmt(x.amount_xaf)}</p>)}</>}
 <h2>Budget mensuel</h2><button disabled={locked} onClick={()=>run(async()=>G(await bridge.budget(month())))}>Consulter le budget</button>{budget&&<ul>{budget.lines.map((x:any)=><li key={x.category}>{x.category} : {x.budget_xaf===null?"Non défini":fmt(x.budget_xaf)} · Charges déclarées {fmt(x.declared_expense_xaf)}</li>)}</ul>}</section>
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
