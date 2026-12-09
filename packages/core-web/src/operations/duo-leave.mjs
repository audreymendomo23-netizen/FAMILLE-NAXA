// Hôtel H9 / Campus §20.1. Demande congé, décision, chevauchement, séparation demandeur/approbateur. Aucun calcul légal de droits.
export function leaveWorkflow({request,employee,actor,event,existing}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'rejected',reason});
 const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(Date.parse(x+'T00:00:00Z')).toISOString().slice(0,10)===x;
 if(!employee||!['campus237','naxa-hotel'].includes(employee.appId)||!id(employee.id)||employee.active!==true||!request||!id(request.id)||request.employeeId!==employee.id||!Number.isSafeInteger(request.version)||request.version<0||!day(request.from)||!day(request.until)||request.from>request.until||!actor||!id(actor.id)||!event||!id(event.id)||event.expectedVersion!==request.version||!Number.isSafeInteger(event.at)||event.at<0||!['appId','organizationId','siteId'].every(k=>id(employee[k])&&employee[k]===request[k]&&employee[k]===actor[k])||!Array.isArray(existing))return fail('INVALID_SCOPE');
 const rules={submit:['draft','submitted',actor.id===employee.userId],approve:['submitted','approved',['hr_manager','manager'].includes(actor.role)&&actor.id!==employee.userId],reject:['submitted','rejected',['hr_manager','manager'].includes(actor.role)&&actor.id!==employee.userId]};
 if(!Object.hasOwn(rules,event.action))return fail('INVALID_ACTION');
 const [from,to,allowed]=rules[event.action];if(!allowed||request.state!==from)return fail('TRANSITION_DENIED');
 if(event.action==='reject'&&!id(event.reasonRef))return fail('REASON_REQUIRED');
 if(event.action==='approve'){
  if(request.entitlementVerified!==true)return fail('ENTITLEMENT_REQUIRED');
  for(const x of existing){if(!x||!id(x.id)||x.employeeId!==employee.id||!['appId','organizationId','siteId'].every(k=>x[k]===employee[k])||!day(x.from)||!day(x.until)||x.from>x.until)return fail('INVALID_EXISTING');if(x.id!==request.id&&x.state==='approved'&&x.from<=request.until&&request.from<=x.until)return fail('OVERLAP')}
 }
 return {status:'ready_for_server_transaction',appId:employee.appId,organizationId:employee.organizationId,siteId:employee.siteId,employeeId:employee.id,requestId:request.id,eventId:event.id,actorId:actor.id,expectedVersion:request.version,from,to,at:event.at,reasonRef:event.action==='reject'?event.reasonRef:null};
}
