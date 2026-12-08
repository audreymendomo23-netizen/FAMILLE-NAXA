// Actual server transport module. No network route registered and no credentials in source.
import {createGrilladV2Lifecycle} from '../../../docs/naxa-control/integration/client-access-reset/grillad-v2-lifecycle.mjs';
import {createGrilladV2HttpGateway} from '../../../docs/naxa-control/integration/client-access-reset/grillad-v2-http-gateway.mjs';
import {createGrilladV2SourceLimiter} from '../../../docs/naxa-control/integration/client-access-reset/grillad-v2-source-limiter.mjs';
export function createGrilladActivationSqlTransport({query}){
 if(typeof query!=='function')throw Error('V2_ACTIVATION_SQL_CONFIG');
 async function value(statement,args){const rows=await query(statement,args);return rows.length===1?rows[0].value:null;}
 return Object.freeze({
  exchange:async x=>await value('select naxa_control_private.activation_v2_exchange($1::text,$2::text,$3::text) as value',[x.identifier,x.codeDigest,x.ticketDigest])===true,
  reserve:x=>value('select naxa_control_private.activation_v2_reserve($1::text,$2::text) as value',[x.ticketDigest,x.identifier]),
  rotationContext:(operation,user,request)=>value('select naxa_control_private.gr_v2_rotation_context($1::uuid,$2::uuid,$3::uuid) as value',[operation,user,request]),
  finishVerified:async op=>await value('select naxa_control_private.gr_v2_finish_verified($1::uuid) as value',[op])===true,
  review:async op=>await value('select naxa_control_private.activation_v2_review($1::uuid) as value',[op])===true,
  takeSource:async x=>x.app==='grillad'&&await value('select naxa_control_private.gr_v2_take_source($1::text) as value',[x.digest])===true
 });
}
export function createGrilladActivationRuntime({query,provider,key,passwordAllowed,resolveTrustedContext,resolveTrustedSource,origins,crypto=globalThis.crypto}){
 const transport=createGrilladActivationSqlTransport({query});
 const limiter=createGrilladV2SourceLimiter({transport,key,resolveTrustedSource,crypto});
 // This worker must never issue credentials. Its SQL role cannot execute issuer functions.
 const lifecycle=createGrilladV2Lifecycle({transport:{...transport,prepare:async()=>null,issueBound:async()=>false},provider,passwordAllowed,allowAttempt:limiter,key,crypto});
 return createGrilladV2HttpGateway({lifecycle,resolveTrustedContext,allowCompletion:limiter,origins});
}
