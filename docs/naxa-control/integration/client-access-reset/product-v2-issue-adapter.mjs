// Candidate only: product-specific native transports remain disabled until qualified.
// BOOTIK's native account is not assumed to be the central Supabase Auth user.
import {createActivationV2} from './activation-v2.mjs';
import {initialLogin,canonicalPersonalLogin,ACTIVATION} from './identity-v2.mjs';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const contracts=Object.freeze({
 bootik:{native:(r,n)=>n==='bk-'+r.replaceAll('-',''),reserved:/^BK-[A-F0-9]{32}$/,status:'onboarding_required'},
 zipple:{native:(r,n)=>n==='zp-'+r.replaceAll('-',''),reserved:/^ZP-[A-F0-9]{32}$/,status:'staged'},
 'naxa-services':{native:(_r,n)=>typeof n==='string'&&/^NS-[A-F0-9]{12}$/.test(n),reserved:/^NS-[A-F0-9]{12}$/,status:'onboarding_required'}
});
export function createProductV2IssueAdapter({app,transport,key,crypto=globalThis.crypto}){
 if(!Object.hasOwn(contracts,app)||typeof transport?.prepare!=='function'||typeof transport?.issueBound!=='function')throw Error('PRODUCT_V2_CONFIG');
 const contract=contracts[app];
 const engine={
  async authorizeIssue(actor,request){
   const {requestId,familyName,native}=request??{};
   if(![actor?.id,actor?.session,requestId,native?.userId,native?.organizationId].every(uuid)||!contract.native(requestId,native.nativeLogin))return null;
   let stem;try{stem=initialLogin(app,familyName).slice(3);}catch{return null;}
   const context={app,actor:actor.id,session:actor.session,requestId,centralUserId:native.userId,organizationId:native.organizationId,nativeLogin:native.nativeLogin,stem};
   // Transport must independently read and verify the completed native provision and
   // pending first-use state, not echo the incoming context.
   const p=await transport.prepare(context);
   if(!p||p.app!==app||p.status!==contract.status||p.activation_state!=='pending'||p.central_user_id!==context.centralUserId||p.provision_id!==requestId||p.organization_id!==context.organizationId||p.native_login!==context.nativeLogin||!uuid(p.native_account_id)||!p.identifier||canonicalPersonalLogin(app,p.identifier)!==p.identifier||contract.reserved.test(p.identifier))return null;
   return {identifier:p.identifier,...context,nativeAccountId:p.native_account_id};
  }
 };
 const store={
  async issue({app:scope,actor,pending,digest:mac,ttl,attempts}){
   if(scope!==app||actor.id!==pending.actor||actor.session!==pending.session||ttl!==ACTIVATION.codeTtlSeconds||attempts!==ACTIVATION.attempts||!digest(mac))return {ok:false};
   const {stem,...bound}=pending;
   // Native transport must revalidate all bindings atomically when storing the digest.
   return {ok:await transport.issueBound({...bound,digest:mac})===true};
  }
 };
 const activation=createActivationV2({store,adapters:{[app]:engine},key,crypto});
 return Object.freeze({issue:(actor,request)=>activation.issue({app,actor,request})});
}
