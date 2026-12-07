import React,{useEffect,useRef,useState} from 'react';
type Declaration={product:string,native_id:string,provider:string,reference:string,amount_fcfa:number,declared_at:string,payer_tail:string,status:string};
const names:Record<string,string>={loyable:'LOYABLE','naxa-services':'NAXA Services',grillad:'GrillaD'};
const statuses:Record<string,string>={receiver_inactive:'Bénéficiaire inactif',account_not_authorized:'Compte non autorisé',expired:'Demande expirée',registered:'En attente de rapprochement',ready_for_review:'À vérifier',matched_pending_native:'Rapproché — activation à confirmer',applied:'Abonnement confirmé'};
export default function CollectionCreditPanel({api,token}:any){
 const [rows,R]=useState<Declaration[]|null>(null),[id,I]=useState(''),[reference,F]=useState(''),[payer,P]=useState(''),[amount,A]=useState(''),[date,D]=useState(''),[source,S]=useState('operator_portal'),[evidence,E]=useState(''),[attested,T]=useState(false),[busy,B]=useState(false),[message,M]=useState('');
 const generation=useRef(0),lock=useRef(false);
 const key=(r:Declaration)=>r.product+':'+r.native_id;
 const selected=rows?.find(r=>key(r)===id);
 function reset(){I('');F('');P('');A('');D('');E('');T(false)}
 async function refresh(g:number){const x=await api.collectionPendingDeclarations(token);if(g===generation.current&&Array.isArray(x))R(x)}
 useEffect(()=>{const g=++generation.current;R(null);reset();B(false);M('');lock.current=false;void refresh(g).catch(()=>{if(g===generation.current)M('Les déclarations ne sont pas disponibles.')});return()=>{generation.current++}},[api,token]);
 const canReview=selected&&['registered','ready_for_review'].includes(selected.status);
 async function review(e:React.FormEvent){e.preventDefault();if(lock.current||!selected||!canReview||!attested||!/^[A-Z0-9]{6,120}$/.test(reference)||!/^6[0-9]{8}$/.test(payer)||!Number.isSafeInteger(Number(amount))||Number(amount)<=0||!Number.isFinite(Date.parse(date+'+01:00'))||evidence.trim().length<12)return;
 const g=generation.current;lock.current=true;B(true);M('');
 try{const x=await api.collectionReviewCredit(token,{p_product:selected.product,p_native:selected.native_id,p_reference:reference,p_payer:payer,p_amount:Number(amount),p_occurred:new Date(date+'+01:00').toISOString(),p_source:source,p_evidence:evidence.trim(),p_attested:true});if(g!==generation.current)return;if(x?.status!=='matched_pending_native'||x.subscription_activated!==false)throw Error('Unexpected credit state');reset();M('Crédit rapproché. La confirmation de l’abonnement reste à traiter.');await refresh(g)}catch{if(g===generation.current)M('Rapprochement refusé ou non confirmé. Vérifiez la déclaration et le relevé marchand. Aucun abonnement n’est déclaré activé.')}finally{if(g===generation.current){lock.current=false;B(false)}}}
 return <section><h3>Rapprochement des paiements</h3><p>Comparez une déclaration avec un crédit réellement reçu dans l’espace marchand ou le relevé de l’opérateur. Un SMS seul ne suffit pas. Les paiements LOYABLE, NAXA Services et GrillaD peuvent être présentés à la vérification. BOOTIK et ZIPPLE restent en préparation pour cette procédure.</p>
 <button type="button" disabled={busy} onClick={()=>void refresh(generation.current).catch(()=>M('Actualisation indisponible.'))}>Actualiser les déclarations</button>
 {rows&&rows.length===0&&<p>Aucune déclaration en attente.</p>}
 {rows&&rows.length>0&&<><label>Déclaration<select value={id} disabled={busy} onChange={e=>{reset();I(e.target.value)}}><option value="">Sélectionner</option>{rows.map(r=><option key={key(r)} value={key(r)}>{names[r.product]||r.product} — {r.amount_fcfa.toLocaleString('fr-FR')} FCFA — {r.reference}</option>)}</select></label>{selected&&<p>{statuses[selected.status]||'À contrôler'} · {selected.provider==='orange_money'?'Orange Money':'MTN MoMo'} · Payeur se terminant par {selected.payer_tail}</p>}</>}
 {canReview&&<form onSubmit={review}>
 <p>Saisissez les informations du crédit reçu depuis la source indépendante, et non depuis la déclaration client. Date et heure : saisissez l’heure du Cameroun (UTC+1).</p>
 <label>Référence opérateur<input required value={reference} disabled={busy} onChange={e=>{F(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''));T(false)}} maxLength={120}/></label>
 <label>Numéro payeur<input required inputMode="tel" pattern="6[0-9]{8}" value={payer} disabled={busy} onChange={e=>{P(e.target.value);T(false)}}/></label>
 <label>Montant reçu (FCFA)<input required type="number" min="1" step="1" value={amount} disabled={busy} onChange={e=>{A(e.target.value);T(false)}}/></label>
 <label>Date et heure du crédit (Cameroun)<input required type="datetime-local" step="1" value={date} disabled={busy} onChange={e=>{D(e.target.value);T(false)}}/></label>
 <label>Source<select value={source} disabled={busy} onChange={e=>{S(e.target.value);T(false)}}><option value="operator_portal">Espace marchand de l’opérateur</option><option value="operator_statement">Relevé de l’opérateur</option><option value="merchant_ledger">Registre marchand vérifié</option></select></label>
 <label>Référence du justificatif indépendant<input required minLength={12} maxLength={200} value={evidence} disabled={busy} onChange={e=>{E(e.target.value);T(false)}}/></label>
 <label><input type="checkbox" checked={attested} disabled={busy} onChange={e=>T(e.target.checked)}/>J’ai contrôlé le crédit réellement reçu sur le compte bénéficiaire et vérifié chaque information.</label>
 <button disabled={busy||!attested||evidence.trim().length<12}>Rapprocher le crédit</button></form>}
 {message&&<p role="status">{message}</p>}</section>
}
