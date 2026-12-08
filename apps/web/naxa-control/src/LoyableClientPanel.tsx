import React,{useState,useRef} from 'react';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default function LoyableClientPanel({api,token}:any){
 const [name,N]=useState(''),[organization,O]=useState(''),[note,V]=useState(''),[verified,F]=useState(false),[consent,C]=useState(false),[busy,B]=useState(false),[blocked,X]=useState(false),[reference,Ref]=useState(''),[result,R]=useState<any>(null),[msg,M]=useState(''),[error,Err]=useState('');
 const lock=useRef(false);
 const v2=api.loyableIdentityV2===true;
 const [familyName,FamilyName]=useState('');
 const [lookup,L]=useState('');
 const nameRef=useRef<HTMLInputElement>(null),orgRef=useRef<HTMLInputElement>(null),verifiedRef=useRef<HTMLInputElement>(null),consentRef=useRef<HTMLInputElement>(null),lookupRef=useRef<HTMLInputElement>(null);
 async function submit(e:any){
  e.preventDefault();if(lock.current||result)return;
  Err('');M('');
  if(blocked){Err('Une création précédente doit être vérifiée avant de poursuivre. Utilisez sa référence ci-dessous.');return;}
  if(!name.trim()){Err('Renseignez le nom du bailleur.');nameRef.current?.focus();return;}
  if(v2&&!familyName.trim()){Err('Renseignez le nom de famille vérifié du bailleur.');return;}
  if(!organization.trim()){Err("Renseignez le nom de l’organisation.");orgRef.current?.focus();return;}
  if(!verified){Err("Confirmez que vous avez vérifié l’identité du bailleur.");verifiedRef.current?.focus();return;}
  if(!consent){Err('Confirmez que le client a donné son consentement.');consentRef.current?.focus();return;}
  // Attestation derived only from the explicit operator confirmations, not an invented identity check.
  const identity_note='Identité vérifiée et consentement confirmé par l’administrateur.'+(note.trim()?' '+note.trim():'');
  let request_id:string;try{request_id=crypto.randomUUID()}catch{Err('La création nécessite un navigateur compatible et une connexion HTTPS.');return;}
  lock.current=true;B(true);Ref(request_id);L(request_id);
  try{const r=await api.loyableOwner(token,{app:'loyable',kind:'owner',request_id,name:name.trim(),organization:organization.trim(),identity_note,identity_verified:verified,customer_consent:consent,...(v2?{identity_version:2,family_name:familyName.trim()}:{})});R(r);FamilyName('');N('');O('');V('');F(false);C(false);M('Compte créé. Remettez les identifiants au client en privé.')}
  catch{X(true);Err('Création non confirmée. Ne pas répéter avant rapprochement. Référence : '+request_id)}
  finally{lock.current=false;B(false)}
 }
 async function reconcile(){
  if(lock.current)return;Err('');M('');
  const id=lookup.trim();if(!uuid.test(id)){Err('Saisissez une référence de création complète (36 caractères). Elle est fournie après une tentative de création.');lookupRef.current?.focus();return;}
  lock.current=true;B(true);
  try{const r=await api.loyableOwnerStatus(token,id);M(r.state==='complete'?'Compte créé : '+r.login_id+'. Mot de passe non récupérable ; utiliser le parcours de réinitialisation autorisé.':r.state==='not_found'?'Aucune réservation trouvée. Vérifier avant toute nouvelle création.':'Réservation présente, opération à rapprocher. Aucun nouvel identifiant émis.');if(r.state==='complete'&&id.toLowerCase()===reference.toLowerCase())X(false);}
  catch{Err('Registre indisponible ou session expirée. Conservez la référence et reconnectez-vous pour vérifier la création.')}
  finally{lock.current=false;B(false)}
 }
 return <section className="loyable-client-panel" aria-busy={busy}>
  <h3>Créer un compte client — LOYABLE</h3><p>Créez un compte bailleur. {v2?'Le client utilisera son code temporaire pour choisir ses accès personnels.':'Le client devra modifier son mot de passe et accepter les conditions à sa première connexion.'} Aucun abonnement n’est payé automatiquement.</p>
  {result?<div role="status"><h4>Compte bailleur créé</h4><p>Identifiant : <strong>{result.login_id}</strong></p>{result.identity_version===2?<><p>Code temporaire : <strong>{result.activation_code}</strong></p><p>Valable 10 minutes, à usage unique.</p></>:<p>Mot de passe provisoire : <strong>{result.temporary_password}</strong></p>}<p>Référence de création : {reference}</p><p>Communiquez ces identifiants au client en privé. Ce secret ne sera plus affiché après fermeture.</p><button type="button" onClick={()=>{R(null);M('')}}>J'ai remis les identifiants — fermer</button></div>:<form onSubmit={submit} noValidate>
   <label>Nom du bailleur<input ref={nameRef} value={name} onChange={e=>N(e.target.value)} maxLength={120} required disabled={busy}/></label>
   {v2&&<label>Nom de famille vérifié<input value={familyName} onChange={e=>FamilyName(e.target.value)} maxLength={120} required disabled={busy}/></label>}
   <label>Nom de l'organisation<input ref={orgRef} value={organization} onChange={e=>O(e.target.value)} maxLength={160} required disabled={busy}/></label>
   <label>Note de vérification (facultative, sans donnée sensible)<textarea value={note} onChange={e=>V(e.target.value)} maxLength={400} rows={3} disabled={busy}/></label>
   <p className="loyable-hint">La note est facultative. Les deux confirmations suivantes sont obligatoires.</p>
   <label className="loyable-check"><input ref={verifiedRef} type="checkbox" checked={verified} onChange={e=>F(e.target.checked)} disabled={busy}/>Identité vérifiée</label>
   <label className="loyable-check"><input ref={consentRef} type="checkbox" checked={consent} onChange={e=>C(e.target.checked)} disabled={busy}/>Consentement du client obtenu</label>
   <button type="submit" disabled={busy}>{busy?'Traitement en cours…':'Créer le compte bailleur'}</button>
   {blocked&&<p className="loyable-hint">Création suspendue : vérifiez la référence de la tentative précédente.</p>}
  </form>}
  {error&&<p role="alert" className="loyable-error">{error}</p>}{msg&&<p role="status" className="loyable-feedback">{msg}</p>}
  {!result&&<details open={blocked||undefined}><summary>Vérifier une création précédente</summary><p>Cette étape est facultative. Utilisez-la uniquement si une tentative a déjà fourni une référence.</p><label>Référence à rapprocher<input ref={lookupRef} value={lookup} onChange={e=>L(e.target.value)} maxLength={36} disabled={busy} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"/></label><button type="button" disabled={busy} onClick={()=>void reconcile()}>Vérifier la création</button></details>}
 </section>
}
