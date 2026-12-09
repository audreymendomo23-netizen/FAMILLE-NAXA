import {prepareMeetingProvider} from './meeting-provider.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const denied=reason=>({status:'denied',reason});
// Reuse WIDEMEET's actual read endpoint and its independent account session.
// Only a trusted server credential resolver can bind Campus actor to a provider member.
export function createWideMeetStatus({endpoint,resolveCredential,fetchImpl=fetch,clock=Date.now}={}){
 const url=new URL(endpoint);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!url.pathname.endsWith('/functions/v1/widemeet-room/read')||typeof resolveCredential!=='function')throw Error('PROVIDER_CONFIGURATION');
 return async input=>{
  const now=clock(),gate=prepareMeetingProvider({...input,now});
  if(gate.status!=='ready_for_server_waiting_room_token')return gate;
  if(!uuid(gate.providerRoomRef))return denied('ROOM_REFERENCE');
  const cred=await resolveCredential({actorId:gate.actorId,schoolId:input.meeting.schoolId,roomRef:gate.providerRoomRef});
  if(!cred||cred.actorId!==gate.actorId||cred.schoolId!==input.meeting.schoolId||cred.roomRef!==gate.providerRoomRef||!uuid(cred.memberId)||!/^[a-f0-9]{64}$/.test(cred.token??'')||!Number.isSafeInteger(cred.expiresAt)||cred.expiresAt<=clock())return denied('PROVIDER_IDENTITY');
  try{
   const r=await fetchImpl(url.href,{method:'POST',headers:{Authorization:'Bearer '+cred.token,'Content-Type':'application/json'},body:JSON.stringify({app_id:'WIDEMEET',room_id:gate.providerRoomRef}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
   if(!r.ok||!r.body||r.redirected)return denied('PROVIDER_UNAVAILABLE');
   const reader=r.body.getReader();let bytes=0;const parts=[];
   try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>262144){await reader.cancel();return denied('RESPONSE_LIMIT')}parts.push(value)}}finally{reader.releaseLock()}
   const room=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)));
   // No media grant, room token, recording, agenda, participant list or personal data is returned.
   const fresh=clock();
   if(fresh>=Math.min(cred.expiresAt,gate.expiresAt)||room?.id!==gate.providerRoomRef||room.cancelled===true||room.response!=='accepted'||room.lobbyRequired!==true||room.recording!=='off'||!['scheduled','open'].includes(room.status)||room.recordingStatus&&room.recordingStatus.phase!=='off')return denied('ROOM_POLICY');
   return {status:'provider_room_verified',meetingId:gate.meetingId,roomRef:gate.providerRoomRef,hostAdmissionRequired:true,tokenIssued:false,recordingAllowed:false};
  }catch{return denied('PROVIDER_UNAVAILABLE')}
 };
}
