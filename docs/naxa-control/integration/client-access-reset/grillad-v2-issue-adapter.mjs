// Server-only candidate. The transport must call the private, authorized SQL contract.
// Intentionally not exported from the deployed Edge entrypoint.
import {createActivationV2} from './activation-v2.mjs';
import {initialLogin,canonicalPersonalLogin,ACTIVATION} from './identity-v2.mjs';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
export function createGrilladV2IssueAdapter({transport,key,crypto=globalThis.crypto}){
 if(typeof transport?.prepare!=='function'||typeof transport?.issueBound!=='function')throw Error('GR_V2_ISSUE_CONFIG');
 const adapter={
  async authorizeIssue(actor,request){
   const {requestId,familyName,native}=request??{};
   if(!uuid(actor?.id)||!uuid(actor?.session)||!uuid(requestId)||!uuid(native?.userId)||!uuid(native?.organizationId))return null;
   const nativeLogin='gr-'+requestId.replaceAll('-','').slice(0,20);
   if(native.nativeLogin!==nativeLogin)return null;
   let stem;try{stem=initialLogin('grillad',familyName).slice(3);}catch{return null;}
   const context={actor:actor.id,session:actor.session,requestId,userId:native.userId,organizationId:native.organizationId,nativeLogin,stem};
   const pending=await transport.prepare(context);
   if(!pending||pending.user_id!==context.userId||pending.provision_id!==requestId||pending.native_login!==nativeLogin||pending.organization_id!==context.organizationId||canonicalPersonalLogin('grillad',pending.identifier)!==pending.identifier||!pending.identifier||/^GR-[0-9A-F]{20}$/.test(pending.identifier))return null;
   return {identifier:pending.identifier,userId:context.userId,organizationId:context.organizationId,requestId,nativeLogin};
  }
 };
 const store={
  async issue({app,actor,pending,digest,ttl,attempts}){
   if(app!=='grillad'||ttl!==ACTIVATION.codeTtlSeconds||attempts!==ACTIVATION.attempts||!/^([a-f0-9]{64})$/.test(digest))return {ok:false};
   return {ok:await transport.issueBound({actor:actor.id,session:actor.session,requestId:pending.requestId,userId:pending.userId,organizationId:pending.organizationId,identifier:pending.identifier,digest})===true};
  }
 };
 const activation=createActivationV2({store,adapters:{grillad:adapter},key,crypto});
 return Object.freeze({issue:(actor,request)=>activation.issue({app:'grillad',actor,request})});
}
