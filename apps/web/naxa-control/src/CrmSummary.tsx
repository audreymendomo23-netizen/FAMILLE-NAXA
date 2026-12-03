import React,{useState,useEffect,useRef} from 'react';
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const kinds=[['prospection','Prospections'],['recrutement','Recrutements déclarés'],['activation','Demandes d’activation'],['visite','Visites'],['vente','Ventes déclarées']];
export default function CrmSummary({api,token}:any){
 const [from,F]=useState(day),[to,T]=useState(day),[rows,R]=useState<any[]|null>(null),[msg,M]=useState('');
 const generation=useRef(0);async function load(){const g=++generation.current;R(null);M('');try{const d=await api.crmSummary(token,from,to);if(!Array.isArray(d))throw Error('INVALID_SUMMARY');if(g===generation.current)R(d)}catch{if(g===generation.current)M('Période invalide ou données indisponibles.')}}
 useEffect(()=>{void load();return()=>{generation.current++}},[token]);
 return <div><h3>Supervision des activités transmises</h3><p>Comptages exacts des actions déclarées et transmises sur le périmètre autorisé, sans déduire de chiffre d’affaires, de clients uniques ou d’activations payantes. Période maximale 93 jours.</p><form onSubmit={e=>{e.preventDefault();void load()}}><label>Du<input type="date" required value={from} onChange={e=>{generation.current++;F(e.target.value);R(null)}}/></label><label>Au<input type="date" required value={to} max={day()} onChange={e=>{generation.current++;T(e.target.value);R(null)}}/></label><button>Calculer</button></form>{rows&&<div className="table"><table><thead><tr><th>Activité</th><th>Nombre d’actions</th></tr></thead><tbody>{kinds.map(([k,v])=><tr key={k}><td>{v}</td><td>{rows.find(x=>x.kind===k)?.activity_count??0}</td></tr>)}</tbody></table></div>}{msg&&<p role="status">{msg}</p>}</div>
}
