// H3/H15: key custody lifecycle, no real lock or credential revocation.
export function keyCustody({key,stay,actor,event,seenIds}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!key||!['id','organizationId','siteId','roomId'].every(k=>id(key[k]))||!Number.isSafeInteger(key.version)||key.version<0||!actor||!id(actor.id)||actor.organizationId!==key.organizationId||actor.siteId!==key.siteId||!['reception','manager','security'].includes(actor.role)||!event||!id(event.id)||event.expectedVersion!==key.version||!Number.isSafeInteger(event.at)||event.at<0||!Array.isArray(seenIds)||seenIds.includes(event.id))return fail('INVALID_CONTEXT');
 const matched=stay&&id(stay.id)&&stay.organizationId===key.organizationId&&stay.siteId===key.siteId&&stay.roomId===key.roomId;
 let to;
 if(event.action==='issue'&&key.state==='available'&&matched&&stay.status==='open'&&event.recipientVerified===true&&actor.role!=='security')to='issued';
 else if(event.action==='return'&&key.state==='issued'&&matched&&key.stayId===stay.id&&event.physicalReturnVerified===true)to='available';
 else if(event.action==='report_lost'&&key.state==='issued'&&matched&&key.stayId===stay.id&&id(event.incidentRef))to='lost';
 else if(event.action==='revoke'&&key.state==='lost'&&actor.role==='manager'&&id(event.incidentRef)&&event.revocationVerified===true)to='revoked';
 else return fail('TRANSITION_DENIED');
 return {status:'ready_for_server_transaction',keyId:key.id,roomId:key.roomId,organizationId:key.organizationId,siteId:key.siteId,stayId:matched?stay.id:null,eventId:event.id,actorId:actor.id,expectedVersion:key.version,to,at:event.at,incidentRef:event.incidentRef??null};
}
