import {receptionDecision} from '../src/reception-decision.mjs';
import {folioBalance} from '../src/folio-balance.mjs';
import {prepareRoomTransition} from '../src/room-operations.mjs';
// Server adapter must lock stay/room/ledger/key, enforce identity and commit pair plus audit atomically.
export async function receptionTransactionCore({command,repository}={},deps){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!command||!['id','organizationId','siteId','stayId','roomId'].every(k=>id(command[k]))||!['checkin','checkout'].includes(command.action)||!['expectedVersion','roomVersion'].every(k=>Number.isSafeInteger(command[k])&&command[k]>=0&&command[k]<Number.MAX_SAFE_INTEGER)||typeof repository?.transaction!=='function')return fail('INVALID_COMMAND');
 return repository.transaction(async tx=>{
  const ctx=await tx.lockAuthorizedReceptionContext(command);
  if(!ctx||ctx.authorized!==true||!ctx.actor||!id(ctx.actor.id)||!id(ctx.actor.deviceId)||!ctx.stay||!ctx.room||ctx.stay.id!==command.stayId||ctx.room.id!==command.roomId||!['organizationId','siteId'].every(k=>ctx.actor[k]===command[k]&&ctx.stay[k]===command[k]&&ctx.room[k]===command[k]))return fail('SCOPE_REQUIRED');
  const prior=await tx.findCommittedReception(command);
  if(prior){if(!['id','organizationId','siteId','stayId','roomId','action','expectedVersion','roomVersion'].every(k=>prior.command?.[k]===command[k])||prior.actorId!==ctx.actor.id||prior.deviceId!==ctx.actor.deviceId)return fail('COMMAND_COLLISION');return {status:'committed',stayVersion:command.expectedVersion+1,roomVersion:command.roomVersion+1,replayed:true}}
  let folio=null,deposit=null;
  if(command.action==='checkout'){
   if(ctx.ledgerComplete!==true||!Array.isArray(ctx.entries)||ctx.entries.some(e=>e?.status!=='confirmed'))return fail('LEDGER_NOT_SETTLED');
   const b=deps.folioBalance({stay:ctx.stay,entries:ctx.entries});
   if(b.status!=='calculated'||b.credit!==0||b.depositOutstanding!==0)return fail('FOLIO_OR_DEPOSIT_REVIEW');
   folio={stayId:ctx.stay.id,organizationId:command.organizationId,siteId:command.siteId,status:'verified',balanceXaf:b.balance};
   deposit={...folio,status:'settled'};
  }
  const event={id:command.id,action:command.action,expectedVersion:command.expectedVersion,roomVersion:command.roomVersion,debtApproved:ctx.debtApproval?.verified===true&&ctx.debtApproval.stayId===command.stayId&&ctx.debtApproval.amountXaf===folio?.balanceXaf,debtRef:ctx.debtApproval?.ref};
  const decision=deps.receptionDecision({stay:ctx.stay,room:ctx.room,actor:ctx.actor,event,folio,deposit,key:ctx.key});
  if(decision.status!=='ready_for_atomic_server_transaction')return decision;
  const roomChange=deps.prepareRoomTransition({room:ctx.room,action:command.action,actor:ctx.actor,stay:{...ctx.stay,status:command.action==='checkout'?'checkout_authorized':ctx.stay.status},expectedVersion:command.roomVersion});
  if(roomChange.status!=='ready_for_server_transaction'||roomChange.to!==decision.roomTo)return fail('ROOM_RULE_CONTRADICTION');
  const saved=await tx.commitReceptionPair({command,actor:ctx.actor,decision,stay:{...ctx.stay,status:decision.stayTo,version:command.expectedVersion+1},room:{...ctx.room,status:decision.roomTo,version:command.roomVersion+1}});
  if(!saved||saved.stayVersion!==command.expectedVersion+1||saved.roomVersion!==command.roomVersion+1)throw Error('PAIR_COMMIT_REQUIRED');
  return {status:'committed',stayVersion:saved.stayVersion,roomVersion:saved.roomVersion,replayed:false};
 });
}
export const executeReception=input=>receptionTransactionCore(input,{receptionDecision,folioBalance,prepareRoomTransition});
