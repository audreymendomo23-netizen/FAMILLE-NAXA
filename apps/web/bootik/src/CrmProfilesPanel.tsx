import React,{useState,useRef} from 'react';import{operation}from './operations.mjs';
const segments=[['new','Nouveau'],['active','Actif'],['loyal','Fidèle'],['inactive','Inactif'],['at_risk','À risque'],['professional','Professionnel']];
export function CrmProfilesPanel({base,session,site,activity}:{base:string,session:any,site:string,activity:string}){
 const [items,I]=useState<any[]>([]),[customer,C]=useState(''),[segment,S]=useState('new'),[consent,N]=useState('unknown'),[channel,H]=useState('none'),[note,O]=useState(''),[reason,R]=useState(''),[filter,F]=useState(''),[busy,B]=useState(false),[message,M]=useState('');
 const pending=useRef<{fp:string,id:string}|null>(null),running=useRef(false);
 const call=(a:string,p:object={})=>operation(base,session,site,a,{...p,activity_id:activity});
 async function run(fn:()=>Promise<void>){if(running.current)return;running.current=true;B(true);M('');try{await fn()}catch{M('Opération non confirmée. Vérifiez les droits et les données.')}finally{B(false);running.current=false}}
 async function load(){I((await call('crm-profiles')).items)}
 function select(id:string){const x=items.find(x=>x.id===id);C(id);S(x?.segment||'new');N(x?.consent||'unknown');H(x?.channel||'none');O(x?.note||'');R('')}
 async function save(){const p={customer_id:customer,segment,consent,channel:consent==='granted'?channel:'none',note,reason:reason.trim()};const fp=JSON.stringify(p);if(pending.current?.fp!==fp)pending.current={fp,id:crypto.randomUUID()};const id=pending.current.id;const v=await call('crm-profile-save',{...p,request_id:id});if(v.event_id!==id)throw Error('INVALID_RECEIPT');pending.current=null;M('Dossier CRM confirmé.');R('');try{await load()}catch{I([]);M('Dossier confirmé. Rechargez les clients.')}}
 return <section><h3>Segmentation et consentements clients</h3><button disabled={busy} onClick={()=>run(load)}>Charger les dossiers CRM</button>
 <label>Filtre segment<select aria-label="Filtre segment" value={filter} onChange={e=>F(e.target.value)}><option value="">Tous</option>{segments.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
 {items.filter(x=>!filter||x.segment===filter).map(x=><p key={x.id}>{x.display_name} · {segments.find(y=>y[0]===x.segment)?.[1]} · {x.consent==='granted'?'Consentement déclaré':x.consent==='withdrawn'?'Retiré':'Non renseigné'}</p>)}
 <label>Dossier client<select aria-label="Dossier client" value={customer} disabled={busy} onChange={e=>select(e.target.value)}><option value="">Choisir</option>{items.map(x=><option key={x.id} value={x.id}>{x.display_name}</option>)}</select></label>
 <label>Segment client<select aria-label="Segment client" value={segment} onChange={e=>S(e.target.value)}>{segments.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
 <label>Consentement<select aria-label="Consentement" value={consent} onChange={e=>{N(e.target.value);if(e.target.value!=='granted')H('none')}}><option value="unknown">Non renseigné</option><option value="granted">Accord déclaré</option><option value="withdrawn">Retiré</option></select></label>
 <label>Canal autorisé<select aria-label="Canal autorisé" value={channel} disabled={consent!=='granted'} onChange={e=>H(e.target.value)}><option value="none">Aucun</option><option value="whatsapp">WhatsApp</option><option value="phone">Téléphone</option><option value="email">Email</option></select></label>
 <label>Note interne CRM<input value={note} maxLength={500} onChange={e=>O(e.target.value)}/></label><label>Motif et référence du consentement<input value={reason} maxLength={500} onChange={e=>R(e.target.value)}/></label>
 <button disabled={busy||!customer||reason.trim().length<3} onClick={()=>run(save)}>Enregistrer le dossier CRM</button><small>500 clients maximum. Aucun message envoyé. Les modifications de consentement restent historisées.</small><p role="status">{message}</p></section>
}
