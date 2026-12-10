const scoped=(actor,row)=>actor?.verified===true&&actor.id&&actor.organizationId===row?.organizationId&&actor.siteId===row?.siteId;
export function hotelPermission({actor,action,row}={}){
 if(!scoped(actor,row))return false;
 const role=actor.role;
 if(action==='room.read'||action==='room.clean')return role==='housekeeping'?row.assignedHousekeeperId===actor.id:action==='room.clean'?['manager','governor'].includes(role):['manager','governor','reception','night_reception','maintenance'].includes(role);
 if(action==='rate.write')return role==='manager';
 if(action==='finance.read')return ['manager','accountant','finance_manager'].includes(role);
 if(action==='conflict.read'||action==='conflict.ack')return role==='manager';
 return false;
}
export function projectHotelRooms({actor,rooms}={}){
 if(!Array.isArray(rooms))return [];
 return rooms.filter(row=>hotelPermission({actor,action:'room.read',row})).map(({id,status,version})=>({id,status,version}));
}
