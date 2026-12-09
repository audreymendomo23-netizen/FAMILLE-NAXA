// H3: atomic stay and room candidate; no persisted mutation; debt only with manager approval.
export function receptionDecision({stay,room,actor,event,folio,key,deposit}={}){
 const fail=reason=>({status:'rejected',reason}),id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 if(!stay||!room||!actor||!event||!['id','organizationId','siteId','roomId'].every(k=>id(stay[k]))||room.id!==stay.roomId||!['organizationId','siteId'].every(k=>room[k]===stay[k]&&actor[k]===stay[k])||!['reception','manager'].includes(actor.role)||!id(actor.id)||!id(event.id)||!Number.isSafeInteger(stay.version)||stay.version<0||!Number.isSafeInteger(room.version)||room.version<0||event.expectedVersion!==stay.version||event.roomVersion!==room.version)return fail('SCOPE_OR_VERSION');
 if(event.action==='checkin'){
 if(stay.status!=='confirmed'||!['vacant_clean','inspected'].includes(room.status)||stay.tariffConfirmed!==true||stay.registrationVerified!==true||!id(stay.customerRef))return fail('CHECKIN_NOT_READY');
 return {status:'ready_for_atomic_server_transaction',stayId:stay.id,roomId:room.id,stayTo:'open',roomTo:'occupied',eventId:event.id,actorId:actor.id,expectedVersion:stay.version,roomVersion:room.version};
 }
 if(event.action!=='checkout'||stay.status!=='open'||!['occupied','departure_due'].includes(room.status))return fail('INVALID_TRANSITION');
 const scoped=x=>x&&x.stayId===stay.id&&x.organizationId===stay.organizationId&&x.siteId===stay.siteId;
 if(!scoped(folio)||folio.status!=='verified'||!Number.isSafeInteger(folio.balanceXaf)||folio.balanceXaf<0||!scoped(key)||!['returned','revoked','not_issued'].includes(key.status)||!scoped(deposit)||!['settled','not_required'].includes(deposit.status))return fail('CHECKOUT_NOT_READY');
 if(folio.balanceXaf>0&&(actor.role!=='manager'||event.debtApproved!==true||!id(event.debtRef)))return fail('OUTSTANDING_BALANCE');
 return {status:'ready_for_atomic_server_transaction',stayId:stay.id,roomId:room.id,stayTo:'closed',roomTo:'vacant_dirty',eventId:event.id,actorId:actor.id,expectedVersion:stay.version,roomVersion:room.version,debtRef:folio.balanceXaf>0?event.debtRef:null};
}
