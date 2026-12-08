import React,{useEffect,useRef,useState} from "react";
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function countMilli(value:string):number|null{
 if(!/^\d{1,7}(?:[.,]\d{1,3})?$/.test(value.trim()))return null;
 const [whole,fraction=""]=value.trim().replace(",",".").split(".");
 const n=Number(whole)*1000+Number(fraction.padEnd(3,"0"));
 return Number.isSafeInteger(n)&&n<=1000000000?n:null;
}
export function SpecialistCounts({call,en,manage}:{call:Call;en:boolean;manage:boolean}){
 const t=(a:string,b:string)=>en?b:a;
 const [data,D]=useState<any>(null),[lot,L]=useState(""),[qty,Q]=useState(""),[reason,R]=useState(""),[selected,S]=useState(""),[proof,P]=useState(""),[busy,B]=useState(false),[notice,N]=useState("");
 const lock=useRef(false),alive=useRef(true),retry=useRef<{body:string,id:string}|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function load(){const v=await call("specialist_count_snapshot");if(!Array.isArray(v?.lots)||!Array.isArray(v?.observations)||v.can_decide!==manage)throw Error("UNCONFIRMED");if(alive.current)D(v)}
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;B(true);N("");try{await fn()}catch{if(alive.current)N("unknown")}finally{lock.current=false;if(alive.current)B(false)}}
 const chosen=data?.lots.find((x:any)=>x.id===lot),n=countMilli(qty);
 async function submit(){if(!chosen||n===null||reason.trim().length<5)return;await run(async()=>{
  const body={lot_id:chosen.id,expected_milli:chosen.remaining_milli,counted_milli:n,reason:reason.trim()};const key=JSON.stringify(body);
  if(retry.current?.body!==key)retry.current={body:key,id:crypto.randomUUID()};
  const r=await call("specialist_count_submit",{...body,request_id:retry.current.id});
  if(typeof r!=="string"||!uuid.test(r))throw Error("UNCONFIRMED");retry.current=null;Q("");R("");L("");N("submitted");try{await load()}catch{D(null)}
 })}
 async function decide(decision:string){if(!selected||proof.trim().length<5)return;await run(async()=>{
  const r=await call("specialist_count_decide",{count_id:selected,decision,evidence:proof.trim()});
  if(!["applied","gain_review","rejected"].includes(r))throw Error("UNCONFIRMED");S("");P("");N(r);try{await load()}catch{D(null)}
 })}
 const status=(s:string)=>({pending:t("En attente de validation","Awaiting review"),applied:t("Ajustement confirmé","Adjustment confirmed"),gain_review:t("Excédent transmis pour valorisation","Surplus forwarded for valuation"),rejected:t("Refusé","Rejected"),approved:t("Approuvé","Approved")} as Record<string,string>)[s]??s;
 return <section className="business-panel"><h3>{manage?t("Inventaires à contrôler","Inventory reviews"):t("Mes comptages physiques","My physical counts")}</h3>
 <button type="button" disabled={busy} onClick={()=>void run(load)}>{t("Consulter les inventaires","View inventory counts")}</button>
 {data&&!manage&&<><label>{t("Lot à compter","Lot to count")}<select disabled={busy} value={lot} onChange={e=>{L(e.target.value);Q("");R("")}}><option value="">—</option>{data.lots.map((x:any)=><option key={x.id} value={x.id}>{x.name} · {x.lot_label} · {Number(x.remaining_milli)/1000} {x.unit}</option>)}</select></label>
 {chosen&&<><p>{t("Quantité théorique","Expected quantity")} : {Number(chosen.remaining_milli)/1000} {chosen.unit} · {t("Péremption","Expiry")} : {chosen.expires_on??"—"}</p><label>{t("Quantité physique","Physical quantity")} ({chosen.unit})<input inputMode="decimal" value={qty} disabled={busy} onChange={e=>Q(e.target.value)}/></label><label>{t("Motif / observation","Reason / observation")}<textarea maxLength={500} value={reason} disabled={busy} onChange={e=>R(e.target.value)}/></label><button type="button" disabled={busy||n===null||reason.trim().length<5} onClick={()=>void submit()}>{t("Transmettre le comptage","Submit count")}</button></>}</>}
 {data?.observations.map((x:any)=><div key={x.id}><strong>{x.name} · {x.lot_label}</strong><p>{Number(x.expected_milli)/1000} → {Number(x.counted_milli)/1000} {x.unit} · {status(x.state)}{x.gain_state?" · "+status(x.gain_state):""}</p><p>{x.reason}</p>{manage&&x.state==="pending"&&<button type="button" disabled={busy} onClick={()=>{S(x.id);P("")}}>{t("Contrôler ce comptage","Review count")}</button>}</div>)}
 {selected&&data?.observations.some((x:any)=>x.id===selected&&x.state==="pending")&&<><label>{t("Justification de la décision","Decision evidence")}<textarea maxLength={500} disabled={busy} value={proof} onChange={e=>P(e.target.value)}/></label><button type="button" disabled={busy||proof.trim().length<5} onClick={()=>void decide("approved")}>{t("Valider le comptage","Approve count")}</button><button type="button" disabled={busy||proof.trim().length<5} onClick={()=>void decide("rejected")}>{t("Refuser","Reject")}</button></>}
 {notice&&<p role="status">{notice==="unknown"?t("Résultat non confirmé. Actualisez avant de réessayer.","Result unconfirmed. Refresh before retrying."):notice==="submitted"?t("Comptage transmis, stock inchangé avant validation.","Count submitted; stock unchanged until approval."):status(notice)}</p>}
 </section>
}
export function SpecialistTask({task,role,call,en,onChange}:{task:any;role:string;call:Call;en:boolean;onChange:()=>void}){
 const [note,N]=useState(""),[busy,B]=useState(false),[error,E]=useState(false);
 const lock=useRef(false),retry=useRef<{body:string,id:string}|null>(null);
 const t=(a:string,b:string)=>en?b:a;
 async function advance(){if(lock.current||note.trim().length<5||!["open","in_progress"].includes(task.state))return;
 lock.current=true;B(true);E(false);try{const body={role,work_id:task.id,expected_state:task.state,note:note.trim()};const key=JSON.stringify(body);if(retry.current?.body!==key)retry.current={body:key,id:crypto.randomUUID()};if(await call("specialist_task_advance",{...body,request_id:retry.current.id})!==true)throw Error("UNCONFIRMED");onChange()}catch{E(true)}finally{lock.current=false;B(false)}}
 return <div><strong>{task.title}</strong><p>{task.detail}</p><p>{task.state==="open"?t("À faire","To do"):t("En cours","In progress")}</p><label>{t("Compte rendu","Work note")}<textarea maxLength={1000} disabled={busy} value={note} onChange={e=>N(e.target.value)}/></label><button type="button" disabled={busy||note.trim().length<5} onClick={()=>void advance()}>{task.state==="open"?t("Commencer","Start"):t("Terminer","Complete")}</button>{error&&<p role="status">{t("Action non confirmée. Actualisez avant de réessayer.","Action unconfirmed. Refresh before retrying.")}</p>}</div>
}
