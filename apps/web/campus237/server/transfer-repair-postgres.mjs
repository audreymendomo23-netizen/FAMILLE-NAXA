import {createBusinessPostgres} from '../../../../packages/core-web/src/operations/duo-business-postgres.mjs';
import {transferRepair} from '../src/transfer-repair.mjs';
export async function repairTransferPostgres({command,options}){
 return createBusinessPostgres(options).transaction(async store=>{
  const v=await store.bind('transfer.repair',command);if(!v)return {status:'rejected',reason:'SCOPE_REQUIRED'};
  const prior=await store.prior();if(prior)return prior.actorId===v.actor.id&&prior.deviceId===v.actor.deviceId&&prior.operation==='transfer.repair'&&prior.command.transferId===command.transferId&&prior.command.expectedVersion===command.expectedVersion?{status:'committed',replayed:true}:{status:'rejected',reason:'COMMAND_COLLISION'};
  const transfer=await store.record('transfer',command.transferId);if(!transfer||transfer.originSchoolId!==command.schoolId)return {status:'rejected',reason:'TRANSFER_SCOPE'};
  const d=transferRepair({transfer,actor:v.actor,event:{id:command.id,expectedVersion:command.expectedVersion,action:'repair_returned',at:v.context.at},proof:v.context.proof});if(d.status!=='ready_for_server_transaction')return d;
  await store.update('transfer',{...transfer,state:d.to,manifestRef:d.manifestRef,version:transfer.version+1,consentRef:null,requiresFreshParentConsent:true},command.expectedVersion);await store.commit({version:transfer.version+1});await store.effect('transfer','revision',d);await store.effect('audit','transfer',d);return {status:'committed',replayed:false};
 });
}
