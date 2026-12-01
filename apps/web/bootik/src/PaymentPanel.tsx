import React,{useRef,useState}from'react';
import{operation}from './operations.mjs';
import {fingerprintPaymentSms,parsePaymentAmount,parsePaymentDate} from './payment-evidence.mjs';
export function PaymentPanel({base,session,site,universe,plan,months}:{base:string,session:any,site:string,universe:string,plan:string,months:number}){
 const [channel,C]=useState('mtn_momo'),[intent,I]=useState<any>(null),[reference,R]=useState(''),[amount,A]=useState(''),[destination,D]=useState(''),[date,T]=useState(''),[message,M]=useState(''),[busy,B]=useState(false);
 const [smsEvidence,setSmsEvidence]=useState<{intentId:string; fingerprint:string}|null>(null);
 const keys=useRef(new Map<string,string>());
 async function task(fn:()=>Promise<void>){if(busy)return;B(true);M('');try{await fn()}catch{M('Opération non confirmée. Vérifiez les informations du paiement.')}finally{B(false)}}
 const act=(action:string,payload:object)=>operation(base,session,site,action,payload);
 const evidenceSha=smsEvidence?.intentId===intent?.id?smsEvidence?.fingerprint:null;
 const amountFcfa=parsePaymentAmount(amount);
 function attachSms(event:React.ClipboardEvent<HTMLTextAreaElement>){
  event.preventDefault();
  const raw=event.clipboardData.getData('text/plain');
  void task(async()=>{
   setSmsEvidence(null);
   try{
    const fingerprint=await fingerprintPaymentSms(raw);
    setSmsEvidence({intentId:intent.id,fingerprint});
    M('SMS préparé pour la déclaration.');
   }catch{
    M('SMS refusé. Collez uniquement une notification de débit sans code secret.');
   }
  });
 }
 async function submitDebit(){
  if(!evidenceSha||amountFcfa===null)return;
  const proof={intent_id:intent.id,direction:'payer_debit',success:true,reference:reference.trim(),amount_fcfa:amountFcfa,destination:destination.trim(),provider_at:parsePaymentDate(date),evidence_sha:evidenceSha};
  const result=await act('payment-debit',proof);
  if(result.accepted!==true)throw Error('NOT_ACCEPTED');
  setSmsEvidence(null);R('');A('');D('');T('');
  I(await act('payment-status',{intent_id:intent.id}));
  M('Déclaration reçue. Confirmation indépendante de NAXA nécessaire.');
 }
 if(session.role==='staff')return null;
 const pending=intent?.state==='awaiting_payment'||intent?.state==='awaiting_verification';
 const terminal=intent?.state==='confirmed'||intent?.state==='expired'||intent?.state==='refunded';
 return <article><h2>Règlement de l’abonnement</h2><p>Le paiement est effectué sur l’interface de votre opérateur. BOOTIK ne demande jamais votre code secret ni un OTP.</p>
 <label>Canal<select aria-label="Canal" disabled={busy||pending} value={channel} onChange={e=>C(e.target.value)}><option value="mtn_momo">MTN MoMo</option><option value="orange_money">Orange Money</option></select></label>
 <button disabled={busy||pending} onClick={()=>task(async()=>{const k=[universe,plan,months,channel].join(':');if(terminal||!keys.current.has(k))keys.current.set(k,crypto.randomUUID());I(await act('payment-intent',{universe,plan,months,channel,request_key:keys.current.get(k)}));M('Intention préparée, aucun paiement confirmé.')})}>Préparer le paiement</button>
 <button disabled={busy} onClick={()=>task(async()=>{const v=await act('payment-current',{universe});I(v.intent);M(v.intent?'État récupéré':'Aucun règlement retrouvé')})}>Retrouver mon règlement</button>
 {intent&&<><p><strong>{Number(intent.amount_fcfa).toLocaleString('fr-FR')} FCFA</strong> — {intent.beneficiary}</p><p>Destination : {intent.destination}</p><p>{intent.instructions}</p><p>État : {intent.state==='confirmed'?'Confirmé':intent.state==='awaiting_verification'?'En vérification':intent.state==='expired'?'Expiré':intent.state==='refunded'?'Remboursé — période révoquée':'En attente de paiement'}</p><button disabled={busy} onClick={()=>task(async()=>I(await act('payment-status',{intent_id:intent.id})))}>Vérifier le statut</button>
 {intent.state==='awaiting_payment'&&<>
  <label>SMS de débit volontairement partagé (sans PIN ni OTP)<textarea placeholder="Collez le SMS de débit" disabled={busy} onPaste={attachSms} onDrop={e=>e.preventDefault()} onInput={e=>{e.currentTarget.value=''}} /></label>
  <label>Identifiant de transaction figurant sur le SMS<input value={reference} onChange={e=>R(e.target.value)} /></label>
  <label>Montant figurant sur le SMS<input inputMode="numeric" value={amount} onChange={e=>A(e.target.value)} /></label>
  <label>Destination figurant sur le SMS<input value={destination} onChange={e=>D(e.target.value)} /></label>
  <label>Date et heure du paiement (Douala)<input placeholder="2026-11-26T15:00:00" value={date} onChange={e=>T(e.target.value)} /></label>
  <button disabled={busy||!evidenceSha||!reference.trim()||amountFcfa===null||!destination.trim()||!date.trim()} onClick={()=>task(submitDebit)}>Déclarer la preuve de débit</button>
 </>}
 </>}
 <p role="status">{message}</p></article>
}
