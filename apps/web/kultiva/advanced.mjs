// Pure policy candidates; no backend privileges, model inference or network effects.
const int=x=>Number.isSafeInteger(x)&&x>=0;
export function physicalScenario(kind,p={}){
 if(kind==='germination'){
  if(!int(p.seeds)||!int(p.germinated)||p.seeds===0||p.germinated>p.seeds)throw Error('INVALID_GERMINATION');
  return {kind,rateBp:Number(BigInt(p.germinated)*10000n/BigInt(p.seeds)),mode:'arithmetic_hypothesis',forecast:false};
 }
 if(kind==='water_balance'){
  if(![p.initialMl,p.addedMl,p.removedMl].every(int))throw Error('INVALID_WATER');
  const v=BigInt(p.initialMl)+BigInt(p.addedMl)-BigInt(p.removedMl);
  if(v<0n||v>BigInt(Number.MAX_SAFE_INTEGER))throw Error('INVALID_WATER');
  return {kind,remainingMl:Number(v),mode:'arithmetic_hypothesis',forecast:false};
 }
 throw Error('UNSUPPORTED_MODEL');
}
export function photoAdmission(p={}){
 if(!['image/jpeg','image/png','image/webp'].includes(p.mime)||!int(p.bytes)||p.bytes<1||p.bytes>8*1024*1024||!int(p.width)||!int(p.height)||p.width<320||p.height<320||p.width>12000||p.height>12000)return {status:'retake',diagnosis:null};
 return {status:'model_unavailable',diagnosis:null,reason:'Aucun modèle validé installé; demander un avis qualifié.'};
}
// Candidate for trusted server integration, NEVER a client authorization proof.
// All arguments must come from authoritative authenticated server reads.
export function expertReadPolicy({actor,expert,grant,subject,now}={}){
 if(!actor||!expert||!grant||!subject||!Number.isFinite(now)||!actor.userId||expert.userId!==actor.userId||expert.status!=='verified'||grant.expertId!==expert.id||grant.status!=='active'||grant.caseId!==subject.id||grant.organizationId!==subject.organizationId||!subject.organizationId||!Number.isFinite(grant.expiresAt)||grant.expiresAt<=now||!Array.isArray(grant.fields)||!grant.fields.length||grant.fields.some(x=>!['subject','observations'].includes(x)))return {allowed:false};
 return {allowed:true,fields:[...new Set(grant.fields)]}; // policy candidate, not actual RLS
}
export function treatmentGate({source,reviewed,localRegistration,crop,diagnosis,expertConfirmed}={}){
 return {action:'review_required',prescription:null,reason:reviewed===true&&expertConfirmed===true&&typeof source==='string'&&source.startsWith('https://')&&localRegistration&&crop&&diagnosis?'Dossier à vérifier par un professionnel; aucune prescription automatique':'Informations ou validation manquantes'};
}
