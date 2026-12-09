// Hotel H6 / Campus §16.6. Shared work-order candidate, inspection never releases room automatically.
export function maintenanceWork({asset,ticket,actor,event,seenIds}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'rejected',reason});
 if(!asset||!['campus237','naxa-hotel'].includes(asset.appId)||!['id','organizationId','siteId'].every(k=>id(asset[k]))||!ticket||!id(ticket.id)||ticket.assetId!==asset.id||!Number.isSafeInteger(ticket.version)||ticket.version<0||!actor||!id(actor.id)||!event||!id(event.id)||event.expectedVersion!==ticket.version||!Number.isSafeInteger(event.at)||event.at<0||!Array.isArray(seenIds)||seenIds.includes(event.id)||!['appId','organizationId','siteId'].every(k=>ticket[k]===asset[k]&&actor[k]===asset[k]))return fail('INVALID_CONTEXT');
 const manager=['maintenance_manager','manager'].includes(actor.role), technician=actor.role==='technician'&&actor.id===ticket.assigneeId;
 const rules={assign:['reported','assigned',manager],start:['assigned','in_progress',technician],complete:['in_progress','awaiting_inspection',technician],close:['awaiting_inspection','closed',manager]};
 if(!Object.hasOwn(rules,event.action))return fail('INVALID_ACTION');
 const [from,to,allowed]=rules[event.action];if(ticket.state!==from||!allowed)return fail('TRANSITION_DENIED');
 if(event.action==='assign'&&(!id(event.assigneeId)||event.assignmentVerified!==true))return fail('ASSIGNMENT_REQUIRED');
 if(event.action==='complete'&&(!id(event.workRef)||!Number.isSafeInteger(event.costXaf)||event.costXaf<0))return fail('WORK_EVIDENCE_REQUIRED');
 if(event.action==='close'&&(!id(event.inspectionRef)||event.inspectionPassed!==true))return fail('INSPECTION_REQUIRED');
 return {status:'ready_for_server_transaction',appId:asset.appId,organizationId:asset.organizationId,siteId:asset.siteId,assetId:asset.id,ticketId:ticket.id,eventId:event.id,actorId:actor.id,expectedVersion:ticket.version,from,to,at:event.at,assigneeId:event.action==='assign'?event.assigneeId:ticket.assigneeId??null,workRef:event.action==='complete'?event.workRef:null,costXaf:event.action==='complete'?event.costXaf:null,inspectionRef:event.action==='close'?event.inspectionRef:null,roomAvailability:'unchanged'};
}
