import React,{useEffect,useRef,useState} from 'react';
import type {ConnectedWorkspace,WorkspaceSnapshot} from './duo-connected-workspace.mjs';
// Explicit host mount only, tied to one authenticated session lifecycle.
export function DuoConnectedWorkspace({workspace,lang='fr'}:{workspace:ConnectedWorkspace;lang?:'fr'|'en'}){
 const [state,setState]=useState<WorkspaceSnapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const generation=useRef(0),fr=lang==='fr';const label:Record<string,string>=fr?{room:'Chambre',linen:'Linge',lesson:'Séance pédagogique',library:'Retour bibliothèque'}:{room:'Room',linen:'Linen',lesson:'Teaching session',library:'Library return'};
 const actionLabel:Record<string,string>={'room.transition':label.room,'linen.transfer':label.linen,'teacher.transition':label.lesson,'library.return':label.library};
 useEffect(()=>{const g=++generation.current;setState(null);setBusy(false);setError(false);workspace.list().then(x=>{if(g===generation.current)setState(x)}).catch(()=>{if(g===generation.current)setError(true)});return()=>{generation.current++}},[workspace]);
 async function run(action:()=>Promise<unknown>){const g=generation.current;setBusy(true);setError(false);try{await action();const x=await workspace.list();if(g===generation.current)setState(x)}catch{if(g===generation.current){setState(null);setError(true)}}finally{if(g===generation.current)setBusy(false)}}
 return <section aria-label={fr?'Opérations métier':'Business operations'}><h2>{fr?'Opérations métier':'Business operations'}</h2><p>{fr?'Seules les opérations autorisées sont disponibles. Une opération en attente n’est pas confirmée.':'Only authorized operations are available. Pending operations are not confirmed.'}</p>
 <button disabled={busy} onClick={()=>run(async()=>{})}>{fr?'Actualiser':'Refresh'}</button>{error&&<p role="alert">{fr?'Session ou opération indisponible.':'Session or operation unavailable.'}</p>}
 {state?.available.map(x=><div data-testid="workspace-available" key={x.command.commandId}><strong>{label[x.kind]}</strong><button data-testid="workspace-enqueue" disabled={busy} onClick={()=>run(()=>workspace.enqueue(x.command.commandId))}>{fr?'Enregistrer en attente':'Save pending'}</button></div>)}
 {state?.pending.map(x=><div data-testid="workspace-pending" data-state={x.status} key={x.command.commandId}><span>{actionLabel[x.command.action]} — {x.status==='conflict'?(fr?'Conflit':'Conflict'):x.status==='review_required'?(fr?'À vérifier':'Review required'):(fr?'En attente':'Pending')}</span>{['pending','retry'].includes(x.status)&&<button data-testid="workspace-sync" disabled={busy} onClick={()=>run(()=>workspace.sync(x.command.commandId))}>{fr?'Synchroniser':'Sync'}</button>}</div>)}</section>;
}
