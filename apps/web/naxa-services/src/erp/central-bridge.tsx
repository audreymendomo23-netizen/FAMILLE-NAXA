import React,{useEffect,useRef,useState} from "react";
import {privateRequest} from "./private-request";
import {rosterApiOrigin} from "./staff-roster";
import {bridgeId,supportReceipt,securitySnapshot} from "./central-bridge-contract";
type Props={orgId:string;siteId:string;locale:string;authEndpoint:string;anonKey:string;getToken:()=>Promise<string>};
type Ticket={id:string;title:string};
const tr=(locale:string,fr:string,en:string,ff:string)=>locale==="en"?en:locale.startsWith("ff")?ff:fr;
function useBridge(p:Props){
 const token=useRef(p.getToken);token.current=p.getToken;
 const scope=useRef<AbortController|null>(null),busyRef=useRef(false);
 const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{
  const reset=()=>{scope.current?.abort();scope.current=null;busyRef.current=false;setBusy(false);setFailed(false);};
  const sync=()=>{reset();if(document.visibilityState!=="hidden")scope.current=new AbortController();};
  sync();document.addEventListener("visibilitychange",sync);
  return()=>{document.removeEventListener("visibilitychange",sync);scope.current?.abort();scope.current=null;};
 },[]);
 async function run<T>(name:"ns_v1_security_snapshot"|"ns_v1_forward_support_ticket",body:Record<string,string>,accept:(r:unknown)=>T,apply:(r:T)=>void){
  const active=scope.current;if(!active||active.signal.aborted||busyRef.current)return;
  busyRef.current=true;setBusy(true);setFailed(false);
  const current=()=>scope.current===active&&!active.signal.aborted&&document.visibilityState!=="hidden";
  try{
   if(!p.anonKey)throw Error("BRIDGE_UNAVAILABLE");
   const payload={p_org:bridgeId(p.orgId),p_site:bridgeId(p.siteId),...body};
   const result=await privateRequest<unknown>(active.signal,current,token.current,(t,s)=>fetch(rosterApiOrigin(p.authEndpoint)+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:p.anonKey,Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify(payload),cache:"no-store",credentials:"omit",signal:s}));
   if(current())apply(accept(result));
  }catch{if(scope.current===active)setFailed(true);}
  finally{if(scope.current===active){busyRef.current=false;setBusy(false);}}
 }
 return {run,busy,failed};
}
export function CentralSupportBridge(p:Props&{tickets:Ticket[]}){
 const {run,busy,failed}=useBridge(p);
 const [selected,setSelected]=useState(""),[receipt,setReceipt]=useState<ReturnType<typeof supportReceipt>|undefined>();
 useEffect(()=>{const hide=()=>{if(document.visibilityState==="hidden"){setSelected("");setReceipt(undefined);}};document.addEventListener("visibilitychange",hide);return()=>document.removeEventListener("visibilitychange",hide);},[]);
 const t=(a:string,b:string,c:string)=>tr(p.locale,a,b,c);
 return <section className="card" aria-label={t("Support central","Central support","Ballal hakkunde")}><h2>{t("Support central","Central support","Ballal hakkunde")}</h2>
 <p>{t("Transmettez une demande déjà confirmée. Cette action ne démarre ni chat ni appel.","Forward a confirmed request. This does not start a chat or call.","Neldu ɗaɓɓitannde tabbitinaande. Ɗum udditaa jokkondiral walla noddaandu.")}</p>
 <label>{t("Demande confirmée","Confirmed request","Ɗaɓɓitannde tabbitinaande")}<select value={selected} disabled={busy} onChange={e=>{setSelected(e.target.value);setReceipt(undefined);}}><option value="">—</option>{p.tickets.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
 <button className="btn secondary" disabled={busy||!p.tickets.some(x=>x.id===selected)} onClick={()=>{setReceipt(undefined);void run("ns_v1_forward_support_ticket",{p_request:selected},r=>supportReceipt(r,selected),setReceipt);}}>{t("Transmettre au support","Forward to support","Neldu to ballal")}</button>
 {failed&&<p role="alert">{t("Transmission non confirmée. Vérifiez avant de réessayer.","Forwarding not confirmed. Check before retrying.","Neldol tabbitinaaka. Ƴeewto hade etagol.")}</p>}
 {receipt===null&&<p role="status">{t("Support central indisponible pour ce site.","Central support unavailable for this site.","Ballal hakkunde heɓotaake e nokkuure ndee.")}</p>}
 {receipt&&<p role="status">{t("Ticket central confirmé","Central ticket confirmed","Ɗaɓɓitannde hakkunde tabbitinaande")} · {receipt.id} · {receipt.status}</p>}</section>;
}
export function SecuritySnapshotBridge(p:Props){
 const {run,busy,failed}=useBridge(p),[snapshot,setSnapshot]=useState<ReturnType<typeof securitySnapshot>|undefined>();
 useEffect(()=>{const hide=()=>{if(document.visibilityState==="hidden")setSnapshot(undefined);};document.addEventListener("visibilitychange",hide);return()=>document.removeEventListener("visibilitychange",hide);},[]);
 const t=(a:string,b:string,c:string)=>tr(p.locale,a,b,c);
 return <section className="card" aria-label="NAXA SECURITY"><h2>NAXA SECURITY</h2>
 <p>{t("Équipements et incidents autorisés du site. Aucun flux vidéo n’est ouvert ici.","Authorized devices and incidents for the site. No video stream is opened here.","Kaɓirɗe e caɗeele yamiraaɗe. Widewoo udditaaka ɗoo.")}</p>
 <button className="btn secondary" disabled={busy||!p.siteId} onClick={()=>{setSnapshot(undefined);void run("ns_v1_security_snapshot",{},securitySnapshot,setSnapshot);}}>{t("Actualiser NAXA SECURITY","Refresh NAXA SECURITY","Hesɗitin NAXA SECURITY")}</button>
 {failed&&<p role="alert">{t("Lecture non confirmée.","Read not confirmed.","Janngugol tabbitinaaka.")}</p>}
 {snapshot===null&&<p role="status">{t("Site non raccordé ou non autorisé.","Site not linked or authorized.","Nokkuure jokkitaaka walla yamiraaka.")}</p>}
 {snapshot&&<><h3>{t("Équipements","Devices","Kaɓirɗe")} ({snapshot.devices.length})</h3><ul>{snapshot.devices.map(x=><li key={x.id}>{x.label} · {x.kind}</li>)}</ul><h3>{t("Incidents","Incidents","Caɗeele")} ({snapshot.incidents.length})</h3><ul>{snapshot.incidents.map(x=><li key={x.id}>{x.subject} · {x.priority} · {x.state}</li>)}</ul></>}</section>;
}
