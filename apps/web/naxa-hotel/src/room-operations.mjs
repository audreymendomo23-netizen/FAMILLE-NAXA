// CDC §§4 H3/H5/H6, §17: candidate transition rules, server must revalidate role,
// current state/version, scope, open stays and persistence under lock.
const rules={
 checkout:{from:['occupied','departure_due'],to:'vacant_dirty',roles:['reception','manager']},
 clean:{from:['vacant_dirty'],to:'vacant_clean',roles:['housekeeping','governor','manager']},
 inspect:{from:['vacant_clean'],to:'inspected',roles:['governor','manager']},
 block:{from:['vacant_dirty','vacant_clean','inspected'],to:'out_of_service',roles:['maintenance','manager']},
 unblock:{from:['out_of_service'],to:'vacant_dirty',roles:['maintenance','manager']},
 checkin:{from:['vacant_clean','inspected'],to:'occupied',roles:['reception','manager']}
};
export function prepareRoomTransition({room,action,actor,reason,stay,expectedVersion}={}){
 const rule=Object.hasOwn(rules,action)?rules[action]:null;
 if(!room||!actor||!rule||!rule.from.includes(room.status)||!rule.roles.includes(actor.role)||typeof room.id!=='string'||!room.id||typeof room.siteId!=='string'||!room.siteId||typeof room.organizationId!=='string'||!room.organizationId||typeof actor.id!=='string'||!actor.id||actor.siteId!==room.siteId||actor.organizationId!==room.organizationId||!Number.isSafeInteger(room.version)||room.version<0||room.version>=Number.MAX_SAFE_INTEGER||expectedVersion!==room.version)return {status:'rejected'};
 if(['block','unblock'].includes(action)&&(typeof reason!=='string'||!reason.trim()))return {status:'reason_required'};
 if(['checkin','checkout'].includes(action)&&(!stay||stay.roomId!==room.id||stay.siteId!==room.siteId||stay.organizationId!==room.organizationId||stay.status!==(action==='checkin'?'confirmed':'checkout_authorized')))return {status:'stay_required'};
 return {status:'ready_for_server_transaction',roomId:room.id,organizationId:room.organizationId,siteId:room.siteId,actorId:actor.id,action,from:room.status,to:rule.to,expectedVersion,reason:typeof reason==='string'?reason.trim():null};
}
