import React,{useEffect,useRef,useState} from 'react';
type Props={queue:any;session:any;siteId:string;send:(command:any)=>Promise<any>;verifiedCommand?:any;lang?:'fr'|'en'};
// Requires a real session, a server-authorized command reference and authenticated transport.
// Not mounted to synthetic previews and not a replacement for domain-specific screens.
export function DuoCommandQueuePanel({queue,session,siteId,send,verifiedCommand,lang='fr'}:Props){
 const [rows,setRows]=useState<any[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const fr=lang==='fr',identity=JSON.stringify([session?.appId,session?.organizationId,session?.userId,session?.deviceId,siteId]);
 const [loadedIdentity,setLoadedIdentity]=useState('');
 const current=useRef({identity,session,queue});current.current={identity,session,queue};
 useEffect(()=>{let active=true;setRows([]);setLoadedIdentity('');setError(false);if(!queue||!session)return;queue.list(session,siteId).then((r:any[])=>{if(active){setRows(r);setLoadedIdentity(identity)}}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[queue,session,siteId,identity]);
 async function act(run:()=>Promise<any>){const stillCurrent=()=>current.current.identity===identity&&current.current.session===session&&current.current.queue===queue;setBusy(true);setError(false);try{await run();if(!stillCurrent())return;const list=await queue.list(session,siteId);if(stillCurrent()){setRows(list);setLoadedIdentity(identity)}}catch{if(stillCurrent())setError(true)}finally{setBusy(false)}}
 const visible=loadedIdentity===identity&&session?.status==='active'&&session?.deviceActive===true&&session?.expiresAt>Date.now()?rows.filter(row=>Array.isArray(session.permissions)&&session.permissions.includes(row.command.action)):[];
 return <section aria-label={fr?'Opérations hors connexion':'Offline operations'}><h2>{fr?'Opérations à synchroniser':'Operations to sync'}</h2>
 <p>{fr?'Une opération en attente n’est pas confirmée.':'A pending operation is not confirmed.'}</p>
 {session?.status==='active'&&session?.deviceActive===true&&session?.expiresAt>Date.now()&&verifiedCommand&&verifiedCommand.siteId===siteId&&verifiedCommand.appId===session.appId&&verifiedCommand.organizationId===session.organizationId&&Array.isArray(session.permissions)&&session.permissions.includes(verifiedCommand.action)&&<button disabled={busy} onClick={()=>act(()=>queue.enqueue(session,verifiedCommand))}>{fr?'Enregistrer en attente':'Save pending'}</button>}
 {error&&<p role="alert">{fr?'Opération indisponible. Vérifiez votre session.':'Operation unavailable. Check your session.'}</p>}
 {visible.map(row=><div key={row.key}><span>{row.command.action} — {row.status==='conflict'?(fr?'Conflit':'Conflict'):row.status==='review_required'?(fr?'À vérifier':'Review required'):(fr?'En attente':'Pending')}</span>{['pending','retry'].includes(row.status)&&<button disabled={busy} onClick={()=>act(()=>queue.sync(session,row.command,send))}>{fr?'Synchroniser':'Sync'}</button>}</div>)}</section>
}
