// §17.19–20: central support receipt projection; no rival helpdesk.
export function supportLifecycle({ticket,actor,event,centralReceipt}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!ticket||!['id','appId','organizationId','requesterId','createKey','forwardKey'].every(k=>id(ticket[k]))||!['naxa-hotel','campus237'].includes(ticket.appId)||!Number.isSafeInteger(ticket.version)||ticket.version<0||!actor||!id(actor.id)||actor.appId!==ticket.appId||actor.organizationId!==ticket.organizationId||!event||!id(event.id)||event.expectedVersion!==ticket.version)return fail('INVALID_SCOPE');
 if(event.action==='forward'){
  if(ticket.state!=='draft'||actor.id!==ticket.requesterId)return fail('TRANSITION_DENIED');
  return {status:'ready_for_central_forward',ticketId:ticket.id,createKey:ticket.createKey,forwardKey:ticket.forwardKey,forwarded:false};
 }
 if(!centralReceipt||centralReceipt.verified!==true||centralReceipt.ticketId!==ticket.id||centralReceipt.forwardKey!==ticket.forwardKey||!id(centralReceipt.centralId)||centralReceipt.centralId!==ticket.centralId&&ticket.centralId!=null||!['received','assigned','in_progress','resolved','closed','escalated'].includes(centralReceipt.state)||actor.role!=='support_sync')return fail('CENTRAL_RECEIPT_REQUIRED');
 const transitions={draft:['received'],received:['assigned','escalated'],assigned:['in_progress','escalated'],in_progress:['resolved','escalated'],escalated:['assigned','in_progress','resolved'],resolved:['closed'],closed:[]};
 if(event.action!=='sync'||!Object.hasOwn(transitions,ticket.state)||!transitions[ticket.state].includes(centralReceipt.state))return fail('TRANSITION_DENIED');
 return {status:'ready_for_server_projection',ticketId:ticket.id,centralId:centralReceipt.centralId,to:centralReceipt.state,expectedVersion:ticket.version,owner:'central_support',localHelpdeskCreated:false};
}
