import React,{useRef,useState} from 'react';
import {operation} from './operations.mjs';
import {consignmentJournal,validConsignmentReceipt,recoveredConsignmentReceipt,withConsignmentLock} from './consignment-recovery.mjs';
const states:Record<string,string>={requested:'Demandé',accepted:'Accepté',in_transit:'En transit',received:'Réceptionné',cancelled:'Annulé'};
const identityKeys=['family','brand','capacity','owner','packaging','unit','state'];
const same=(a:any,b:any)=>identityKeys.every(k=>typeof a?.[k]==='string'&&a[k]===b?.[k]);
const integer=(v:string,max:number)=>/^\d{1,10}$/.test(v)&&Number(v)>0&&Number(v)<=max;
export function ConsignmentPanel(props:{base:string,session:any,site:string,activity:string}){
 return <ConsignmentScope key={JSON.stringify([props.session.organization_id,props.session.member_id,props.session.scope_stamp,props.site,props.activity])} {...props}/>;
}
function ConsignmentScope({base,session,site,activity}:{base:string,session:any,site:string,activity:string}){
 const [data,D]=useState<any>(null),[link,L]=useState(''),[balance,Ba]=useState(''),[quantity,Q]=useState(''),[amounts,A]=useState<Record<string,string>>({}),[damaged,G]=useState<Record<string,string>>({}),[dest,T]=useState<Record<string,string>>({}),[busy,B]=useState(false),[msg,M]=useState('');
 const running=useRef(false);
 const call=(p:object)=>operation(base,session,site,'network-trade',{...p,activity_id:activity});
 async function refresh(){const r=await call({kind:'consign-list'});if(!['retailer','distributor'].includes(r.universe)||!['links','balances','returns'].every(k=>Array.isArray(r[k])))throw Error('INVALID_RECEIPT');D(r)}
 async function run(p:Record<string,any>){if(running.current)return;running.current=true;B(true);M('');try{
 if(p.kind==='consign-list'){await refresh();return}
 const journal=await consignmentJournal(session,site,activity);
 await withConsignmentLock(journal,async()=>{
 if(p.kind==='consign-recover'){
  const pending=journal.read();if(!pending){M('Aucune opération en attente sur ce périmètre.');return}
  const recovered=recoveredConsignmentReceipt(await call({kind:'consign-receipt',request_id:pending.id}),pending.id);
  if(!recovered){M('Confirmation non retrouvée. Ne créez pas une nouvelle opération ; ressaisissez exactement la même action ou contactez le support.');return}
  journal.clear(pending.id);M(states[recovered.state]);try{await refresh()}catch{D(null);M(states[recovered.state]+' · actualisez les consignes')}return
 }
 const id=await journal.reserve(p);
 const r=await call({...p,request_id:id});if(!validConsignmentReceipt(r)||(p.kind==='consign-request'?r.id!==id:r.id!==p.return_id))throw Error('INVALID_RECEIPT');
 journal.clear(id);M(states[r.state]);try{await refresh()}catch{D(null);M(states[r.state]+' · actualisez les consignes')}
 });
 }catch(e){const reason=e instanceof Error?e.message:'';M(reason==='CONSIGNMENT_OPERATION_IN_PROGRESS'?'Une opération est déjà en cours dans un autre onglet. Actualisez les consignes.':reason==='CONSIGNMENT_LOCK_UNAVAILABLE'?'Ce navigateur ne permet pas une opération sécurisée. Utilisez un navigateur compatible.':'Opération non confirmée ou stockage indisponible. Vérifiez la confirmation avant toute nouvelle action.')}finally{running.current=false;B(false)}}
 const supplier=data?.universe==='distributor',family=data?.links.find((x:any)=>x.id===link)?.family,balances=(data?.balances||[]).filter((x:any)=>x.identity.family===family),selected=balances.find((x:any)=>x.balance_id===balance);
 return <section className="bootik-trade-panel"><h4>Retours de contenants vides</h4><p>Retour physique uniquement, sans remboursement automatique. Connexion requise.</p>
 <button disabled={busy} onClick={()=>void run({kind:'consign-list'})}>Actualiser les consignes</button>
 <button disabled={busy} onClick={()=>void run({kind:'consign-recover'})}>Vérifier une opération non confirmée</button>
 {data&&<>{!supplier&&<><label>Partenaire des consignes<select disabled={busy} value={link} onChange={e=>{L(e.target.value);Ba('')}}><option value="">Choisir</option>{data.links.map((x:any)=><option key={x.id} value={x.id}>{x.partner_name}</option>)}</select></label>
 <label>Contenant vide à retourner<select disabled={busy} value={balance} onChange={e=>Ba(e.target.value)}><option value="">Choisir</option>{balances.map((x:any)=><option key={x.balance_id} value={x.balance_id}>{x.display_name} · {x.identity.capacity} · {x.available} disponible(s)</option>)}</select></label>
 <label>Quantité de contenants<input inputMode="numeric" value={quantity} disabled={busy} onChange={e=>Q(e.target.value)}/></label>
 <button disabled={busy||!selected||!integer(quantity,Math.min(1000000000,Number(selected.available)))} onClick={()=>void run({kind:'consign-request',link_id:link,balance_id:balance,quantity})}>Demander le retour des contenants</button></>}
 <div className="bootik-invite-grid">{data.returns.map((x:any)=>{const id=x.id,qty=Number(x.quantity),shipped=Number(x.shipped),received=Number(x.received),matching=data.balances.filter((b:any)=>same(b.identity,x.identity));const limit=supplier?shipped-received:qty-shipped;const amount=amounts[id]||'',bad=damaged[id]||'0';return <article key={id}><strong>{x.identity.brand} · {x.identity.capacity} · {x.identity.packaging}</strong><p>{states[x.state]||x.state} · {qty} demandé(s) · {shipped-received} en transit · {received} reçu(s) · {x.damaged} endommagé(s)</p>
 {supplier&&x.state==='requested'&&<><label>Stock de réception<select disabled={busy} value={dest[id]||''} onChange={e=>T(v=>({...v,[id]:e.target.value}))}><option value="">Choisir</option>{matching.map((b:any)=><option key={b.balance_id} value={b.balance_id}>{b.display_name}</option>)}</select></label><button disabled={busy||!matching.some((b:any)=>b.balance_id===dest[id])} onClick={()=>void run({kind:'consign-accept',return_id:id,balance_id:dest[id]})}>Accepter les contenants</button></>}
 {!supplier&&['requested','accepted'].includes(x.state)&&shipped===0&&<button disabled={busy} onClick={()=>void run({kind:'consign-cancel',return_id:id})}>Annuler le retour physique</button>}
 {((supplier&&x.state==='in_transit')||(!supplier&&['accepted','in_transit'].includes(x.state)))&&limit>0&&<><label>{supplier?'Quantité reçue':'Quantité expédiée'}<input inputMode="numeric" disabled={busy} value={amount} onChange={e=>A(v=>({...v,[id]:e.target.value}))}/></label>{supplier&&<label>Dont endommagés<input inputMode="numeric" disabled={busy} value={bad} onChange={e=>G(v=>({...v,[id]:e.target.value}))}/></label>}<button disabled={busy||!integer(amount,limit)||(supplier&&(!/^\d{1,10}$/.test(bad)||Number(bad)>Number(amount)))} onClick={()=>void run({kind:supplier?'consign-receive':'consign-ship',return_id:id,quantity:amount,...(supplier?{damaged_quantity:bad}:{})})}>{supplier?'Confirmer la réception physique':'Confirmer l’expédition physique'}</button></>}
 </article>})}</div>{!data.returns.length&&<p>Aucun retour sur ce périmètre.</p>}</>}
 <p role="status">{msg}</p></section>
}
