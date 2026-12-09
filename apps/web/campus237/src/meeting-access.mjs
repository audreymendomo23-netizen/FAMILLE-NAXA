// §38.4: invitation, expiration and waiting room candidate; no actual videoconference.
export function meetingAccess({meeting,actor,invitation,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'denied',reason});
 if(!meeting||!['id','schoolId','organizerId'].every(k=>id(meeting[k]))||!['video','hybrid'].includes(meeting.mode)||!['confirmed','in_progress'].includes(meeting.state)||!Number.isSafeInteger(meeting.start)||!Number.isSafeInteger(meeting.end)||meeting.start>=meeting.end||!Number.isSafeInteger(now)||now<meeting.start||now>=meeting.end||!actor||!id(actor.id)||!invitation||invitation.meetingId!==meeting.id||invitation.schoolId!==meeting.schoolId||invitation.actorId!==actor.id||invitation.status!=='accepted'||invitation.identityVerified!==true||!Number.isSafeInteger(invitation.expiresAt)||invitation.expiresAt<=now)return fail('INVITATION_REQUIRED');
 return {status:'eligible_for_server_waiting_room',meetingId:meeting.id,actorId:actor.id,host:actor.id===meeting.organizerId,recordingAllowed:false,requiresHostAdmission:true};
}
