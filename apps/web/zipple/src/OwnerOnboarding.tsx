import React,{useRef,useState} from 'react';
import './owner-onboarding.css';

type LegalDocument = {kind:'privacy'|'terms';version:string;title:string;content:string};
type Result = {state:string;documents?:LegalDocument[];rotationCompleted?:boolean};
type Props = {
  endpoint:string; en:boolean; initialIdentifier:string;
  onCancel:()=>void; onComplete:(identifier:string)=>void;
};

function verifiedDocuments(value:unknown): value is LegalDocument[] {
  return Array.isArray(value) && value.length===2
    && new Set(value.map(document=>document?.kind)).size===2
    && value.every(document=>(document?.kind==='privacy'||document?.kind==='terms')
      && ['version','title','content'].every(key=>typeof document[key]==='string' && Boolean(document[key].trim())));
}

export function OwnerOnboarding({endpoint,en,initialIdentifier,onCancel,onComplete}:Props) {
  const t=(fr:string,eng:string)=>en?eng:fr;
  const [identifier,setIdentifier]=useState(initialIdentifier);
  const [temporary,setTemporary]=useState('');
  const [chosen,setChosen]=useState('');
  const [confirmation,setConfirmation]=useState('');
  const [documents,setDocuments]=useState<LegalDocument[]>([]);
  const [accepted,setAccepted]=useState<Partial<Record<LegalDocument['kind'],string>>>({});
  const [rotationCompleted,setRotationCompleted]=useState(false);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const submitted=useRef(false);

  async function call(action:'requirements'|'complete',fields:Record<string,unknown>):Promise<Result> {
    const url=new URL(endpoint.replace(/\/$/,'')+'/owner/onboarding/'+action);
    if(url.protocol!=='https:'||url.username||url.password)throw Error('ZIPPLE_API');
    const response=await fetch(url,{
      method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',
      cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000),
      body:JSON.stringify({app_id:'ZIPPLE',identifier:identifier.trim(),locale:en?'en':'fr',...fields})
    });
    return response.json();
  }

  function describe(state:string) {
    if(state==='denied')return t('Identifiant ou mot de passe refusé.','Identifier or password not accepted.');
    if(state==='documents_unavailable')return t('Les documents de cette langue sont indisponibles. Réessayez plus tard ou changez de langue.','The documents for this language are unavailable. Try later or change the language.');
    if(state==='acceptances_required')return t('Les documents ont changé. Affichez la nouvelle version et confirmez votre accord.','The documents have changed. Review the new version and confirm your agreement.');
    if(state==='invalid_password')return t('Choisissez un nouveau mot de passe valide et différent du mot de passe provisoire.','Choose a valid new password that differs from your temporary password.');
    if(state==='review_required')return t('La création du nouveau mot de passe reste à confirmer. Gardez le même nouveau mot de passe et réessayez.','Your new password still needs confirmation. Keep the same new password and try again.');
    return t('Le service est indisponible. Réessayez dans quelques instants.','The service is unavailable. Try again shortly.');
  }

  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(submitted.current)return;
    setMessage('');
    if(documents.length && documents.some(document=>accepted[document.kind]!==document.version)){
      setMessage(t('Confirmez les deux documents pour continuer.','Confirm both documents to continue.'));
      return;
    }
    if(documents.length && !rotationCompleted && (chosen!==confirmation||chosen===temporary||Array.from(chosen).length<8||Array.from(chosen).length>64||new TextEncoder().encode(chosen).length>72||!/[a-z]/.test(chosen)||!/[A-Z]/.test(chosen)||!/[0-9]/.test(chosen))){
      setMessage(t('Saisissez deux fois un nouveau mot de passe différent : 8 caractères minimum, dont une majuscule, une minuscule et un chiffre.','Enter the same new password twice: at least 8 characters, including an uppercase letter, a lowercase letter and a digit.'));
      return;
    }

    submitted.current=true;
    setBusy(true);
    try {
      const result=documents.length
        ? await call('complete',{currentPassword:temporary,newPassword:rotationCompleted?temporary:chosen,acceptances:accepted})
        : await call('requirements',{password:temporary});
      if(result.state==='complete'){
        onComplete(identifier.trim());
      }else if(result.state==='onboarding_required'&&verifiedDocuments(result.documents)){
        setDocuments(result.documents);
        setAccepted({});
        setRotationCompleted(result.rotationCompleted===true);
      }else{
        if(result.state==='acceptances_required'){
          setDocuments([]);
          setAccepted({});
          if(result.rotationCompleted===true && !rotationCompleted)setTemporary(chosen);
        }
        setMessage(describe(result.state));
      }
    }catch{
      setMessage(describe('unavailable'));
    }finally{
      submitted.current=false;
      setBusy(false);
    }
  }

  return <form className="owner-onboarding" onSubmit={submit} aria-busy={busy}>
    <h2>{t('Première connexion ZIPPLE','First ZIPPLE sign-in')}</h2>
    {!documents.length ? <>
      <label>{t('Identifiant du promoteur','Owner identifier')}
        <input value={identifier} onChange={e=>setIdentifier(e.target.value)} autoComplete="username" disabled={busy} required/>
      </label>
      <label>{t('Mot de passe reçu ou déjà modifié','Password received or already changed')}
        <input type="password" value={temporary} onChange={e=>setTemporary(e.target.value)} autoComplete="current-password" disabled={busy} required/>
      </label>
    </> : <>
      {documents.map(document=><section key={document.kind+':'+document.version}>
        <details>
          <summary>{document.title}</summary>
          <p className="owner-onboarding-document">{document.content}</p>
        </details>
        <label className="owner-onboarding-checkbox">
          <input type="checkbox" checked={accepted[document.kind]===document.version} disabled={busy}
            onChange={e=>setAccepted({...accepted,[document.kind]:e.target.checked?document.version:undefined})}/>
          {t('J’accepte ce document','I accept this document')}{' · '}{document.title}
        </label>
      </section>)}
      {!rotationCompleted&&<><label>{t('Nouveau mot de passe','New password')}
        <small>{t('8 caractères minimum : une majuscule, une minuscule et un chiffre.','At least 8 characters: an uppercase letter, a lowercase letter and a digit.')}</small>
        <input type="password" value={chosen} onChange={e=>setChosen(e.target.value)} autoComplete="new-password" disabled={busy} required/>
      </label>
      <label>{t('Confirmer le nouveau mot de passe','Confirm new password')}
        <input type="password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoComplete="new-password" disabled={busy} required/>
      </label></>}
    </>}
    {message&&<p role="alert">{message}</p>}
    <button className="primary" type="submit" disabled={busy}>{documents.length?t('Activer mon compte','Activate my account'):t('Afficher les documents','Show documents')}</button>
    <button className="recovery" type="button" onClick={onCancel} disabled={busy}>{t('Retour à la connexion','Back to sign-in')}</button>
  </form>;
}
