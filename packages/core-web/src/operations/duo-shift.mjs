// H9/Campus §20: scoped assignment, cross-site employee overlap and approved leave checks. Complement to duo-leave.
export function planShift({employee,actor,shift,existing,approvedLeaves}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'rejected',reason});
 const interval=x=>x&&Number.isSafeInteger(x.start)&&x.start>=0&&Number.isSafeInteger(x.end)&&x.end>x.start;
 if(!employee||!['naxa-hotel','campus237'].includes(employee.appId)||!id(employee.id)||!id(employee.organizationId)||employee.active!==true||!Array.isArray(employee.siteIds)||!actor||!id(actor.id)||actor.appId!==employee.appId||actor.organizationId!==employee.organizationId||!['manager','hr_manager','scheduler'].includes(actor.role)||!Array.isArray(actor.siteIds)||!interval(shift)||!id(shift.id)||!id(shift.siteId)||!id(shift.positionId)||shift.employeeId!==employee.id||shift.appId!==employee.appId||shift.organizationId!==employee.organizationId||!employee.siteIds.includes(shift.siteId)||!actor.siteIds.includes(shift.siteId)||shift.positionVerified!==true||!Array.isArray(existing)||!Array.isArray(approvedLeaves))return fail('INVALID_SCOPE_OR_SHIFT');
 const scoped=x=>interval(x)&&x.appId===employee.appId&&x.organizationId===employee.organizationId&&x.employeeId===employee.id&&id(x.id);
 const overlaps=x=>x.start<shift.end&&shift.start<x.end;
 for(const x of existing){if(!scoped(x)||!['planned','confirmed','cancelled'].includes(x.status))return fail('INVALID_EXISTING');if(x.id!==shift.id&&x.status!=='cancelled'&&overlaps(x))return fail('SHIFT_OVERLAP')}
 for(const x of approvedLeaves){if(!scoped(x)||x.status!=='approved')return fail('INVALID_LEAVE');if(overlaps(x))return fail('APPROVED_LEAVE')}
 return {status:'ready_for_server_transaction',appId:employee.appId,organizationId:employee.organizationId,siteId:shift.siteId,employeeId:employee.id,shiftId:shift.id,positionId:shift.positionId,actorId:actor.id,start:shift.start,end:shift.end};
}
