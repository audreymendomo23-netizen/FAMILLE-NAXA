import React,{useEffect,useRef,useState} from "react";
import {Room,RoomEvent,Track} from "livekit-client";
import {privateRequest} from "./private-request";
import {readMediaGrant} from "./meeting-media-contract";
import {rosterApiOrigin} from "./staff-roster";

type Props={meetingId:string;authEndpoint:string;anonKey:string;getToken:()=>Promise<string>;micAllowed:boolean;screenAllowed:boolean;tr:(fr:string,en:string,ff:string)=>string};
type Call={room:Room;scope:AbortController};
export function MeetingMediaPanel({meetingId,authEndpoint,anonKey,getToken,micAllowed,screenAllowed,tr}:Props){
 const active=useRef<Call|null>(null),pending=useRef<AbortController|null>(null),tiles=useRef<HTMLDivElement>(null);
 const live=useRef(true),token=useRef(getToken),permissions=useRef({micAllowed,screenAllowed});
 token.current=getToken;permissions.current={micAllowed,screenAllowed};
 const [status,setStatus]=useState<"idle"|"connecting"|"connected"|"reconnecting">("idle"),[error,setError]=useState(false),[busy,setBusy]=useState(false);
 const [mic,setMic]=useState(false),[camera,setCamera]=useState(false),[screen,setScreen]=useState(false);
 function reset(){
  pending.current?.abort();pending.current=null;
  const a=active.current;active.current=null;a?.scope.abort();
  if(a)void a.room.disconnect(true).catch(()=>{});
  tiles.current?.replaceChildren();
  if(live.current){setStatus("idle");setMic(false);setCamera(false);setScreen(false);setBusy(false);}
 }
 useEffect(()=>{
  live.current=true;
  const hide=()=>{if(document.visibilityState==="hidden")reset();};
  document.addEventListener("visibilitychange",hide);
  return()=>{live.current=false;reset();document.removeEventListener("visibilitychange",hide);};
 },[meetingId,authEndpoint,anonKey]);
 // Revoke local tracks on any change of the effective permissions. This is defense in depth,
 // not a substitute for authoritative SFU eviction of modified clients.
 useEffect(()=>{
  const a=active.current;if(!a)return;
  if(!micAllowed&&a.room.localParticipant.isMicrophoneEnabled){
   void a.room.localParticipant.setMicrophoneEnabled(false).then(()=>{if(active.current===a)setMic(false);}).catch(()=>{if(active.current===a)reset();});
  }
  if(!screenAllowed&&a.room.localParticipant.isScreenShareEnabled){
   void a.room.localParticipant.setScreenShareEnabled(false).then(()=>{if(active.current===a)setScreen(false);}).catch(()=>{if(active.current===a)reset();});
  }
 },[micAllowed,screenAllowed]);
 async function join(){
  if(active.current||pending.current||document.visibilityState!=="visible")return;
  const scope=new AbortController();pending.current=scope;setStatus("connecting");setError(false);setBusy(true);
  const current=()=>live.current&&!scope.signal.aborted&&document.visibilityState==="visible"&&(pending.current===scope||active.current?.scope===scope);
  let room:Room|undefined;
  try{
   const raw=await privateRequest<unknown>(scope.signal,current,token.current,(jwt,signal)=>fetch(rosterApiOrigin(authEndpoint)+"/functions/v1/naxa-services-meeting-media",{method:"POST",headers:{apikey:anonKey,Authorization:"Bearer "+jwt,"Content-Type":"application/json"},body:JSON.stringify({meeting_id:meetingId}),cache:"no-store",credentials:"omit",redirect:"error",signal}));
   const grant=readMediaGrant(raw);if(!current())return;
   room=new Room({adaptiveStream:true,dynacast:true});const r=room;const a={room:r,scope};active.current=a;pending.current=null;
   const isActive=()=>active.current===a&&current();
   r.on(RoomEvent.TrackSubscribed,t=>{if(!isActive())return;const el=t.attach();el.autoplay=true;if(el instanceof HTMLVideoElement){el.playsInline=true;el.style.maxWidth="100%";}tiles.current?.appendChild(el);});
   r.on(RoomEvent.TrackUnsubscribed,t=>{for(const el of t.detach())el.remove();});
   r.on(RoomEvent.LocalTrackPublished,p=>{if(!isActive()||p.track?.kind!==Track.Kind.Video)return;const el=p.track.attach();el.muted=true;if(el instanceof HTMLVideoElement){el.playsInline=true;el.style.maxWidth="100%";}tiles.current?.appendChild(el);});
   r.on(RoomEvent.LocalTrackUnpublished,p=>{for(const el of p.track?.detach()??[])el.remove();if(isActive()&&p.source===Track.Source.ScreenShare)setScreen(false);});
   // No transparent rejoin with an old authorization: a fresh join is required.
   r.on(RoomEvent.Reconnecting,()=>{if(isActive()){reset();setError(true);}});
   r.on(RoomEvent.Disconnected,()=>{if(isActive())reset();});
   await r.connect(grant.url,grant.token);
   if(!isActive()){await r.disconnect(true);return;}
   setStatus("connected");setBusy(false);
  }catch{
   if(room)await room.disconnect(true).catch(()=>{});
   if(current()){reset();setError(true);}
  }
 }
 async function toggle(source:"mic"|"camera"|"screen"){
  const a=active.current;if(!a||busy||status!=="connected")return;
  const lp=a.room.localParticipant;setBusy(true);setError(false);
  try{
   if(source==="mic"&&permissions.current.micAllowed){await lp.setMicrophoneEnabled(!lp.isMicrophoneEnabled);if(active.current===a&&!permissions.current.micAllowed)await lp.setMicrophoneEnabled(false);}
   if(source==="camera")await lp.setCameraEnabled(!lp.isCameraEnabled);
   if(source==="screen"&&permissions.current.screenAllowed){await lp.setScreenShareEnabled(!lp.isScreenShareEnabled,{audio:false});if(active.current===a&&!permissions.current.screenAllowed)await lp.setScreenShareEnabled(false);}
   if(active.current!==a){await a.room.disconnect(true);return;}
   setMic(lp.isMicrophoneEnabled);setCamera(lp.isCameraEnabled);setScreen(lp.isScreenShareEnabled);
  }catch{if(active.current===a){reset();setError(true);}}
  finally{if(active.current===a)setBusy(false);}
 }
 return <section aria-label={tr("Appel audio et vidéo","Audio and video call","Noddaango daande e natal")}>
  <div ref={tiles} style={{display:"grid",gap:8}}/>
  {error&&<p role="alert">{tr("Connexion média indisponible. Rejoignez de nouveau.","Media connection unavailable. Join again.","Noddaango heɓotaako.")}</p>}
  {status==="connected"?<>
   <button type="button" disabled={busy||!micAllowed} onClick={()=>void toggle("mic")}>{mic?tr("Couper le micro","Mute microphone","Haɗ daande"):tr("Activer le micro","Enable microphone","Yamir daande")}</button>
   <button type="button" disabled={busy} onClick={()=>void toggle("camera")}>{camera?tr("Couper la caméra","Disable camera","Haɗ kamera"):tr("Activer la caméra","Enable camera","Yamir kamera")}</button>
   <button type="button" disabled={busy||!screenAllowed} onClick={()=>void toggle("screen")}>{screen?tr("Arrêter le partage","Stop sharing","Haɗ ekran"):tr("Partager l’écran","Share screen","Lollin ekran")}</button>
   <button type="button" onClick={()=>void active.current?.room.startAudio().catch(()=>setError(true))}>{tr("Activer le son","Enable sound","Yamir daande")}</button>
   <button type="button" onClick={reset}>{tr("Quitter l’appel","Leave call","Yaltu noddaango")}</button>
  </>:status==="connecting"?<button type="button" onClick={reset}>{tr("Annuler","Cancel","Haaytu")}</button>:<button type="button" onClick={()=>void join()}>{tr("Rejoindre l’appel","Join call","Naatu noddaango")}</button>}
 </section>;
}
