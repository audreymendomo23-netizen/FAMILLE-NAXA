import React,{useState,useRef}from'react';
import{operation}from './operations.mjs';
import{prepareStockSegments,previewStockSegments,readStockImportJournal,commitStockImport}from './stock-import-flow.mjs';
export function StockImportPanel({base,session,site,activity}:{base:string,session:any,site:string,activity:string}){
 const [csv,C]=useState(''),[preview,P]=useState<any[]>([]),[plan,S]=useState<any>(null),[message,M]=useState(''),[busy,B]=useState(false),[confirmed,Q]=useState(0);
 const lock=useRef(false),active=useRef('');
 const scope={organization_id:session.organization_id,member_id:session.member_id,site_id:site,activity_id:activity,scope_stamp:session.scope_stamp};
 const context=JSON.stringify(scope);active.current=context;
 const call=(action:string,p:object)=>{if(active.current!==context)throw Error('SCOPE_CHANGED');return operation(base,session,site,action,{activity_id:activity,...p})};
 async function task(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;B(true);M('');try{await fn()}catch(e){if(e instanceof Error&&['IMPORT_IN_PROGRESS','IMPORT_LOCK_UNAVAILABLE','IMPORT_JOURNAL_UNAVAILABLE','INVALID_IMPORT_JOURNAL'].includes(e.message)){M('Import bloqué : vérifiez le stockage local ou fermez l’autre onglet. Aucun nouveau lot n’a été lancé.');return}M('Import non confirmé intégralement. Les lots déjà confirmés restent enregistrés. Vérifiez le fichier, la connexion et les droits ; réessayez avec le même fichier.')}finally{lock.current=false;B(false)}}
 function edit(v:string){C(v);P([]);S(null);Q(0)}
 const current=plan?.context===context?plan:null;
 return <section><h3>Import CSV par activité</h3><p>Fichier UTF-8 séparé par point-virgule, jusqu’à 1 000 enregistrements et 250 000 caractères, traités en lots de 30 maximum. Modèle ouvrable dans Excel. Création uniquement ; aucun écrasement. Chaque lot est confirmé séparément ; un échec ne supprime pas les lots déjà enregistrés.</p>
 <button disabled={busy} onClick={()=>task(async()=>{const r=await call('stock-template',{});const url=URL.createObjectURL(new Blob([r.csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='bootik-'+r.profile+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)})}>Télécharger le modèle CSV</button>
 <label>Fichier CSV<input type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void task(async()=>{if(f.size>1000000)throw Error('TOO_LARGE');const value=await f.text();if(value.length>250000)throw Error('TOO_LARGE');edit(value)})}}/></label>
 <label>Contenu CSV<textarea value={csv} maxLength={250000} onChange={e=>edit(e.target.value)} disabled={busy}/></label>
 <button disabled={busy||!csv.trim()} onClick={()=>task(async()=>{P([]);S(null);Q(0);const p=await prepareStockSegments(csv,scope);if(active.current!==context)throw Error('SCOPE_CHANGED');const resumed=readStockImportJournal(p);if(resumed){S({...p,context});M('Import déjà engagé pour ce fichier. Confirmez pour vérifier les reçus et reprendre les lots restants.');return}const rows=await previewStockSegments(p,call);P(rows);if(rows.every(x=>x.status==='create'))S({...p,context})})}>Analyser le fichier</button>
 {current&&<p>{current.record_count} enregistrement(s), {current.segments.length} lot(s).{confirmed>0?' '+confirmed+' article(s) confirmé(s) par le serveur.':''}</p>}
 {preview.map(x=><p key={x.row}>Ligne {x.row} — {x.status==='create'?x.data.sku+' : création, stock '+x.quantity:'Rejet : '+x.reason}</p>)}
 <button disabled={busy||!current} onClick={()=>task(async()=>{if(!current)throw Error('INVALID_PLAN');const check=await prepareStockSegments(csv,scope);if(check.fingerprint!==current.fingerprint||check.journal_key!==current.journal_key||active.current!==context)throw Error('SCOPE_CHANGED');Q(0);const count=await commitStockImport(current,call,Q);M(count+' article(s) créé(s) avec reçu serveur. Actualisez le catalogue.');P([]);C('');S(null);Q(0)})}>Confirmer l’import</button><p role="status">{message}</p></section>
}
