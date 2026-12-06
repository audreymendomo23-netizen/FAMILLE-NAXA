import React,{useEffect,useRef,useState} from 'react';

const resetNames={
 'naxa-services':'NAXA SERVICES', 'naxa':'NAXA+', 'naxa-security':'NAXA SECURITY', 'naxa-hotel':'NAXA HOTEL',
 bootik:'BOOTIK', zipple:'ZIPPLE', grillad:'GrillaD', loyable:'LOYABLE', cotiz:'COTIZ', kiosko:'KIOSKO',
 jobly:'JOBLY', campus237:'CAMPUS237', widemeet:'WIDEMEET',
};
const names={
 loyable:'LOYABLE',
 'naxa-services':'NAXA Services',
 bootik:'BOOTIK',
 zipple:'ZIPPLE',
 grillad:'GrillaD',
};
const bootikProfiles={
 retailer:[
  ['boutique','Boutique'],['superette','Supérette'],['poissonnerie','Poissonnerie'],['boulangerie','Boulangerie'],
  ['shopping','Shopping'],['alimentation','Alimentation'],['cave','Cave'],['quincaillerie','Quincaillerie'],
  ['parfumerie','Parfumerie'],['boucherie','Boucherie'],['ferme','Ferme'],['depot_gaz','Dépôt de gaz'],
  ['supermarche','Supermarché'],['brocante','Brocante'],
 ],
 distributor:[
  ['boissons_brasseries','Boissons et brasseries'],['gaz_energie','Gaz et énergie'],
  ['alimentaire_fmcg','Alimentaire et produits courants'],['frais_surgeles','Frais et surgelés'],
  ['hygiene_entretien','Hygiène et entretien'],['beaute_soins','Beauté et soins'],
  ['importateur_marques','Importateur de marques'],['agro_intrants','Agro et intrants'],
 ],
};
const plans=[
 ['grillad_access_month','ACCÈS mensuel'],['grillad_access_year','ACCÈS annuel'],
 ['grillad_premium_month','PREMIUM mensuel'],['grillad_premium_year','PREMIUM annuel'],
];
const referencePattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type AppCode=keyof typeof names;
type Capability={code:AppCode,identity?:'alias'|'phone'};
type Receipt={status:string,login_id?:string,temporary_password?:string};

