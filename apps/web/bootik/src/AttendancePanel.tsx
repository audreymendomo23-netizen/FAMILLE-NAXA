import React,{useState,useRef,useEffect} from 'react';
import{operation}from './operations.mjs';
const labels:Record<string,string>={clock_in:'Prise de service',break_start:'Début de pause',break_end:'Fin de pause',clock_out:'Fin de service'};
const capture=()=>new Promise<any>((resolve,reject)=>{if(!navigator.geolocation)return reject(Error('GPS'));navigator.geolocation.getCurrentPosition(p=>resolve({latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy_m:p.coords.accuracy,gps_at:new Date(p.timestamp).toISOString()}),reject,{enableHighAccuracy:true,maximumAge:0,timeout:25000})});
export function AttendancePanel({base,session,site}:{base:string,session:any,site:string}){
 const [activities,A]=useState<any[]>([]),[activity,V]=useState(''),[data,D]=useState<any>(null),[team,T]=useState(false),[busy,B]=useState(false),[message,M]=useState('');
 const pending=useRef<any>(null),running=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;pending.current=null}},[]);
 const call=(action:string,p:object)=>operation(base,session,site,action,p);
 async function run(fn:()=>Promise<void>){if(running.current)return;running.current=true;B(true);M('');try{await fn()}catch{if(alive.current)M('Pointage non confirmé. Vérifiez le réseau, la position et vos droits.')}finally{running.current=false;if(alive.current)B(false)}}
 async function refresh(){D(await call('attendance-state',{activity_id:activity,team}))}
 async function record(kind:string){if(pending.current&&pending.current.kind!==kind)throw Error('PENDING');if(!pending.current){const gps=['clock_in','clock_out'].includes(kind)?await capture():{};if(!alive.current)return;pending.current={activity_id:activity,request_id:crypto.randomUUID(),kind,...gps}}
 const p=pending.current;const v=await call('attendance-record',p);if(v.event_id!==p.request_id)throw Error('INVALID_RECEIPT');pending.current=null;M('Pointage confirmé.');try{await refresh()}catch{D(null);M('Pointage confirmé. Rechargez votre présence.')}}
 const available=data?.current_state==='off'?['clock_in']:data?.current_state==='working'?['break_start','clock_out']:data?.current_state==='paused'?['break_end']:[];
 return <article><h2>Présences et pointage</h2><p>Position ponctuelle demandée uniquement à la prise et à la fin de service. Aucun suivi continu.</p><button disabled={busy||!!pending.current} onClick={()=>run(async()=>{const v=await call('activities',{});A(v.activities)})}>Charger les activités de pointage</button>
 <label>Activité de pointage<select aria-label="Activité de pointage" disabled={busy||!!pending.current} value={activity} onChange={e=>{V(e.target.value);D(null)}}><option value="">Choisir</option>{activities.map(x=><option key={x.id} value={x.id}>{x.display_name}</option>)}</select></label>
 {session.role!=='staff'&&<label><input type="checkbox" checked={team} disabled={busy||!!pending.current} onChange={e=>{T(e.target.checked);D(null)}}/>Journal de l’équipe</label>}
 <button disabled={busy||!activity||!!pending.current} onClick={()=>run(refresh)}>Charger les présences</button>
 {data&&<p>État personnel : {({off:'Hors service',working:'En service',paused:'En pause',other_scope:'Service ouvert dans une autre activité ou un autre site'} as Record<string,string>)[data.current_state]}</p>}
 {available.map(k=><button key={k} disabled={busy||!!pending.current} onClick={()=>run(()=>record(k))}>{labels[k]}</button>)}
 {!!pending.current&&<><button disabled={busy} onClick={()=>run(()=>record(pending.current.kind))}>Réessayer le même pointage</button><button disabled={busy} onClick={()=>{pending.current=null;D(null);M('Rechargez les présences avant une nouvelle tentative.')}}>Abandonner la tentative locale</button></>}
 {data?.items?.map((x:any)=><p key={x.id}>{new Date(x.occurred_at).toLocaleString('fr-CM')} · {labels[x.kind]} · {x.actor===session.member_id?'Moi':x.actor.slice(0,8)} · {x.gps_provided?'Position déclarée':'Sans GPS'}</p>)}
 <small>Journal : 30 jours, 200 événements maximum. Position déclarée, non attestation matérielle.</small><p role="status">{message}</p></article>
}
