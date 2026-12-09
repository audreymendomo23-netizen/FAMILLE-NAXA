// Server-only adapter. The repository must load verified intents under locks.
export function bindDomainHandler({appId,action,kind,run}={}){
 if(typeof run!=='function')throw Error('DOMAIN_ENGINE_REQUIRED');
 const fail=reason=>({status:'rejected',reason});
 return async function handle({tx,current,command,actor}={}){
  if(!tx||typeof tx.loadVerifiedIntent!=='function'||!current||!command||!actor||command.appId!==appId||command.action!==action||current.kind!==kind||current.id!==command.aggregateId||current.version!==command.expectedVersion||!['appId','organizationId','siteId'].every(k=>current[k]===command[k]))return fail('DOMAIN_SCOPE');
  // Must be read/locked inside the same transaction. An intent is immutable and tied to the command,
  // actor, device and aggregate version. No client request body is passed to an engine.
  const intent=await tx.loadVerifiedIntent(command,actor);
  if(!intent||intent.status!=='verified'||intent.actorId!==actor.userId||intent.deviceId!==actor.deviceId||!['commandId','appId','organizationId','siteId','aggregateId','action','expectedVersion'].every(k=>intent[k]===command[k])||typeof intent.role!=='string'||!intent.data||typeof intent.data!=='object')return fail('INTENT_REQUIRED');
  return run({current,command,actor,role:intent.role,data:intent.data});
 };
}
