import {GrilladBrand} from './GrilladBrand';
import React,{useState} from 'react';
import {AtelierAuthVisual} from './AtelierAuthVisual';
import {ColdDrafts} from './OfflineDrafts';
import {translate} from './grillad-locale.mjs';
import {firstUseInput,firstUseError,centralIdentifier} from './first-use-input.mjs';
import {GrilladActivationSetup,type GrilladActivationTransport} from './GrilladActivationSetup';
type Stage='login'|'invite'|'recovery'|'first_use'|'identity_v2';
const firstUseEnabled=import.meta.env.VITE_GRILLAD_FIRST_USE==='true';
const readableEnabled=import.meta.env.VITE_GRILLAD_READABLE_LOGIN==='true';
export function AtelierAuthPages({locale,onLocale,busy,message,clearMessage,onLogin,onRecovery,onFirstUse,activationV2}:{locale:string;onLocale:(v:string)=>void;busy:boolean;message:string;clearMessage:()=>void;onLogin:(f:FormData)=>Promise<boolean>;onRecovery:(f:FormData)=>void;onFirstUse:(b:any)=>Promise<boolean>;activationV2?:GrilladActivationTransport}){
 const [stage,setStage]=useState<Stage>('login'),[show,Show]=useState(false),[error,ErrorText]=useState(''),[identifier,Identifier]=useState('');const tr=(k:string)=>translate(k,locale);
 function go(next:Stage){if(busy)return;setStage(next);Show(false);ErrorText('');clearMessage()}
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;const form=e.currentTarget;const f=new FormData(form);
  ErrorText('');clearMessage();
  if(stage==='first_use'){
   if(!firstUseEnabled)return;
   const problem=firstUseError(f,readableEnabled);if(problem){ErrorText(problem);return}
   const payload=firstUseInput(f,readableEnabled);if(!payload)return;
   try{if(await onFirstUse(payload)){Identifier(payload.phone);setStage('login');Show(false)}}finally{form.reset();Show(false)}
   return
  }
  if(stage==='invite'&&f.get('password')!==f.get('confirm')){ErrorText('Les mots de passe ne correspondent pas.');return}
  if(stage==='recovery'){onRecovery(f);return}
  try{
   if(await onLogin(f)&&stage==='login'&&firstUseEnabled){
    Identifier(centralIdentifier(f.get('phone'),readableEnabled)??String(f.get('phone')??'').trim());
    setStage('first_use');ErrorText('');Show(false);
   }
  }finally{form.reset();Show(false)}
 }
 if(stage==='identity_v2'&&activationV2)return <div className="app auth-shell atelier-auth-pages atelier-secondary"><header><GrilladBrand compact/></header><main><section className="auth-panel atelier-form-panel"><GrilladActivationSetup initialIdentifier={identifier} begin={activationV2.begin} complete={activationV2.complete} onActivated={login=>{Identifier(login);go('login')}} onCancel={()=>go('login')}/></section></main></div>;
 const field=(name:string,label:string,type='text',autoComplete='off')=><label className="atelier-field"><span>{tr(label)}</span><input name={name} type={type} autoComplete={autoComplete} required aria-label={tr(label)} disabled={busy} {...(name==='phone'&&identifier?{defaultValue:identifier}:{})}/></label>;
 return <div className={'app auth-shell atelier-auth-pages '+(stage==='login'?'atelier-login':'atelier-secondary')}><header>{stage!=='login'&&<button className="atelier-back" type="button" disabled={busy} aria-label={tr('Retour à la connexion')} onClick={()=>go('login')}>←</button>}<GrilladBrand compact/><label className="atelier-language"><span>{tr('Langue')}</span><select aria-label={tr('Langue')} value={locale} onChange={e=>onLocale(e.target.value)}><option value="fr">Français</option><option value="en">English</option><option value="ff-CM">Fulfulde</option></select></label></header>
 <main>{stage==='login'&&<AtelierAuthVisual locale={locale} subtitle={tr('Accès professionnel GRILLAD')}/>}
 <section className="auth-panel atelier-form-panel" key={stage} aria-busy={busy}><h1>{tr(stage==='login'?'Connexion':stage==='invite'?'Première connexion':stage==='first_use'?'Première connexion':'Mot de passe oublié')}</h1><p className="atelier-auth-description">{tr(stage==='login'?'Accédez à votre espace de gestion.':stage==='first_use'?'Personnalisez le mot de passe provisoire transmis par My NAXA.':stage==='invite'?'Activez votre compte avec les informations reçues de votre administrateur.':'Saisissez votre identifiant ou téléphone. Votre demande sera examinée par l’administrateur.')}</p>
 {stage==='first_use'&&<div className="atelier-first-use-steps" aria-label={tr('Première connexion')}><span>{tr('1. Identifiants reçus')}</span><strong aria-current="step">{tr('2. Nouveau mot de passe')}</strong><span>{tr('3. Connexion')}</span></div>}<form onSubmit={submit} data-auth-stage={stage}>
 {stage==='invite'&&<>{field('invite_request','Référence invitation')}{field('invite_token','Code invitation','password')}</>}
 {field('phone',stage==='invite'?'Téléphone (+237…)':stage==='recovery'?'Identifiant ou téléphone de récupération':stage==='first_use'?'Identifiant My NAXA':'Identifiant ou téléphone',stage==='invite'?'tel':'text','username')}
 {stage!=='recovery'&&<><label className="atelier-field"><span>{tr(stage==='first_use'?'Mot de passe provisoire':'Mot de passe')}</span><div className="atelier-password"><input name="password" aria-label={tr(stage==='first_use'?'Mot de passe provisoire':'Mot de passe')} required type={show?'text':'password'} autoComplete={stage==='invite'?'new-password':'current-password'} disabled={busy}/><button type="button" className="atelier-eye" aria-label={tr(show?'Masquer le mot de passe':'Afficher le mot de passe')} aria-pressed={show} onClick={()=>Show(x=>!x)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{show&&<path d="m3 3 18 18"/>}</svg></button></div></label>{stage==='invite'&&field('confirm','Confirmer le mot de passe','password','new-password')}{stage==='first_use'&&<>{field('new_password','Nouveau mot de passe','password','new-password')}<small className="atelier-password-hint">{tr('8 caractères minimum : une majuscule, une minuscule et un chiffre.')}</small>{field('confirm','Confirmer le nouveau mot de passe','password','new-password')}</>}</>}
 <button className="atelier-submit" disabled={busy}>{busy?tr('Traitement en cours…'):tr(stage==='login'?'Se connecter':stage==='invite'?'Activer mon compte':stage==='first_use'?'Enregistrer le nouveau mot de passe':'Envoyer la demande')}</button></form>
 {(error||message)&&<p role="status" className="atelier-auth-message">{tr(error||message)}</p>}
 {stage==='login'?<><div className="atelier-auth-links">{activationV2&&<button type="button" className="atelier-first-use-link" disabled={busy} onClick={()=>go('identity_v2')}>Première connexion — code à six chiffres</button>}{firstUseEnabled&&<button className="atelier-first-use-link" type="button" disabled={busy} onClick={()=>go('first_use')}>{tr('Première connexion — compte My NAXA')}</button>}<button type="button" disabled={busy} onClick={()=>go('recovery')}>{tr('Mot de passe oublié')}</button><button type="button" disabled={busy} onClick={()=>go('invite')}>{tr('Première connexion avec invitation')}</button></div><div className="atelier-offline"><ColdDrafts/></div></>:<button className="atelier-return" disabled={busy} onClick={()=>go('login')}>{tr('Retour à la connexion')}</button>}
 </section></main></div>
}
