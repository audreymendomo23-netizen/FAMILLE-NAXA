// §38.3: mandate, schedule, invitations, start, finish, attendance.
export function meetingWorkflow({meeting,actor,event,mandate,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!meeting||!['id','schoolId','organizerId','agendaRef'].every(k=>id(meeting[k]))||!['in_person','video','hybrid'].includes(meeting.mode)||!Number.isSafeInteger(meeting.start)||!Number.isSafeInteger(meeting.end)||meeting.start>=meeting.end||!Number.isSafeInteger(meeting.version)||meeting.version<0||!actor||actor.id!==meeting.organizerId||!mandate||mandate.actorId!==actor.id||mandate.schoolId!==meeting.schoolId||(meeting.apeId!=null&&(!id(meeting.apeId)||mandate.apeId!==meeting.apeId||!['ape_president','ape_secretary'].includes(mandate.role)))||(meeting.apeId==null&&mandate.apeId!=null)||mandate.active!==true||mandate.meetingAllowed!==true||!event||!id(event.id)||event.expectedVersion!==meeting.version||!Number.isSafeInteger(now)||now<0)return fail('INVALID_MEETING');
 const transitions={schedule:['draft','scheduled'],invite:['scheduled','invited'],confirm:['invited','confirmed'],start:['confirmed','in_progress'],finish:['in_progress','completed'],cancel:['scheduled','cancelled']};
 if(!Object.hasOwn(transitions,event.action)||meeting.state!==transitions[event.action][0])return fail('TRANSITION_DENIED');
 if(['schedule','invite','confirm'].includes(event.action)&&now>=meeting.start||event.action==='start'&&(now<meeting.start||now>=meeting.end))return fail('TIME_WINDOW');
 if(event.action==='invite'&&(!Array.isArray(event.invitationRefs)||!event.invitationRefs.length||!event.invitationRefs.every(id)||event.audienceVerified!==true))return fail('INVITATIONS_REQUIRED');
 if(event.action==='finish'&&!id(event.attendanceRef))return fail('ATTENDANCE_REQUIRED');
 return {status:'ready_for_server_transaction',meetingId:meeting.id,schoolId:meeting.schoolId,eventId:event.id,expectedVersion:meeting.version,to:transitions[event.action][1],recordingEnabled:false,notifyAfterCommit:event.action==='invite'||event.action==='cancel'};
}
