// Server-only candidate. Transport, trusted rate context and provider must be supplied
// by a qualified server gateway. No public RPC or hosted activation is enabled here.
import {createActivationV2} from './activation-v2.mjs';
import {createGrilladV2NativeRotation} from './grillad-v2-native-rotation.mjs';
import {createGrilladV2IssueAdapter} from './grillad-v2-issue-adapter.mjs';
import {ACTIVATION} from './identity-v2.mjs';
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function createGrilladV2Lifecycle({transport,provider,passwordAllowed,allowAttempt,key,crypto=globalThis.crypto}){
 for(const fn of ['prepare','issueBound','exchange','reserve','rotationContext','finishVerified','review']){
  if(typeof transport?.[fn]!=='function')throw Error('GR_V2_TRANSPORT_CONFIG');
 }
 if(typeof allowAttempt!=='function')throw Error('GR_V2_RATE_CONFIG');
 const issuer=createGrilladV2IssueAdapter({transport,key,crypto});
 const native=createGrilladV2NativeRotation({store:transport,provider,passwordAllowed});
 const activation=createActivationV2({key,crypto,adapters:{grillad:{
  ...native,
  allowAttempt:async(context,login)=>await allowAttempt(context,login)===true
 }},store:{
  async exchange({app,identifier,codeDigest,ticketDigest,ttl}){
   if(app!=='grillad'||ttl!==ACTIVATION.sessionTtlSeconds||!digest(codeDigest)||!digest(ticketDigest))return {ok:false};
   return {ok:await transport.exchange({identifier,codeDigest,ticketDigest})===true};
  },
  async reserve({app,ticketDigest,identifier}){
   if(app!=='grillad'||!digest(ticketDigest))return null;
   return transport.reserve({ticketDigest,identifier});
  },
  async finish({app,reserved,proof}){
   if(app!=='grillad'||proof?.verified!==true||proof.operation!==reserved.operation)return false;
   return await transport.finishVerified(reserved.operation)===true;
  },
  async uncertain({app,reserved}){
   if(app==='grillad')await transport.review(reserved.operation);
  }
 }});
 return Object.freeze({
  issue:issuer.issue,
  begin:({identifier,code,rateContext})=>activation.begin({app:'grillad',identifier,code,rateContext}),
  complete:({ticket,fields})=>activation.complete({app:'grillad',ticket,fields})
 });
}
