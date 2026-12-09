// Reuse the central activation engine; trusted native/SQL adapters required, no HTTP deployment.
import {createActivationV2} from './activation-v2.mjs';
import {initialLogin,canonicalPersonalLogin} from './identity-v2.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const validAlias=v=>typeof v==='string'&&canonicalPersonalLogin('kiosko',v)===v&&!/^KS-[A-F0-9]{20,32}$/.test(v);
export function createKioskoIdentityRuntime({transport,store,provider,passwordAllowed,allowAttempt,key,crypto=globalThis.crypto}){
 if(!['prepare','verifyIssuer'].every(k=>typeof transport?.[k]==='function')||!['issue','exchange','reserve','finish','uncertain'].every(k=>typeof store?.[k]==='function')||typeof provider?.rotateAndVerify!=='function'||typeof passwordAllowed!=='function'||typeof allowAttempt!=='function')throw Error('KIOSKO_IDENTITY_CONFIG');
 const engine={
  async authorizeIssue(actor,request){
   if(!uuid(actor?.id)||!uuid(actor?.session)||!uuid(request?.requestId)||typeof request.familyName!=='string')return null;
   if(await transport.verifyIssuer({actor:actor.id,session:actor.session,requestId:request.requestId})!==true)return null;
   let stem;try{stem=initialLogin('kiosko',request.familyName).slice(3)}catch{return null}
   // Only independently resolved, preprovisioned native account. No caller-supplied user or org.
   const p=await transport.prepare({app:'kiosko',actor:actor.id,session:actor.session,requestId:request.requestId,stem});
   if(p?.app!=='kiosko'||p.provision_id!==request.requestId||p.activation_state!=='pending'||!uuid(p.user_id)||!uuid(p.organization_id)||!validAlias(p.identifier))return null;
   return {identifier:p.identifier,userId:p.user_id,organizationId:p.organization_id,requestId:request.requestId,issuer:actor.id,issuerSession:actor.session};
  },
  allowAttempt,passwordAllowed,
  async rotateAndVerify(reserved,password){
   if(!uuid(reserved.operation)||!uuid(reserved.userId)||!uuid(reserved.organizationId)||reserved.app!=='kiosko'||!validAlias(reserved.identifier))throw Error('INVALID_RESERVATION');
   const proof=await provider.rotateAndVerify(reserved,password);
   if(proof?.verified!==true||proof.operation!==reserved.operation||proof.userId!==reserved.userId||proof.organizationId!==reserved.organizationId||proof.app!=='kiosko'||proof.identifier!==reserved.identifier)throw Error('NATIVE_PROOF_REQUIRED');
   return proof;
  }
 };
 const runtime=createActivationV2({store,adapters:{kiosko:engine},key,crypto});
 return Object.freeze({issue:(actor,request)=>runtime.issue({app:'kiosko',actor,request}),begin:(identifier,code,rateContext)=>runtime.begin({app:'kiosko',identifier,code,rateContext}),complete:(ticket,fields)=>runtime.complete({app:'kiosko',ticket,fields})});
}
