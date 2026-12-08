// Private candidate only. The caller supplies a privileged, parameterized database transport.
export function createNsV2IssueTransport({callPrivate}){
 if(typeof callPrivate!=='function')throw Error('NS_V2_TRANSPORT_CONFIG');
 return Object.freeze({
  async prepare(x){
   if(x?.app!=='naxa-services')return null;
   return await callPrivate('ns_v2_prepare',[x.actor,x.session,x.requestId,x.centralUserId,x.organizationId,x.nativeLogin,x.stem]);
  },
  async issueBound(x){
   if(x?.app!=='naxa-services')return false;
   return await callPrivate('ns_v2_issue_bound',[x.actor,x.session,x.requestId,x.centralUserId,x.organizationId,x.nativeLogin,x.nativeAccountId,x.identifier,x.digest])===true;
  }
 });
}

import {createActivationV2} from './activation-v2.mjs';
import {ACTIVATION} from './identity-v2.mjs';
export function createNsV2BeginAdapter({callPrivate,allowAttempt,key,crypto=globalThis.crypto}){
 if(typeof callPrivate!=='function'||typeof allowAttempt!=='function')throw Error('NS_V2_BEGIN_CONFIG');
 const activation=createActivationV2({key,crypto,adapters:{'naxa-services':{allowAttempt}},store:{
  async exchange({app,identifier,codeDigest,ticketDigest,ttl}){
   if(app!=='naxa-services'||ttl!==ACTIVATION.sessionTtlSeconds)return {ok:false};
   return {ok:await callPrivate('ns_v2_exchange',[identifier,codeDigest,ticketDigest])===true};
  }
 }});
 return Object.freeze({begin:({identifier,code,rateContext})=>activation.begin({app:'naxa-services',identifier,code,rateContext})});
}
