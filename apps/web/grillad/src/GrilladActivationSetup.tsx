import React,{useEffect,useRef,useState} from 'react';
import {canonicalGrilladV2Identifier,validGrilladActivationCode,setupFields} from './identity-v2-candidate.mjs';
type BeginResult={ok:boolean;identifier?:string;ticket?:string;expiresIn?:number};
type CompleteResult={ok:boolean;identifier?:string;error?:string};
export type GrilladActivationTransport={begin:(request:{identifier:string;code:string})=>Promise<BeginResult>;complete:(request:{ticket:string;fields:{identifier:string;password:string;confirmation:string}})=>Promise<CompleteResult>};
type Props={initialIdentifier?:string;begin:(request:{identifier:string;code:string})=>Promise<BeginResult>;complete:(request:{ticket:string;fields:{identifier:string;password:string;confirmation:string}})=>Promise<CompleteResult>;onActivated:(identifier:string)=>void;onCancel:()=>void};
// Candidate reusable UI. Requires real activation endpoints; never treat local validation as proof.
export function GrilladActivationSetup({initialIdentifier='',begin,complete,onActivated,onCancel}:Props){
 const [identifier,I]=useState(initialIdentifier),[code,C]=useState(''),[password,P]=useState(''),[confirmation,Q]=useState(''),[phase,S]=useState<'proof'|'setup'|'review'>('proof'),[busy,B]=useState(false),[message,M]=useState('');
 const ticket=useRef<string|null>(null),validUntil=useRef(0),epoch=useRef(0),active=useRef(false),inFlight=useRef(false);
 function clear(){ticket.current=null;validUntil.current=0;C('');P('');Q('');}
 useEffect(()=>{active.current=true;return()=>{active.current=false;epoch.current++;ticket.current=null;validUntil.current=0}},[]);
 async function prove(e:React.FormEvent){
  e.preventDefault();if(inFlight.current||phase!=='proof')return;
  const login=canonicalGrilladV2Identifier(identifier);
  if(!login||!validGrilladActivationCode(code)){M('Vérifiez votre identifiant et le code à six chiffres.');return;}
  const g=++epoch.current;inFlight.current=true;B(true);M('');
  try{
   const r=await begin({identifier:login,code});
   if(!active.current||g!==epoch.current)return;
   if(!r.ok||typeof r.ticket!=='string'||!/^[a-f0-9]{64}$/.test(r.ticket)||!canonicalGrilladV2Identifier(r.identifier)||!Number.isFinite(r.expiresIn)||r.expiresIn!<=0||r.expiresIn!>300){M('Accès provisoire non confirmé. Vérifiez ou demandez un nouveau code.');return;}
   I(canonicalGrilladV2Identifier(r.identifier)!);ticket.current=r.ticket;validUntil.current=Date.now()+r.expiresIn!*1000;S('setup');
  }catch{if(active.current&&g===epoch.current)M('Activation indisponible. Réessayez.');}
  finally{if(active.current&&g===epoch.current){C('');B(false);inFlight.current=false;}}
 }
 async function configure(e:React.FormEvent){
  e.preventDefault();if(inFlight.current||phase!=='setup')return;
  if(!ticket.current||Date.now()>=validUntil.current){clear();S('proof');M('Autorisation expirée. Demandez un nouveau code.');return;}
  const fields={identifier,password,confirmation};const v=setupFields(fields);
  if(!v.ok){M(v.error==='PASSWORD_MISMATCH'?'Les mots de passe ne correspondent pas.':v.error==='INVALID_IDENTIFIER'?'Vérifiez votre identifiant.':'Le mot de passe doit comporter au moins 8 caractères.');return;}
  const g=++epoch.current;inFlight.current=true;B(true);M('');
  try{
   const r=await complete({ticket:ticket.current,fields:v.fields});
   if(!active.current||g!==epoch.current)return;
   if(r.ok&&r.identifier===v.fields.identifier){clear();onActivated(r.identifier);return;}
   if(r.error==='IDENTIFIER_UNAVAILABLE'){M('Cet identifiant est déjà utilisé. Choisissez-en un autre.');return;}
   if(r.error==='PASSWORD_REJECTED'){M('Ce mot de passe ne peut pas être utilisé. Choisissez-en un autre.');return;}
   clear();S('review');M('Activation non confirmée. Faites vérifier votre compte avant toute nouvelle tentative.');
  }catch{if(active.current&&g===epoch.current){clear();S('review');M('Activation non confirmée. Faites vérifier votre compte avant toute nouvelle tentative.');}}
  finally{if(active.current&&g===epoch.current){P('');Q('');B(false);inFlight.current=false;}}
 }
 function cancel(){epoch.current++;clear();inFlight.current=false;B(false);onCancel();}
 return <section aria-label="Activation du compte" className="grillad-activation-v2">
  {phase==='proof'&&<form onSubmit={prove}>
   <h2>Première connexion</h2>
   <label className="atelier-field">Identifiant initial<input autoComplete="username" value={identifier} onChange={e=>I(e.target.value)} required disabled={busy}/></label>
   <label className="atelier-field">Code temporaire<input type="password" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>C(e.target.value.replace(/[^0-9]/g,''))} required disabled={busy}/></label>
   <button className="atelier-submit" disabled={busy}>Continuer</button>
  </form>}
  {phase==='setup'&&<form onSubmit={configure}>
   <h2>Personnalisez vos accès</h2>
   <label className="atelier-field">Nouvel identifiant<input autoComplete="username" value={identifier} onChange={e=>I(e.target.value)} required disabled={busy}/></label>
   <label className="atelier-field">Nouveau mot de passe<input type="password" autoComplete="new-password" minLength={8} value={password} onChange={e=>P(e.target.value)} required disabled={busy}/></label>
   <label className="atelier-field">Confirmer le mot de passe<input type="password" autoComplete="new-password" minLength={8} value={confirmation} onChange={e=>Q(e.target.value)} required disabled={busy}/></label>
   <button className="atelier-submit" disabled={busy}>Activer mon compte</button>
  </form>}
  {phase==='review'&&<h2>Vérification nécessaire</h2>}
  {message&&<p role="alert">{message}</p>}
  <button type="button" disabled={busy} onClick={cancel}>Retour à la connexion</button>
 </section>;
}
