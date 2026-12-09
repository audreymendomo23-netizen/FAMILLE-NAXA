import {commandEnvelope} from './duo-command-contract.mjs';
// Server-side only. No concrete DB adapter or endpoint supplied.
export async function executeCommandCore({command,session,now,repository,handlers}={},validate){
 const rejected=reason=>({status:'rejected',reason});
 if(typeof validate!=='function'||!repository||typeof repository.transaction!=='function'||!handlers)return rejected('ADAPTER_REQUIRED');
 const gate=validate({command,session,now});if(gate.status!=='eligible_for_transaction')return gate;
 if(!Object.hasOwn(handlers,command.action)||typeof handlers[command.action]!=='function')return rejected('HANDLER_REQUIRED');
 // Adapter contract: serializable or locks for command identity and aggregate; rollback on throw.
 return repository.transaction(async tx=>{
  // Revalidate authoritative session after transaction begins; never trust client session.
  const fresh=await tx.authorize(gate.actor,command);
  const inside=validate({command,session:fresh,now});if(inside.status!=='eligible_for_transaction'||inside.actor.userId!==gate.actor.userId||inside.actor.deviceId!==gate.actor.deviceId)return rejected('NOT_AUTHORIZED');
  const scope={appId:command.appId,organizationId:command.organizationId,siteId:command.siteId,commandId:command.commandId};
  const previous=await tx.lockCommand(scope);
  if(previous){
   if(previous.actorId!==gate.actor.userId||previous.deviceId!==gate.actor.deviceId||previous.action!==command.action||previous.aggregateId!==command.aggregateId||previous.expectedVersion!==command.expectedVersion)return rejected('COMMAND_ID_COLLISION');
   return {status:'committed',commandId:command.commandId,version:previous.version,replayed:true};
  }
  const current=await tx.lockAggregate(command);
  if(!current||current.id!==command.aggregateId||current.appId!==command.appId||current.organizationId!==command.organizationId||current.siteId!==command.siteId||current.version!==command.expectedVersion)return {status:'conflict',commandId:command.commandId};
  // A server-owned command intent must be loaded and authorized by the selected handler.
  const result=await handlers[command.action]({tx,current,command,actor:inside.actor,session:fresh});
  if(!result||result.status!=='ready_for_server_transaction')return rejected('BUSINESS_REVIEW');
  const version=command.expectedVersion+1;
  await tx.commitTransition({scope,command,actor:inside.actor,result,version});
  return {status:'committed',commandId:command.commandId,version,replayed:false};
 });
}
export const executeCommand=input=>executeCommandCore(input,commandEnvelope);
