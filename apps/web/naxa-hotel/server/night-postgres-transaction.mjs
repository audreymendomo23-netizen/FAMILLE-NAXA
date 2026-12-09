import {createBusinessPostgres} from '../../../../packages/core-web/src/operations/duo-business-postgres.mjs';
import {prepareNightClosure} from '../src/night-closure.mjs';
export async function closeNightPostgres({command,options}){
 return createBusinessPostgres(options).transaction(async store=>{
  const v=await store.bind('night.close',command);if(!v)return {status:'review_required',reason:'SCOPE_REQUIRED'};
  const prior=await store.prior();if(prior)return prior.actorId===v.actor.id&&prior.deviceId===v.actor.deviceId&&prior.operation==='night.close'&&prior.command.sessionId===command.sessionId&&prior.command.expectedVersion===command.expectedVersion?{status:'committed',replayed:true}:{status:'review_required',reason:'COMMAND_COLLISION'};
  const session=await store.record('night',command.sessionId);if(!session||session.organizationId!==command.organizationId||session.siteId!==command.siteId||v.context.registerVersion!==command.expectedVersion)return {status:'review_required',reason:'REGISTER_SCOPE'};
  const d=prepareNightClosure({...v.context,session,actor:v.actor,expectedVersion:command.expectedVersion});if(d.status!=='ready_for_atomic_daily_closure')return d;
  await store.update('night',{...session,state:'closed',version:session.version+1,closedAt:d.at},command.expectedVersion);await store.commit({version:session.version+1});await store.effect('audit','night',d);await store.effect('closure','night',d);return {status:'committed',replayed:false};
 });
}
