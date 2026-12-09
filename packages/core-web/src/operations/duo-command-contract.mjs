// Candidate command envelope: no client-supplied proof, no payload, no secrets.
export function commandEnvelope({command,session,now}={}){
 const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
 const fail=reason=>({status:'rejected',reason});
 // Client envelope has references only. Identity/role/proofs must never come from the payload.
 const keys=['action','aggregateId','appId','commandId','expectedVersion','organizationId','siteId'];
 const actions={'naxa-hotel':['linen.transfer','room.transition'],'campus237':['teacher.transition','library.return']};
 if(!command||Object.keys(command).sort().join(',')!==keys.join(',')||!Object.hasOwn(actions,command.appId)||!actions[command.appId].includes(command.action)||!['aggregateId','commandId','organizationId','siteId'].every(k=>uuid(command[k]))||!Number.isSafeInteger(command.expectedVersion)||command.expectedVersion<0||command.expectedVersion>=Number.MAX_SAFE_INTEGER)return fail('INVALID_COMMAND');
 if(!session||session.status!=='active'||session.deviceActive!==true||session.appId!==command.appId||session.organizationId!==command.organizationId||!uuid(session.userId)||!uuid(session.deviceId)||!Array.isArray(session.siteIds)||!session.siteIds.includes(command.siteId)||!Array.isArray(session.permissions)||!session.permissions.includes(command.action)||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(session.expiresAt)||session.expiresAt<=now)return fail('NOT_AUTHORIZED');
 return {status:'eligible_for_transaction',command:{...command},actor:{userId:session.userId,deviceId:session.deviceId}};
}
export function reconcileOutbox({entry,ack,session}={}){
 const fail=reason=>({status:'retained',reason});
 if(!entry||!entry.command||!['pending','retry','conflict'].includes(entry.status)||!session||session.status!=='active'||entry.ownerId!==session.userId||entry.command.appId!==session.appId||entry.command.organizationId!==session.organizationId||!Array.isArray(session.siteIds)||!session.siteIds.includes(entry.command.siteId))return fail('SCOPE_MISMATCH');
 if(!ack||ack.commandId!==entry.command.commandId)return fail('ACK_MISMATCH');
 if(ack.status==='committed'&&Number.isSafeInteger(ack.version)&&ack.version===entry.command.expectedVersion+1)return {status:'acknowledged',commandId:ack.commandId,version:ack.version,removeFromQueue:true};
 if(ack.status==='conflict')return {status:'conflict',commandId:ack.commandId,removeFromQueue:false};
 if(ack.status==='rejected')return {status:'review_required',commandId:ack.commandId,removeFromQueue:false};
 return {status:'retry',commandId:entry.command.commandId,removeFromQueue:false};
}
