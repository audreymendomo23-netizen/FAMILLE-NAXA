import React,{useEffect,useRef,useState} from "react";
type Call=(a:string,b?:Record<string,unknown>)=>Promise<any>;
const money=(v:any)=>String(v??"—")+" FCFA";
const dateToday=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Douala",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).filter(p=>p.type!=="literal").reduce((o,p)=>({...o,[p.type]:p.value}),{} as Record<string,string>);
function today(){const d=dateToday();return d.year+"-"+d.month+"-"+d.day}
export function FinanceRead({call,en,multisite=false}:{call:Call;en:boolean;multisite?:boolean}){
 const t=(a:string,b:string)=>en?b:a;
 const [from,F]=useState(()=>today().slice(0,8)+"01"),[to,T]=useState(today),[data,D]=useState<any>(null),[busy,B]=useState(false),[error,E]=useState(false);
 const lock=useRef(false);
 async function load(){if(lock.current||!from||!to||from>to||to>today())return;lock.current=true;B(true);D(null);E(false);try{const v=await call(multisite?"experience_multisite":"accountant_workspace",{from,to});if(multisite?!Array.isArray(v?.sites):!Array.isArray(v?.accounts)||!Array.isArray(v?.entries)||!Array.isArray(v?.pending))throw Error("UNCONFIRMED");D(v)}catch{E(true)}finally{lock.current=false;B(false)}}
 return <section className="business-panel"><h3>{multisite?t("Comparaison des établissements","Site comparison"):t("Journaux et balance","Journals and balances")}</h3>
 <label>{t("Du","From")}<input type="date" value={from} disabled={busy} onChange={e=>{F(e.target.value);D(null)}}/></label><label>{t("Au","To")}<input type="date" max={today()} value={to} disabled={busy} onChange={e=>{T(e.target.value);D(null)}}/></label>
 <button type="button" disabled={busy||!from||!to||from>to||to>today()} onClick={()=>void load()}>{t("Consulter","View")}</button>
 {error&&<p role="status">{t("Données non confirmées. Vérifiez votre connexion et vos droits.","Unconfirmed data. Check connection and permissions.")}</p>}
 {data&&(multisite?<>{data.sites.map((s:any)=><article key={s.id}><h4>{s.name} · {s.space==="snack_bar"?"Snack-Bar":"Restaurant-Bar"}</h4><p>{t("Ventes enregistrées","Recorded sales")}: {money(s.metrics.recorded_xaf)}</p><p>{t("Coûts connus","Known costs")}: {money(s.metrics.known_cost_xaf)}</p><p>{t("Stocks au seuil","Low stock")}: {s.metrics.current_low_stock}</p></article>)}</>:<>
 <p>{t("Clôturé jusqu’au","Closed through")}: {data.closed_through??"—"} · {t("Écritures","Entries")}: {data.entry_count}</p>
 <h4>{t("Balance des comptes","Account balances")}</h4>{data.accounts.map((a:any)=><p key={a.id}>{a.code} · {a.label} : {money(a.balance_xaf)}</p>)}
 <h4>{t("Journal — 200 dernières écritures de la période","Journal — latest 200 entries in period")}</h4>{data.entries.map((e:any)=><article key={e.id}><strong>{e.entry_date} · {e.journal_code} · {e.label}</strong><p>{money(e.amount_xaf)}</p>{e.lines?.map((l:any,i:number)=><p key={i}>{l.side==="debit"?t("Débit","Debit"):t("Crédit","Credit")} · {data.accounts.find((a:any)=>a.id===l.account_id)?.code??"—"} · {money(l.amount_xaf)}</p>)}</article>)}
 <h4>{t("Pièces à comptabiliser (200 max.)","Unposted sources (max. 200)")}</h4>{data.pending.map((p:any)=><p key={p.kind+":"+p.source_id}>{p.entry_date} · {p.label} · {money(p.amount_xaf)}</p>)}
 <p>{t("Consultation uniquement. Écritures et clôture restent soumises aux habilitations existantes.","Read only. Posting and closure retain existing permissions.")}</p></>)}
 </section>
}
export function SalesRead({call,en,manage}:{call:Call;en:boolean;manage:boolean}){
 const t=(a:string,b:string)=>en?b:a;
 const [data,D]=useState<any>(null),[busy,B]=useState(false),[notice,N]=useState(""),[customer,C]=useState(""),[member,M]=useState(""),[title,T]=useState(""),[due,U]=useState(today),[channel,H]=useState("telephone");
 const lock=useRef(false),retry=useRef<{key:string,id:string}|null>(null),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function load(){const v=await call("sales_workspace");if(v?.manage!==manage||!Array.isArray(v.customers)||!Array.isArray(v.followups)||!Array.isArray(v.employees)||!Array.isArray(v.assignments)||!Array.isArray(v.objectives))throw Error("UNCONFIRMED");if(alive.current){D(v);C(old=>v.customers.some((c:any)=>c.id===old)?old:"");M(old=>v.employees.some((m:any)=>m.id===old)?old:"")}}
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;B(true);N("");try{await fn()}catch{if(alive.current){D(null);C("");M("");T("");retry.current=null;N("unknown")}}finally{lock.current=false;if(alive.current)B(false)}}
 const refresh=useRef(()=>void run(load));refresh.current=()=>void run(load);
 const loaded=data!==null;
 useEffect(()=>{if(!loaded)return;const timer=setInterval(()=>refresh.current(),15000);return()=>clearInterval(timer)},[loaded]);
 async function assign(c:string,m:string,enabled:boolean){await run(async()=>{if(await call("sales_assign",{customer_id:c,member_id:m,enabled})!==true)throw Error("UNCONFIRMED");await load();N("confirmed")})}
 async function create(){await run(async()=>{const body={customer_id:customer,title:title.trim(),due_on:due,channel};const key=JSON.stringify(body);if(retry.current?.key!==key)retry.current={key,id:crypto.randomUUID()};const r=await call("sales_followup",{...body,request_id:retry.current.id});if(typeof r!=="string"||!r)throw Error("UNCONFIRMED");retry.current=null;T("");await load();N("confirmed")})}
 const label=(id:string)=>data?.customers.find((x:any)=>x.id===id)?.display_name??"—";
 return <section className="business-panel"><h3>{manage?t("Affectation commerciale","Sales assignments"):t("Mon portefeuille commercial","My sales portfolio")}</h3>
 <button type="button" disabled={busy} onClick={()=>void run(load)}>{t("Actualiser le portefeuille","Refresh portfolio")}</button>
 {data&&<><p>{data.customers.length} {t("clients affichés","customers displayed")}</p>
 <label>{t("Client","Customer")}<select value={customer} disabled={busy} onChange={e=>C(e.target.value)}><option value="">—</option>{data.customers.map((c:any)=><option key={c.id} value={c.id}>{c.display_name}</option>)}</select></label>
 {manage?<><label>{t("Commercial","Salesperson")}<select value={member} disabled={busy} onChange={e=>M(e.target.value)}><option value="">—</option>{data.employees.map((m:any)=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
 <button type="button" disabled={busy||!data.customers.some((c:any)=>c.id===customer)||!data.employees.some((m:any)=>m.id===member)} onClick={()=>void assign(customer,member,true)}>{t("Attribuer","Assign")}</button>
 {data.assignments.map((x:any)=><p key={x.customer_id+x.member_id}>{label(x.customer_id)} · {data.employees.find((m:any)=>m.id===x.member_id)?.label??"—"} <button type="button" disabled={busy} onClick={()=>void assign(x.customer_id,x.member_id,false)}>{t("Retirer","Revoke")}</button></p>)}</>:<>
 {data.customers.map((c:any)=><p key={c.id}>{c.display_name}{c.phone?" · "+c.phone:""}</p>)}
 <h4>{t("Planifier une relance","Plan a follow-up")}</h4><label>{t("Objet","Subject")}<input value={title} maxLength={160} disabled={busy} onChange={e=>T(e.target.value)}/></label><label>{t("Canal","Channel")}<select value={channel} disabled={busy} onChange={e=>H(e.target.value)}><option value="telephone">{t("Téléphone","Phone")}</option><option value="whatsapp">WhatsApp</option><option value="in_person">{t("En personne","In person")}</option></select></label><label>{t("Échéance","Due date")}<input type="date" value={due} disabled={busy} onChange={e=>U(e.target.value)}/></label>
 <button type="button" disabled={busy||!data.customers.some((c:any)=>c.id===customer)||!title.trim()||!due} onClick={()=>void create()}>{t("Planifier","Plan")}</button>
 <h4>{t("Mes relances","My follow-ups")}</h4>{data.followups.map((f:any)=><p key={f.id}>{label(f.customer_id)} · {f.title} · {f.due_on} {f.completed_at?t("Terminée","Completed"):<button type="button" disabled={busy} onClick={()=>void run(async()=>{if(await call("sales_followup_complete",{followup_id:f.id})!==true)throw Error("UNCONFIRMED");await load();N("confirmed")})}>{t("Marquer effectuée","Mark done")}</button>}</p>)}
 <h4>{t("Mes objectifs","My objectives")}</h4>{data.objectives.map((o:any)=><p key={o.id}>{o.title} · {o.detail} · {o.due_at??"—"}</p>)}
 <p>{t("Aucun message ni appel n’est envoyé automatiquement.","No automatic message or call is sent.")}</p></>}</>}
 {notice&&<p role="status">{notice==="confirmed"?t("Action confirmée.","Action confirmed."):t("Résultat non confirmé. Actualisez avant de réessayer.","Result unconfirmed. Refresh before retrying.")}</p>}
 </section>
}
