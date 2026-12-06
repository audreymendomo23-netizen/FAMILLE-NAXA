import React,{useEffect,useRef,useState} from "react";
import {privateRequest} from "./private-request";
import {rosterApiOrigin} from "./staff-roster";
import {bridgeId,supportReceipt,securitySnapshot,personalSupportRequests,mediaGrants,mediaPlayback,mediaGrantStillValid,livecareThread} from "./central-bridge-contract";
type Props={orgId:string;siteId:string;locale:string;authEndpoint:string;anonKey:string;getToken:()=>Promise<string>};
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
 async function run<T>(name:"ns_v1_security_snapshot"|"ns_v1_forward_support_ticket"|"ns_v1_my_support_requests"|"ns_v1_security_media_list"|"ns_v1_security_media_open"|"ns_v1_livecare",body:Record<string,string>,accept:(r:unknown)=>T,apply:(r:T)=>void){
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
export function CentralSupportBridge(p:Props){
 const {run,busy,failed}=useBridge(p);
 const [selected,setSelected]=useState(""),[receipt,setReceipt]=useState<ReturnType<typeof supportReceipt>|undefined>(),[own,setOwn]=useState<ReturnType<typeof personalSupportRequests>|undefined>(),[chat,setChat]=useState("");
 useEffect(()=>{const hide=()=>{if(document.visibilityState==="hidden"){setSelected("");setReceipt(undefined);setOwn(undefined);setChat("");}};document.addEventListener("visibilitychange",hide);return()=>document.removeEventListener("visibilitychange",hide);},[]);
 const t=(a:string,b:string,c:string)=>tr(p.locale,a,b,c);
 return <section className="card" aria-label={t("Support central","Central support","Ballal hakkunde")}><h2>{t("Support central","Central support","Ballal hakkunde")}</h2>
 <p>{t("Transmettez une demande déjà confirmée. Les conversations nécessitent un raccordement Livecare autorisé.","Forward a confirmed request. Conversations require an authorized Livecare link.","Neldu ɗaɓɓitannde tabbitinaande.")}</p>
 <button className="btn secondary" disabled={busy} onClick={()=>{setSelected("");setReceipt(undefined);setOwn(undefined);void run("ns_v1_my_support_requests",{},personalSupportRequests,setOwn);}}>{t("Actualiser mes demandes","Refresh my requests","Hesɗitin ɗaɓɓitanɗe am")}</button>
 {own===null&&<p role="status">{t("Support central indisponible.","Central support unavailable.","Ballal hakkunde heɓotaake.")}</p>}{own?.map(x=><p key={x.id}>{x.title} · {x.status??t("Non transmise","Not forwarded","Neldaaka")}</p>)}
 <label>{t("Demande confirmée","Confirmed request","Ɗaɓɓitannde tabbitinaande")}<select value={selected} disabled={busy} onChange={e=>{setSelected(e.target.value);setReceipt(undefined);}}><option value="">—</option>{(own??[]).filter(x=>x.status===null).map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
 <button className="btn secondary" disabled={busy||!own?.some(x=>x.id===selected&&x.status===null)} onClick={()=>{setReceipt(undefined);void run("ns_v1_forward_support_ticket",{p_request:selected},r=>supportReceipt(r,selected),r=>{setReceipt(r);if(r)setOwn(old=>old?.map(x=>x.id===r.id?{...x,status:r.status}:x));});}}>{t("Transmettre au support","Forward to support","Neldu to ballal")}</button>
 {failed&&<p role="alert">{t("Transmission non confirmée. Vérifiez avant de réessayer.","Forwarding not confirmed. Check before retrying.","Neldol tabbitinaaka. Ƴeewto hade etagol.")}</p>}
 {receipt===null&&<p role="status">{t("Support central indisponible pour ce site.","Central support unavailable for this site.","Ballal hakkunde heɓotaake e nokkuure ndee.")}</p>}
 {receipt&&<p role="status">{t("Ticket central confirmé","Central ticket confirmed","Ɗaɓɓitannde hakkunde tabbitinaande")} · {receipt.id} · {receipt.status}</p>}{own?.map(x=><button key={x.id} className="btn secondary" onClick={()=>setChat(x.id)}>{t("Conversation","Conversation","Jokkondiral")} · {x.title}</button>)}{chat&&own?.some(x=>x.id===chat)&&<LivecareThread key={chat} {...p} ticket={chat}/>}</section>;
}
export function SecuritySnapshotBridge(p:Props){
 const {run,busy,failed}=useBridge(p),[snapshot,setSnapshot]=useState<ReturnType<typeof securitySnapshot>|undefined>();
 useEffect(()=>{const hide=()=>{if(document.visibilityState==="hidden")setSnapshot(undefined);};document.addEventListener("visibilitychange",hide);return()=>document.removeEventListener("visibilitychange",hide);},[]);
 const t=(a:string,b:string,c:string)=>tr(p.locale,a,b,c);
 return <section className="card" aria-label="NAXA SECURITY"><h2>NAXA SECURITY</h2>
 <p>{t("Équipements et incidents autorisés du site.","Authorized devices and incidents for the site.","Kaɓirɗe e caɗeele yamiraaɗe.")}</p>
 <button className="btn secondary" disabled={busy||!p.siteId} onClick={()=>{setSnapshot(undefined);void run("ns_v1_security_snapshot",{},securitySnapshot,setSnapshot);}}>{t("Actualiser NAXA SECURITY","Refresh NAXA SECURITY","Hesɗitin NAXA SECURITY")}</button>
 {failed&&<p role="alert">{t("Lecture non confirmée.","Read not confirmed.","Janngugol tabbitinaaka.")}</p>}
 {snapshot===null&&<p role="status">{t("Site non raccordé ou non autorisé.","Site not linked or authorized.","Nokkuure jokkitaaka walla yamiraaka.")}</p>}
 {snapshot&&<><h3>{t("Équipements","Devices","Kaɓirɗe")} ({snapshot.devices.length})</h3><ul>{snapshot.devices.map(x=><li key={x.id}>{x.label} · {x.kind}</li>)}</ul><h3>{t("Incidents","Incidents","Caɗeele")} ({snapshot.incidents.length})</h3><ul>{snapshot.incidents.map(x=><li key={x.id}>{x.subject} · {x.priority} · {x.state}</li>)}</ul></>}<SecurityMediaBridge key={p.orgId+':'+p.siteId+':'+p.authEndpoint} {...p}/></section>;
}

function SecurityMediaBridge(p:Props){
 const {run,busy,failed}=useBridge(p),[grants,setGrants]=useState<ReturnType<typeof mediaGrants>|undefined>(),[play,setPlay]=useState<(ReturnType<typeof mediaPlayback>&{grantId:string;deviceId:string})|null>(null),[error,setError]=useState(false);
 const video=useRef<HTMLVideoElement|null>(null),check=useRef<AbortController|null>(null),token=useRef(p.getToken);token.current=p.getToken;
 const origin=(import.meta.env as Record<string,unknown>).VITE_NAXA_SERVICES_SECURITY_MEDIA_ORIGIN;
 const ready=typeof origin==="string"&&/^https:\/\/[A-Za-z0-9.-]+$/.test(origin);
 const t=(a:string,b:string,c:string)=>tr(p.locale,a,b,c);
 function stop(){check.current?.abort();check.current=null;const v=video.current;if(v){v.pause();v.removeAttribute("src");v.load();}setPlay(null);}
 useEffect(()=>{const hide=()=>{if(document.visibilityState==="hidden"){stop();setGrants(undefined);setError(false);}};document.addEventListener("visibilitychange",hide);return()=>{document.removeEventListener("visibilitychange",hide);const v=video.current;if(v){v.pause();v.removeAttribute("src");v.load();}};},[]);
 useEffect(()=>{if(!play)return;const timer=window.setTimeout(stop,Math.max(0,play.expires-Date.now()));return()=>clearTimeout(timer);},[play]);
 // Reuse the authenticated private request contract; never mint a fresh media URL.
 useEffect(()=>{
  if(!play)return;
  const controller=new AbortController();check.current=controller;
  let next=0,deadline=0;
  const current=()=>check.current===controller&&!controller.signal.aborted&&document.visibilityState!=="hidden";
  const deny=()=>{if(current()){stop();setError(true);}};
  const verify=async()=>{
   if(!current())return;
   deadline=window.setTimeout(deny,4000);
   try{
    const body={p_org:bridgeId(p.orgId),p_site:bridgeId(p.siteId)};
    const result=await privateRequest<unknown>(controller.signal,current,token.current,(t,s)=>fetch(rosterApiOrigin(p.authEndpoint)+"/rest/v1/rpc/ns_v1_security_media_list",{method:"POST",headers:{apikey:p.anonKey,Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",credentials:"omit",signal:s}));
    if(!current())return;
    if(!mediaGrantStillValid(result,play.grantId,play.deviceId,play.expires)){deny();return;}
    next=window.setTimeout(verify,5000);
   }catch{deny();}finally{window.clearTimeout(deadline);}
  };
  next=window.setTimeout(verify,5000);
  return()=>{controller.abort();if(check.current===controller)check.current=null;window.clearTimeout(next);window.clearTimeout(deadline);};
 },[play,p.orgId,p.siteId,p.authEndpoint,p.anonKey]);
 return <section aria-label={t("Lecture vidéo autorisée","Authorized video","Widewoo yamiraaɗo")}><h3>{t("Lecture vidéo autorisée","Authorized video","Widewoo yamiraaɗo")}</h3>
 <p>{t("Seules vos autorisations approuvées par SECURITY sont disponibles.","Only your approved SECURITY grants are available.","Ko yamirooje maa SECURITY tan keɓotoo.")}</p>
 {!ready&&<p role="status">{t("Origine média non configurée.","Media origin not configured.","Iwdi widewoo teeltaaka.")}</p>}
 <button className="btn secondary" disabled={busy||!ready} onClick={()=>{stop();setError(false);setGrants(undefined);void run("ns_v1_security_media_list",{},mediaGrants,setGrants);}}>{t("Charger mes autorisations","Load my grants","Heɓ yamirooje am")}</button>
 {grants?.map(g=><div key={g.id}><span>{g.label}</span><button className="btn secondary" disabled={busy||Date.parse(g.expires)<=Date.now()} onClick={()=>{stop();setError(false);void run("ns_v1_security_media_open",{p_grant:g.id},r=>({...mediaPlayback(r,g.id,g.device,String(origin)),grantId:g.id,deviceId:g.device}),setPlay);}}>{t("Ouvrir la lecture","Open playback","Uddit widewoo")}</button></div>)}
 {failed||error?<p role="alert">{t("Lecture ou autorisation indisponible.","Playback or grant unavailable.","Widewoo walla yamiroore heɓotaake.")}</p>:null}
 {play&&<><video ref={video} src={play.url} controls preload="none" playsInline onError={()=>{stop();setError(true);}} style={{width:"100%",maxHeight:360}}/><button className="btn secondary" onClick={stop}>{t("Arrêter","Stop","Dartin")}</button></>}</section>;
}

function LivecareThread(p:Props&{ticket:string}){
 const {run,busy,failed}=useBridge(p),[thread,setThread]=useState<ReturnType<typeof livecareThread>|undefined>(),[draft,setDraft]=useState("");
 const pending=useRef<{event:string;body:string}|null>(null);
 const t=(a:string,b:string,c:string)=>tr(p.locale,a,b,c);
 const submit=(action:"open"|"read"|"reply")=>{
  const body:Record<string,string>={p_request:p.ticket,p_action:action};
  if(action==="reply"){if(!draft.trim())return;pending.current??={event:crypto.randomUUID(),body:draft.trim()};body.p_event=pending.current.event;body.p_body=pending.current.body;}
  void run("ns_v1_livecare",body,r=>livecareThread(r,p.ticket,body.p_event),r=>{setThread(r);if(action==="reply"&&r.state==="linked"){pending.current=null;setDraft("");}});
 };
 const reload=useRef(()=>submit("read"));reload.current=()=>submit("read");
 useEffect(()=>{reload.current();const timer=window.setInterval(()=>{if(document.visibilityState==="visible"&&!pending.current)reload.current();},10000);return()=>clearInterval(timer);},[]);
 return <section aria-label={t("Conversation support","Support conversation","Jokkondiral ballal")}><h3>{t("Conversation support","Support conversation","Jokkondiral ballal")}</h3>
 {failed&&<p role="alert">{t("Opération non confirmée. Réessayez.","Operation not confirmed. Retry.","Golle tabbitinaaka.")}</p>}
 {!failed&&thread?.state==="unavailable"&&<p role="status">{t("Support conversationnel non raccordé.","Conversation support not connected.","Jokkondiral jokkitaaka.")}</p>}
 {(!thread||thread.state==="not_started")&&<button disabled={busy} className="btn secondary" onClick={()=>submit("open")}>{t("Ouvrir la conversation","Open conversation","Uddit jokkondiral")}</button>}
 <button disabled={busy} className="btn secondary" onClick={()=>submit("read")}>{t("Actualiser","Refresh","Hesɗitin")}</button>
 {!failed&&thread?.state==="linked"&&<><p>{thread.caseState}</p>{thread.messages.map(m=><p key={m.id}><strong>{m.mine?t("Vous","You","A an"):t("Support","Support","Ballal")}</strong> · {m.body}</p>)}</>}
 {thread?.state==="linked"&&["open","assigned","waiting_customer"].includes(thread.caseState)&&<><label>{t("Message","Message","Ɓatakuru")}<input maxLength={500} value={draft} disabled={busy||!!pending.current} onChange={e=>setDraft(e.target.value)}/></label><button disabled={busy||!draft.trim()} className="btn primary" onClick={()=>submit("reply")}>{t("Envoyer","Send","Neldu")}</button></>}</section>;
}
