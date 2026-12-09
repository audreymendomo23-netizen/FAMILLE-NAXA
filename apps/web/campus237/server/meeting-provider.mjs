import {meetingAccess} from '../src/meeting-access.mjs';
// WIDEMEET waiting room request, not an issued token.
export function meetingProviderCore({meeting,actor,invitation,provider,now}={},access){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'denied',reason});
 if(typeof access!=='function')return fail('ACCESS_REQUIRED');
 const gate=access({meeting,actor,invitation,now});if(gate.status!=='eligible_for_server_waiting_room')return gate;
 if(!provider||provider.appId!=='widemeet'||provider.schoolId!==meeting.schoolId||provider.status!=='approved'||provider.contractVerified!==true||provider.privacyVerified!==true||!id(provider.roomRef)||provider.meetingId!==meeting.id||!Number.isSafeInteger(provider.expiresAt)||provider.expiresAt<=now)return fail('PROVIDER_APPROVAL_REQUIRED');
 return {status:'ready_for_server_waiting_room_token',meetingId:meeting.id,actorId:actor.id,providerRoomRef:provider.roomRef,expiresAt:Math.min(provider.expiresAt,invitation.expiresAt,meeting.end),requiresHostAdmission:true,recordingAllowed:false,tokenIssued:false};
}
export const prepareMeetingProvider=input=>meetingProviderCore(input,meetingAccess);
