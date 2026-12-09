// H15/Campus §12: human incident lifecycle, no automatic external calls.
export function securityIncident({incident,actor,event}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!incident||!['id','appId','organizationId','siteId'].every(k=>id(incident[k]))||!['naxa-hotel','campus237'].includes(incident.appId)||!Number.isSafeInteger(incident.version)||incident.version<0||!actor||!id(actor.id)||!['appId','organizationId','siteId'].every(k=>actor[k]===incident[k])||!event||!id(event.id)||event.expectedVersion!==incident.version||!id(event.evidenceRef)||event.humanVerified!==true)return fail('INVALID_SCOPE');
 const rules={acknowledge:['reported','acknowledged',['security_agent','manager']],investigate:['acknowledged','investigating',['security_agent','manager']],resolve:['investigating','resolved',['manager']],close:['resolved','closed',['manager']]};
 if(!Object.hasOwn(rules,event.action))return fail('TRANSITION_DENIED');const [from,to,roles]=rules[event.action];if(incident.state!==from||!roles.includes(actor.role))return fail('TRANSITION_DENIED');
 if(['resolve','close'].includes(event.action)&&!id(event.resolutionRef))return fail('RESOLUTION_REQUIRED');
 return {status:'ready_for_server_transaction',incidentId:incident.id,eventId:event.id,actorId:actor.id,expectedVersion:incident.version,to,evidenceRef:event.evidenceRef,automaticExternalCall:false};
}
