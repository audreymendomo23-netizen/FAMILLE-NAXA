// Isolated backend composition. Deploy only after bridge SQL and clients qualify together.
import {createActivationV2} from './activation-v2.mjs';
import {initialLogin,canonicalPersonalLogin} from './identity-v2.mjs';
import {createLoyableNativeRotation} from './loyable-native-rotation.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createLoyableV2Bridge({rpc,url,anon,service,key,passwordAllowed,allowAttempt,fetcher=fetch}){
 if(typeof rpc!=='function'||typeof allowAttempt!=='function'||typeof passwordAllowed!=='function')throw Error('LOYABLE_V2_CONFIG');
 const store={
  async issue({actor,pending,digest}){return {ok:await rpc('ly_v2_central_issue',{p_actor:actor.id,p_session:actor.session,p_request:pending.account_id,p_identifier:pending.identifier,p_digest:digest})===true}},
  async exchange({identifier,codeDigest,ticketDigest}){return {ok:await rpc('ly_v2_exchange',{p_identifier:identifier,p_code:codeDigest,p_ticket:ticketDigest})===true}},
  reserve:({ticketDigest,identifier})=>rpc('ly_v2_reserve',{p_ticket:ticketDigest,p_identifier:identifier}),
  rotationContext:(operation,account)=>rpc('ly_v2_rotation_context',{p_operation:operation,p_account:account}),
  async finish({reserved}){return await rpc('ly_v2_finish',{p_operation:reserved.operation})===true},
  uncertain:({reserved})=>rpc('ly_v2_review',{p_operation:reserved.operation})
 };
 const rotation=createLoyableNativeRotation({store,url,anon,service,fetcher,passwordAllowed});
 const activation=createActivationV2({store,key,adapters:{loyable:{...rotation,passwordAllowed,allowAttempt,
  async authorizeIssue(actor,request){
   if(!uuid.test(actor?.id??'')||!uuid.test(actor?.session??'')||!uuid.test(request?.id??''))return null;
   const base=initialLogin('loyable',request.familyName);
   const identifier=await rpc('ly_v2_central_allocate',{p_actor:actor.id,p_session:actor.session,p_request:request.id,p_base:base});
   return canonicalPersonalLogin('loyable',identifier)?{identifier,account_id:request.id}:null;
  }
 }}});
 return {
  async issue(actor,request){return activation.issue({app:'loyable',actor,request})},
  async begin(fields,rateContext){return activation.begin({app:'loyable',identifier:fields.identifier,code:fields.code,rateContext})},
  async complete(ticket,fields,rateContext){if(await allowAttempt(rateContext,'activation-complete')!==true)return {ok:false,error:'ACTIVATION_DENIED'};return activation.complete({app:'loyable',ticket,fields})},
  async resolve(identifier){const login=canonicalPersonalLogin('loyable',identifier);if(!login)return null;const account=await rpc('ly_v2_gateway_resolve',{p_identifier:login});return uuid.test(account??'')?account:null}
 };
}