export default function ClientProvisionPanel({api,token}:any){
 const [capabilities,setCapabilities]=useState<Capability[]|null>(null);
 const [app,setApp]=useState<AppCode|null>(null);
 const [receipt,setReceipt]=useState<Receipt|null>(null);
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [pending,setPending]=useState<Partial<Record<AppCode,string>>>({});
 const [reference,setReference]=useState('');
 const [lookup,setLookup]=useState('');
 const [universe,setUniverse]=useState<keyof typeof bootikProfiles>('retailer');
 const lock=useRef(false);
 const [blocked,setBlocked]=useState<Record<string,string>>({});
 const [resetApps,setResetApps]=useState<string[]>([]);
 const [resetApp,setResetApp]=useState('grillad');
 const [resetReceipt,setResetReceipt]=useState<Receipt|null>(null);
 const [resetReference,setResetReference]=useState('');
 const [resetBlocked,setResetBlocked]=useState(false);

 useEffect(()=>{
  let live=true;
  // Each adapter has its own authorization and timeout. A slow native adapter must not
  // suppress the independently authorized LOYABLE path, or vice versa.
  setCapabilities(null);setApp(null);setBlocked({});setResetApps([]);setError('');
  function merge(next:Capability[],source:'native'|'loyable'){
   if(!live)return;
   setCapabilities(previous=>{
    const retained=(previous??[]).filter(entry=>source==='loyable'?entry.code!=='loyable':entry.code==='loyable');
    return [...retained,...next];
   });
   setApp(previous=>previous??next[0]?.code??null);
  }
  Promise.resolve().then(()=>api.clientProvision(token,{action:'capabilities'})).then((result:any)=>{
   if(!live)return;
   if(!Array.isArray(result?.applications))throw Error('CAPABILITIES_UNCONFIRMED');
   const available:Capability[]=result.applications.filter((entry:any)=>entry&&entry.code!=='loyable'&&Object.hasOwn(names,entry.code));
   merge(available,'native');
   setBlocked(Object.fromEntries((Array.isArray(result.blocked_applications)?result.blocked_applications:[]).filter((r:any)=>r&&['bootik','zipple'].includes(r.code)&&['NATIVE_NOT_READY','NOT_ENABLED_OR_CONFIGURED'].includes(r.reason)).map((r:any)=>[r.code,r.reason])));
   setResetApps(Array.isArray(result.reset_applications)?result.reset_applications.filter((code:any)=>typeof code==='string'&&Object.hasOwn(resetNames,code)):[]);
  }).catch(()=>{if(live){merge([],'native');setError('Le service des autres solutions est indisponible. LOYABLE reste accessible si votre habilitation est confirmée.')}});
  Promise.resolve().then(()=>api.loyablePasswordAllowed(token)).then((allowed:any)=>{
   if(!live)return;
   merge(allowed===true?[{code:'loyable'}]:[],'loyable');
  }).catch(()=>{if(live)merge([],'loyable')});
  return()=>{live=false};
 },[api,token]);

 const grilladAlias=capabilities?.some(entry=>entry.code==='grillad'&&entry.identity==='alias')===true;
 const operatorSetsPassword=app==='grillad'&&!grilladAlias;

 async function create(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!app||lock.current||pending[app]||receipt||resetReceipt)return;
  const form=event.currentTarget;
  const fields=new FormData(form);
  const field=(name:string)=>String(fields.get(name)??'').trim();
  const password=String(fields.get('initial_password')??'');
  const identityVerified=fields.has('identity_verified');
  const customerConsent=fields.has('customer_consent');
  if(!identityVerified||!customerConsent){
   setError('Confirmez la vérification de l’identité et l’accord du client.');
   return;
  }
  if(operatorSetsPassword&&password!==String(fields.get('confirm_password')??'')){
   setError('Les mots de passe ne correspondent pas.');
   return;
  }
  let id:string;
  try{id=crypto.randomUUID()}catch{setError('La création nécessite une connexion HTTPS.');return;}
  const body:any={action:'create',app,request_id:id,organization:field('organization'),
   identity_verified:identityVerified,customer_consent:customerConsent};
  if(app==='naxa-services'||app==='bootik')body.owner=field('owner');
  if(app!=='naxa-services')body.site=field('site');
  if(app==='bootik')Object.assign(body,{universe,profile:field('profile'),activity:field('activity')});
  if(app==='grillad'){
   Object.assign(body,{phone:field('phone'),plan:field('plan'),...(operatorSetsPassword?{password}:{}),
    identity_note:'Identité, numéro et consentement confirmés par l’administrateur.'});
   for(const name of ['initial_password','confirm_password']){
    const secretField=form.elements.namedItem(name);
    if(secretField instanceof HTMLInputElement)secretField.value='';
   }
  }
  lock.current=true;setBusy(true);setError('');setMessage('');setReference(id);setLookup(id);
  try{
   const result=app==='loyable'?await api.loyableOwner(token,{app:'loyable',kind:'owner',request_id:id,name:field('owner'),organization:field('organization'),identity_note:'Identité vérifiée et consentement confirmé par l’administrateur.'+(field('note')?' '+field('note'):''),identity_verified:identityVerified,customer_consent:customerConsent}):await api.clientProvision(token,body);
   const status=app==='grillad'?'billing_only':app==='zipple'?'staged':'onboarding_required';
   const validSecret=typeof result.temporary_password==='string'&&result.temporary_password.length>=12;
   if(result.request_id!==id||(app==='loyable'?(result.ok!==true||!/^LY-[A-Z0-9]{12}$/.test(result.login_id??'')):result.status!==status)||
      (!operatorSetsPassword&&(!validSecret||typeof result.login_id!=='string'||result.require_password_change!==true))){
    throw Error('INVALID_RECEIPT');
   }
   setReceipt(app==='loyable'?{...result,status:'onboarding_required'}:result);
   form.reset();
  }catch{
   setPending(previous=>({...previous,[app]:id}));
   setError('Création non confirmée. Vérifiez la référence avant toute nouvelle tentative.');
  }finally{
   lock.current=false;setBusy(false);
  }
 }

 async function resetAccess(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(lock.current||receipt||resetReceipt||resetBlocked||!resetApps.includes(resetApp))return;
  const form=event.currentTarget, fields=new FormData(form);
  const login=String(fields.get('login_id')??'').trim().toLowerCase();
  const reason=String(fields.get('reason')??'').trim();
  if(resetApp==='grillad'&&!/^gr-[0-9a-f]{20}$/.test(login)){setError('Saisissez un identifiant GrillaD valide.');return}
  if(!fields.has('reset_identity_verified')||!fields.has('reset_customer_consent')||reason.length<15){setError('Confirmez l’identité, la demande du client et le motif.');return}
  let id:string;
  try{id=crypto.randomUUID()}catch{setError('Connexion HTTPS nécessaire.');return}
  lock.current=true;setBusy(true);setError('');setMessage('');setResetReference(id);
  try{
   const result=await api.clientProvision(token,{action:'reset_access',app:resetApp,request_id:id,login_id:login,reason,identity_verified:true,customer_consent:true});
   if(result.status!=='reset_issued'||result.request_id!==id||result.login_id!==login||typeof result.temporary_password!=='string'||result.temporary_password.length<12||result.require_password_change!==true)throw Error('INVALID_RECEIPT');
   setResetReceipt(result);form.reset();
  }catch{setResetBlocked(true);setError('Réinitialisation non confirmée. Conservez la référence et ne relancez pas sans contrôle administrateur.')}
  finally{lock.current=false;setBusy(false)}
 }
 async function reconcile(){
  if(!app||lock.current)return;
  const id=lookup.trim().toLowerCase();
  if(!referencePattern.test(id)){setError('Saisissez une référence de création complète.');return;}
  lock.current=true;setBusy(true);setError('');setMessage('');
  try{
   const result=app==='loyable'?await api.loyableOwnerStatus(token,id).then((r:any)=>({status:r.state})):await api.clientProvision(token,{action:'status',app,request_id:id});
   if(result.status==='complete'||result.status==='onboarding_required'){
    setMessage('Création confirmée. Aucun mot de passe déjà émis ne peut être récupéré ici.');
    if(pending[app]===id)setPending(previous=>({...previous,[app]:undefined}));
   }else if(result.status==='not_found'){
    setMessage('Aucune demande trouvée pour cette référence.');
   }else{
    setMessage('Demande enregistrée. Une vérification est nécessaire avant de poursuivre.');
   }
  }catch{setError('Le rapprochement est indisponible. Conservez la référence.');}
  finally{lock.current=false;setBusy(false);}
 }

 return <section aria-label="Création unifiée de comptes clients" aria-busy={busy||capabilities===null}>
  <h2>Création de comptes clients</h2>
  {error&&<p role="alert">{error}</p>}
  {message&&<p role="status">{message}</p>}
  {capabilities===null&&<p>Chargement des applications…</p>}
  {capabilities!==null&&<details><summary>Réinitialiser les accès client</summary><p>Conservez le compte et son organisation. Le nouveau mot de passe est remis une seule fois, après vérification native. Seuls les adaptateurs qualifiés sont ouverts.</p>{resetReceipt?<div role="status"><h3>Accès réémis</h3><p>Identifiant <strong>{resetReceipt.login_id}</strong></p><p>Mot de passe provisoire <strong>{resetReceipt.temporary_password}</strong></p><p>À remettre au client en privé. Personnalisation obligatoire à la première connexion.</p><button type="button" onClick={()=>setResetReceipt(null)}>Fermer le reçu de réinitialisation</button></div>:<form onSubmit={resetAccess}><fieldset disabled={busy||Boolean(receipt)||resetBlocked}><label>Solution<select value={resetApp} onChange={e=>setResetApp(e.target.value)}>{Object.entries(resetNames).map(([code,label])=><option key={code} value={code} disabled={!resetApps.includes(code)}>{label}{!resetApps.includes(code)?' — qualification requise':''}</option>)}</select></label>{!resetApps.includes(resetApp)&&<p>Réinitialisation non ouverte pour cette solution.</p>}<label>Identifiant client<input name="login_id" required autoComplete="off" maxLength={100}/></label><label>Motif<textarea name="reason" required minLength={15} maxLength={500}/></label><label><input type="checkbox" name="reset_identity_verified" required/> Identité du client vérifiée pour la réinitialisation</label><label><input type="checkbox" name="reset_customer_consent" required/> Demande de réinitialisation du client confirmée</label><button type="submit" disabled={!resetApps.includes(resetApp)}>Réinitialiser les accès</button></fieldset></form>}{resetReference&&<p>Référence de réinitialisation <strong>{resetReference}</strong></p>}</details>}
  {capabilities?.length===0&&!error&&<p>Aucune application n’est ouverte à la création depuis cet espace.</p>}
  {capabilities!==null&&<ul aria-label="Disponibilité des créations natives">{Object.entries(names).map(([code,name])=><li key={code}>{name} — {capabilities.some(entry=>entry.code===code)?'Ouverte à la création':blocked[code]==='NATIVE_NOT_READY'?'Non ouverte : prérequis natifs non confirmés':blocked[code]==='NOT_ENABLED_OR_CONFIGURED'?'Non ouverte : configuration serveur ou activation requise':'Non ouverte : raccordement ou qualification serveur requis'}</li>)}</ul>}
  {app&&capabilities&&<>
   <label>Application<select aria-label="Application" value={app} disabled={busy||Boolean(receipt)} onChange={event=>{
    const selected=event.target.value as AppCode;
    setApp(selected);setError('');setMessage('');setReference(pending[selected]??'');setLookup(pending[selected]??'');
   }}>{capabilities.map(({code})=><option key={code} value={code}>{names[code]}</option>)}</select></label>
   {receipt?<div role="status">
    <h3>Compte {names[app]} créé</h3>
    {receipt.status==='billing_only'&&<p>Première connexion obligatoire. Le compte éligible bénéficie de 72 heures gratuites à partir de son activation ; le paiement n’est requis qu’après cette période.</p>}
    {receipt.status==='staged'&&<p>Le compte est en attente de première connexion.</p>}
    {app==='loyable'&&<p>Le bailleur doit personnaliser son mot de passe et accepter les conditions à sa première connexion. Aucun abonnement n’est payé automatiquement.</p>}
    {receipt.login_id&&<p>Identifiant <strong>{receipt.login_id}</strong></p>}
    {receipt.temporary_password&&<p>Mot de passe provisoire <strong>{receipt.temporary_password}</strong></p>}
    {receipt.temporary_password&&<p>Remettez ces identifiants au client en privé avant de fermer cet écran.</p>}
    <button type="button" onClick={()=>setReceipt(null)}>Fermer le reçu</button>
   </div>:<form key={app} onSubmit={create}>
    <fieldset disabled={busy||Boolean(pending[app])||Boolean(resetReceipt)}>
     <legend>Renseignements du client</legend>
     {app==='loyable'&&<label>Nom du bailleur<input name="owner" minLength={1} maxLength={120} required/></label>}
     {(app==='naxa-services'||app==='bootik')&&<label>Nom du promoteur<input name="owner" minLength={2} maxLength={app==='naxa-services'?120:160} required/></label>}
     <label>Organisation<input name="organization" minLength={2} maxLength={160} required/></label>
     {app==='loyable'&&<label>Note de vérification (facultative, sans donnée sensible)<textarea name="note" maxLength={400}/></label>}
     {app!=='naxa-services'&&app!=='loyable'&&<label>Premier site<input name="site" minLength={2} maxLength={160} required/></label>}
     {app==='bootik'&&<>
      <label>Univers<select value={universe} onChange={event=>setUniverse(event.target.value as keyof typeof bootikProfiles)}><option value="retailer">Détaillant</option><option value="distributor">Distributeur</option></select></label>
      <label>Profil<select name="profile" key={universe}>{bootikProfiles[universe].map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></label>
      <label>Première activité<input name="activity" minLength={2} maxLength={160} required/></label>
     </>}
     {app==='grillad'&&<>
      <label>Téléphone international<input type="tel" name="phone" placeholder="+237…" pattern="[+][1-9][0-9]{7,14}" required/></label>
      {grilladAlias&&<p>Le compte reçoit un identifiant interne GrillaD.</p>}
      <label>Formule<select name="plan">{plans.map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></label>
      {operatorSetsPassword&&<>
       <label>Mot de passe initial<input name="initial_password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required/></label>
       <label>Confirmer le mot de passe<input name="confirm_password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required/></label>
      </>}
     </>}
     <label><input name="identity_verified" type="checkbox" required/> Identité vérifiée</label>
     <label><input name="customer_consent" type="checkbox" required/> Accord du client obtenu</label>
     <button type="submit">{busy?'Traitement en cours…':app==='loyable'?'Créer le compte bailleur':'Créer le compte client'}</button>
    </fieldset>
   </form>}
   {reference&&<p>Référence de création <strong>{reference}</strong></p>}
   {!receipt&&<details open={Boolean(pending[app])||undefined}>
    <summary>Vérifier une création précédente</summary>
    <label>Référence<input value={lookup} onChange={event=>setLookup(event.target.value)} maxLength={36} disabled={busy}/></label>
    <button type="button" onClick={()=>void reconcile()} disabled={busy}>Vérifier</button>
   </details>}
  </>}
 </section>;
}
