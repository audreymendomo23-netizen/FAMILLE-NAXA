import React,{useEffect,useRef,useState} from "react";
import {createSupportWorkflow,supportAgentContext,transitions,supportFaq} from "./support-workflow.mjs";
const labels:Record<string,string>={open:"Ouvert",in_progress:"En cours",waiting_user:"Précisions attendues",resolved:"Résolu",closed:"Fermé"};
const label=(v:string)=>labels[v]??"État indisponible";
export function SupportAgentPanel({context,invoke}:any){
 const [sites,S]=useState<any[]>([]),[selected,Q]=useState(""),[error,E]=useState("");
 useEffect(()=>{let live=true;supportAgentContext(context,invoke).then(rows=>{if(live){S(rows);Q(rows[0]?.site_id??"")}}).catch(()=>{if(live)E("Vérification de l’habilitation support indisponible.")});return()=>{live=false}},[context.actor,context.app_id,invoke]);
 const site=sites.find(x=>x.site_id===selected);
 if(!site)return error?<p role="status">{error}</p>:null;
 return <section className="k-panel"><h2>Console d’assistance</h2><p>Accès limité aux tickets autorisés. Aucun accès aux opérations de caisse, aux écrans ou aux microphones.</p><label>Établissement<select value={selected} onChange={e=>Q(e.target.value)}>{sites.map(x=><option key={x.site_id} value={x.site_id}>{x.name}</option>)}</select></label><AgentQueue key={site.org_id+":"+site.site_id} scope={{appCode:"kiosko",orgId:site.org_id,appId:context.app_id,siteId:site.site_id,userId:context.actor}} invoke={invoke}/></section>
}
function AgentQueue({scope,invoke}:any){
 const [bridge]=useState(()=>createSupportWorkflow(scope,invoke));const [rows,R]=useState<any[]>([]),[ticket,T]=useState(""),[to,D]=useState(""),[reason,F]=useState(""),[busy,B]=useState(false),[message,M]=useState("");
 const pending=useRef<{event:string;ticket:string;from:string;to:string;reason:string}|null>(null),guard=useRef(false);
 const current=rows.find(x=>x.id===ticket);
 async function run(fn:()=>Promise<void>){if(guard.current)return;guard.current=true;B(true);M("");try{await fn()}catch{M(pending.current?"Réponse non confirmée. Reprendre la même décision ou actualiser.":"Accès refusé ou données indisponibles.");R([])}finally{guard.current=false;B(false)}}
 async function refresh(){const r=await bridge.queue();R(r);if(!pending.current&&!r.some(x=>x.id===ticket)){T("");D("");F("")}}
 useEffect(()=>{void run(refresh)},[]);
 async function send(){await run(async()=>{if(!pending.current){if(!current||!transitions[current.status]?.includes(to))throw Error("INVALID");pending.current={event:crypto.randomUUID(),ticket:current.id,from:current.status,to,reason:reason.trim()}}await bridge.transition(pending.current);pending.current=null;D("");F("");M("Décision enregistrée.");await refresh()})}
 return <><button disabled={busy} onClick={()=>run(refresh)}>Actualiser les tickets</button><label>Ticket<select disabled={busy||!!pending.current} value={ticket} onChange={e=>{T(e.target.value);D("");F("")}}><option value="">Choisir</option>{rows.map(x=><option key={x.id} value={x.id}>{x.subject} · {label(x.status)}</option>)}</select></label>{current&&<><p>{current.description}</p><label>Nouvel état<select disabled={busy||!!pending.current} value={to} onChange={e=>D(e.target.value)}><option value="">Choisir</option>{(transitions[current.status]??[]).map(x=><option key={x} value={x}>{label(x)}</option>)}</select></label><label>Motif visible par le demandeur<textarea maxLength={500} disabled={busy||!!pending.current} value={reason} onChange={e=>F(e.target.value)}/></label></>}<p>Ne saisissez pas de PIN, OTP, mots de passe ni de données financières dans les motifs.</p><button disabled={busy||(!pending.current&&(!current||!to||reason.trim().length<3))} onClick={send}>{pending.current?"Reprendre la même décision":"Enregistrer la décision"}</button><p role="status">{message}</p></>
}
export function CustomerSupportPanel({scope,invoke,tickets,onRefresh,disabled}:any){
 const [bridge]=useState(()=>createSupportWorkflow(scope,invoke));const [selected,S]=useState(""),[rows,R]=useState<any[]>([]),[busy,B]=useState(false),[message,M]=useState("");const guard=useRef(false);
 async function run(fn:()=>Promise<void>){if(guard.current||disabled)return;guard.current=true;B(true);M("");try{await fn()}catch{R([]);M("Action non confirmée. Actualisez puis réessayez.")}finally{guard.current=false;B(false)}}
 return <section aria-label="Suivi de l’assistance"><h3>Suivre mes tickets</h3>{tickets.map((t:any)=><article key={t.id}><p>{t.subject} · {label(t.status)}</p><button disabled={busy||disabled} onClick={()=>run(async()=>{S(t.id);R(await bridge.timeline(t.id))})}>Historique du ticket</button>{t.status==="resolved"&&<button disabled={busy||disabled} onClick={()=>run(async()=>{await bridge.close(t.id);await onRefresh();M("Ticket fermé.")})}>Fermer ce ticket résolu</button>}</article>)}{selected&&<div><h4>Historique</h4>{rows.length===0&&<p>Aucune décision enregistrée.</p>}{rows.map(x=><p key={x.event_id}>{label(x.previous_status)} → {label(x.status)} · {x.reason}</p>)}</div>}<p role="status">{message}</p><h3>Questions fréquentes</h3>{supportFaq.map(f=><details key={f.question}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</section>
}
