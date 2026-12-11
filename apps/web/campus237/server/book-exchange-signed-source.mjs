import {createPublicKey,verify} from 'node:crypto';
import {createBookSourceSync} from './book-exchange-source-sync.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const reject=reason=>({status:'rejected',reason});
// Trusted key registry: configuration managed independently of the incoming document.
// No HTTP endpoint, no keys embedded in an app, no implicit production access.
export function createSignedBookSourceImporter({pool,resolveKey,authorizeSchool,clock=Date.now}={}){
 if(typeof pool?.connect!=='function'||typeof resolveKey!=='function'||typeof authorizeSchool!=='function')throw Error('SIGNED_SOURCE_CONFIGURATION');
 return {async import({schoolId,sourceRef,keyId,payload,signature}={}){
  if(![schoolId,sourceRef,keyId].every(id)||typeof payload!=='string'||Buffer.byteLength(payload)>4000000||typeof signature!=='string'||signature.length!==88)return reject('SIGNED_SOURCE_FORMAT');
  let doc,sig;try{doc=JSON.parse(payload);sig=Buffer.from(signature,'base64');if(sig.length!==64||sig.toString('base64')!==signature)return reject('SIGNED_SOURCE_FORMAT')}catch{return reject('SIGNED_SOURCE_FORMAT')}
  const now=clock();
  if(doc?.purpose!=='campus237.books.approved-source.v1'||doc.schoolId!==schoolId||doc.sourceRef!==sourceRef||doc.keyId!==keyId||!id(doc.organizationId)||!Number.isSafeInteger(doc.issuedAt)||!Number.isSafeInteger(doc.expiresAt)||doc.issuedAt>now||doc.expiresAt<=now||doc.expiresAt-doc.issuedAt>86400000||doc.expiresAt<=doc.issuedAt||doc.snapshot?.school?.schoolId!==schoolId||doc.snapshot.school.organizationId!==doc.organizationId||doc.snapshot.sourceRef!==sourceRef||doc.snapshot.complete!==true)return reject('SIGNED_SOURCE_SCOPE');
  const checked=async(db)=>{
   const key=await resolveKey(db,{keyId,schoolId,sourceRef});
   if(key?.active!==true||key.schoolId!==schoolId||key.sourceRef!==sourceRef||key.organizationId!==doc.organizationId||!Number.isSafeInteger(key.expiresAt)||key.expiresAt<=clock()||doc.expiresAt<=clock())return null;
   try{const pk=createPublicKey(key.publicKey);if(pk.asymmetricKeyType!=='ed25519'||!verify(null,Buffer.from(payload),pk,sig))return null}catch{return null}
   const auth=await authorizeSchool(db,{schoolId,sourceRef,organizationId:doc.organizationId,keyId});
   if(auth?.verified!==true||auth.schoolId!==schoolId||auth.organizationId!==doc.organizationId||auth.sourceRef!==sourceRef||!Number.isSafeInteger(auth.expiresAt)||auth.expiresAt<=clock())return null;
   return {...auth,expiresAt:Math.min(auth.expiresAt,key.expiresAt,doc.expiresAt)};
  };
  const sync=createBookSourceSync({pool,clock,authorize:checked,readApprovedSnapshot:async()=>({...doc.snapshot,verified:true})});
  return sync.sync({schoolId,sourceRef});
 }};
}
