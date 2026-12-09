// Scoped livechat, agent assignment, reviewed attachments, no transport.
export function livechatEvent({thread,actor,event,grant,attachmentPolicy,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!thread||!['id','appId','organizationId','siteId','requesterId'].every(k=>id(thread[k]))||!['campus237','naxa-hotel'].includes(thread.appId)||!Number.isSafeInteger(thread.version)||thread.version<0||!actor||!id(actor.id)||actor.appId!==thread.appId||actor.organizationId!==thread.organizationId||!grant||grant.threadId!==thread.id||grant.actorId!==actor.id||grant.siteId!==thread.siteId||grant.verified!==true||!Number.isSafeInteger(grant.expiresAt)||!Number.isSafeInteger(now)||now<0||now>=grant.expiresAt||!event||!id(event.id)||event.expectedVersion!==thread.version)return fail('THREAD_SCOPE');
 const requester=actor.id===thread.requesterId&&actor.role==='requester',agent=actor.role==='support_agent'&&actor.id===thread.assignedAgentId&&grant.staffAuthorized===true;
 if(event.action==='accept'&&thread.state==='waiting'&&actor.role==='support_agent'&&grant.staffAuthorized===true)return {status:'ready_for_server_transaction',threadId:thread.id,eventId:event.id,expectedVersion:thread.version,to:'active',assignedAgentId:actor.id};
 if(!requester&&!agent)return fail('PARTICIPANT_REQUIRED');
 if(event.action==='send'&&['waiting','active'].includes(thread.state)&&id(event.contentRef)&&Array.isArray(event.attachments)){
  if(event.attachments.length&&(!attachmentPolicy||attachmentPolicy.status!=='approved'||attachmentPolicy.appId!==thread.appId||attachmentPolicy.organizationId!==thread.organizationId||!Number.isSafeInteger(attachmentPolicy.maxBytes)||attachmentPolicy.maxBytes<1||!Array.isArray(attachmentPolicy.mimeTypes)))return fail('ATTACHMENT_POLICY_REQUIRED');
  const seen=new Set();for(const a of event.attachments){if(!a||!id(a.ref)||seen.has(a.ref)||a.threadId!==thread.id||a.scanStatus!=='clean'||a.privacyReviewed!==true||!Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>attachmentPolicy.maxBytes||!attachmentPolicy.mimeTypes.includes(a.mime))return fail('ATTACHMENT_REVIEW');seen.add(a.ref)}
  return {status:'ready_for_server_transaction',threadId:thread.id,eventId:event.id,expectedVersion:thread.version,senderId:actor.id,contentRef:event.contentRef,attachmentRefs:[...seen],notifyAfterCommit:true,delivered:false};
 }
 if(event.action==='close'&&['waiting','active'].includes(thread.state))return {status:'ready_for_server_transaction',threadId:thread.id,eventId:event.id,expectedVersion:thread.version,to:'closed'};
 return fail('TRANSITION_DENIED');
}
