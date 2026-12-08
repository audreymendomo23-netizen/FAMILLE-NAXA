import React,{useRef,useState}from'react';import{FinancePanel}from './FinancePanel';import{ManagementPanel}from './ManagementPanel';import{CrmProfilesPanel}from './CrmProfilesPanel';import{CreditPanel}from './CreditPanel';import{ReturnsPanel}from './ReturnsPanel';import{WheelDraftPanel}from './EngagementPanel';import{StaffPanel}from './StaffPanel';import{LoyaltyPanel}from './LoyaltyPanel';import{BusinessPanel}from './BusinessPanel';
import{PurchasePanel}from './PurchasePanel';import{StockImportPanel}from './StockImportPanel';import{operation}from './operations.mjs';
export function MasterPanel({base,session,site,screen}:{base:string,session:any,site:string,screen:string}){
 const [activities,A]=useState<any[]>([]),[activity,V]=useState(''),[kind,K]=useState('item'),[name,N]=useState(''),[sku,S]=useState(''),[unit,U]=useState('unit'),[price,P]=useState(''),[barcode,C]=useState(''),[phone,H]=useState(''),[email,E]=useState(''),[wa,W]=useState(''),[terms,T]=useState('0'),[partners,L]=useState<any>(null),[dashboard,D]=useState<any>(null),[message,M]=useState(''),[busy,B]=useState(false);
 const [lot,Lot]=useState(''),[expiry,Expiry]=useState(''),[location,Location]=useState(''),[minimum,Minimum]=useState('0'),[target,Target]=useState('0');
 const pending=useRef<{fingerprint:string,id:string}|null>(null);
 const call=(action:string,payload:object)=>operation(base,session,site,action,payload);
 async function task(fn:()=>Promise<void>){if(busy)return;B(true);M('');try{await fn()}catch{M('Opération non confirmée. Vérifiez les droits et la connexion.')}finally{B(false)}}
 async function create(){const data={activity_id:activity,kind,name,sku,unit,price_fcfa:price.trim()===''?-1:Number(price),barcode,phone,email,whatsapp:wa,terms_days:Number(terms),lot_code:lot,expiry,location,minimum_quantity:Number(minimum),target_quantity:Number(target)};
 const fingerprint=JSON.stringify(data);if(pending.current?.fingerprint!==fingerprint)pending.current={fingerprint,id:crypto.randomUUID()};const v=await call('master-create',{...data,request_id:pending.current.id});if(!v.entity_id)throw Error('INVALID_RECEIPT');pending.current=null;N('');S('');P('');C('');H('');E('');W('');Lot('');Expiry('');Location('');Minimum('0');Target('0');L(null);M('Fiche confirmée par le serveur. Actualisez le catalogue ou les tiers.');}
 return <div className="bootik-master"><article className="bootik-activity-context"><h2>Activité professionnelle</h2><button disabled={busy} onClick={()=>task(async()=>{const v=await call('activities',{});A(v.activities);V('');L(null)})}>Charger les activités autorisées</button>
 <label>Activité<select aria-label="Activité" value={activity} disabled={busy} onChange={e=>{V(e.target.value);L(null)}}><option value="">Choisir</option>{activities.map(a=><option key={a.id} value={a.id}>{a.display_name} — {a.universe_code==='retailer'?'Détaillants':a.universe_code==='distributor'?'Distributeurs':'Univers non renseigné'} — {a.profile_code}</option>)}</select></label>{!activity&&<p>Chargez vos activités autorisées, puis sélectionnez celle à gérer.</p>}</article>
 <article hidden={screen!=='catalog'}><h2>Catalogue et tiers</h2><label>Type de fiche<select aria-label="Type de fiche" value={kind} disabled={busy} onChange={e=>K(e.target.value)}><option value="item">Article standard</option><option value="customer">Client</option><option value="supplier">Fournisseur</option></select></label>
 <label>Nom<input value={name} maxLength={160} onChange={e=>N(e.target.value)} disabled={busy}/></label>
 {kind==='item'?<><label>SKU<input value={sku} maxLength={80} onChange={e=>S(e.target.value)} disabled={busy}/></label><label>Unité<input value={unit} maxLength={40} onChange={e=>U(e.target.value)} disabled={busy}/></label><label>Prix FCFA<input type="number" min="0" step="1" value={price} onChange={e=>P(e.target.value)} disabled={busy}/></label><label>Code-barres<input value={barcode} maxLength={80} onChange={e=>C(e.target.value)} disabled={busy}/></label><label>Lot initial<input value={lot} maxLength={80} onChange={e=>Lot(e.target.value)} disabled={busy}/></label><label>Péremption<input type="date" value={expiry} onChange={e=>Expiry(e.target.value)} disabled={busy}/></label><label>Emplacement initial<input value={location} maxLength={160} onChange={e=>Location(e.target.value)} disabled={busy}/></label><label>Seuil minimum<input type="number" min="0" value={minimum} onChange={e=>Minimum(e.target.value)} disabled={busy}/></label><label>Stock cible<input type="number" min="0" value={target} onChange={e=>Target(e.target.value)} disabled={busy}/></label><p>Stock initial nul ; la réception crée un mouvement audité. Les articles sérialisés nécessitent un parcours dédié.</p></>:<><label>Téléphone<input value={phone} onChange={e=>H(e.target.value)} disabled={busy}/></label><label>E-mail<input type="email" value={email} onChange={e=>E(e.target.value)} disabled={busy}/></label>{kind==='supplier'&&<><label>WhatsApp<input value={wa} onChange={e=>W(e.target.value)} disabled={busy}/></label><label>Délai de paiement en jours<input type="number" min="0" max="365" value={terms} onChange={e=>T(e.target.value)} disabled={busy}/></label></>}</>}
 <button disabled={busy||!activity||!name.trim()||(kind==='item'&&(!sku.trim()||!unit.trim()||price.trim()===''||!Number.isSafeInteger(Number(price))||Number(price)<0))} onClick={()=>task(create)}>Enregistrer la fiche</button>
 <button disabled={busy||!activity} onClick={()=>task(async()=>L(await call('partners',{activity_id:activity})))}>Afficher clients et fournisseurs</button>
 {partners&&<>{['customers','suppliers'].map(k=><section key={k}><h3>{k==='customers'?'Clients':'Fournisseurs'}</h3>{partners[k].map((x:any)=><p key={x.id}>{x.display_name} · {x.phone||'—'}</p>)}</section>)}</>}
 <p role="status">{message}</p></article>
 <article hidden={screen!=='overview'}><h2>Pilotage</h2>{activity&&<BusinessPanel key={'business:'+activity} base={base} session={session} site={site} activity={activity} activityName={activities.find(a=>a.id===activity)?.display_name||activity}/>}
 <h3>Ventes du jour — ensemble des activités autorisées du site (Douala)</h3><button disabled={busy} onClick={()=>task(async()=>D(await call('dashboard',{})))}>Actualiser les indicateurs</button>{dashboard&&<p>{dashboard.sales_count} ventes unitaires · {dashboard.revenue_fcfa} FCFA de ventes confirmées (pas un total de caisse)</p>}<p role="status">{message}</p></article>
 <div hidden={screen!=='finance'}>{activity&&<FinancePanel key={'finance:'+activity} base={base} session={session} site={site} activity={activity}/>}
 </div>
 <div hidden={screen!=='customers'}>{activity&&<CrmProfilesPanel key={'crm:'+activity} base={base} session={session} site={site} activity={activity}/>}
 {activity&&<CreditPanel key={'credit:'+activity} base={base} session={session} site={site} activity={activity}/>}
 </div>
 <div hidden={screen!=='cash'}>{activity&&<ReturnsPanel key={'returns:'+activity} base={base} session={session} site={site} activity={activity}/>}
 </div>
 <div hidden={screen!=='customers'}>{activity&&<WheelDraftPanel key={'wheel:'+activity} base={base} session={session} site={site} activity={activity}/>}
 </div>
 <div hidden={screen!=='team'}>{activity&&session.role==='promoteur'&&<StaffPanel key={'staff:'+activity} base={base} session={session} site={site} activity={activity}/>}
 </div>
 <div hidden={screen!=='customers'}>{activity&&<LoyaltyPanel key={'loyalty:'+activity} base={base} session={session} site={site} activity={activity}/>}
 </div>
 <div hidden={screen!=='finance'}>{activity&&<ManagementPanel key={'management:'+activity} base={base} session={session} site={site} activity={activity}/>}
 </div>
 <div hidden={screen!=='purchases'}>{activity&&<PurchasePanel key={'purchase:'+activity} base={base} session={session} site={site} activity={activity}/>}
 </div>
 <div hidden={screen!=='stock'}>{activity&&<StockImportPanel key={activity} base={base} session={session} site={site} activity={activity}/>}
 </div></div>
}
