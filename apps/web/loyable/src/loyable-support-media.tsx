import React,{useEffect,useRef,useState} from "react";
import {request} from "./session.mjs";
async function op(operation:string,input:any){const r=await request("property_workspace",{operation,input});if(!r?.ok||!r.data)throw Error("unconfirmed");return r.data;}
export function LoyableSupportMedia({id,agent,locale}:{id:string;agent:boolean;locale:string}){
 const audio=useRef<HTMLAudioElement>(null),remote=useRef<HTMLVideoElement>(null),local=useRef<MediaStream|null>(null),screen=useRef<MediaStream|null>(null),pc=useRef<RTCPeerConnection|null>(null),videoSender=useRef<RTCRtpSender|null>(null),generation=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [state,setState]=useState("idle"),[muted,setMuted]=useState(false),[sharing,setSharing]=useState(false),[remoteSharing,setRemoteSharing]=useState(false),[error,setError]=useState(false),[consent,setConsent]=useState(false),[confirmed,setConfirmed]=useState(false);
 const words=locale==="ar"?["انضم إلى المكالمة","جارٍ الاتصال","متصل","إنهاء","كتم الصوت","مشاركة الشاشة","إيقاف المشاركة","المكالمة غير متاحة","أوافق على مشاركة شاشتي فقط"]:locale==="en"?["Join call","Connecting","Connected","End","Mute","Share screen","Stop sharing","Call unavailable","I consent to share only my screen"]:["Rejoindre l’appel","Connexion","Connecté","Terminer","Couper le micro","Partager l’écran","Arrêter le partage","Appel indisponible","Je consens à partager uniquement mon écran"];
 const call=(operation:string,input:any={})=>op(operation,{...input,call_id:id});
 const signal=(kind:string,payload:any={})=>call("n6_rtc_signal",{kind,payload});
 async function stopShare(audit=true){const had=screen.current;screen.current=null;had?.getTracks().forEach(t=>t.stop());try{await videoSender.current?.replaceTrack(null)}catch{}setSharing(false);setConsent(false);if(had&&audit){try{await call("n6_share_stop");await signal("share_stopped")}catch{setError(true)}}}
 function dispose(){generation.current++;if(timer.current)clearTimeout(timer.current);timer.current=null;screen.current?.getTracks().forEach(t=>t.stop());screen.current=null;local.current?.getTracks().forEach(t=>t.stop());local.current=null;pc.current?.close();pc.current=null;videoSender.current=null;if(audio.current)audio.current.srcObject=null;if(remote.current)remote.current.srcObject=null;}
 useEffect(()=>()=>{dispose();void call("n6_rtc_presence",{connected:false}).catch(()=>{});void call("n6_share_stop").catch(()=>{})},[id]);
 async function join(){
  if(state!=="idle"&&state!=="failed")return;setState("connecting");setError(false);setConfirmed(false);const g=++generation.current;
  try{
   const ice=await call("n6_rtc_ice");const mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
   if(g!==generation.current){mic.getTracks().forEach(t=>t.stop());return}
   local.current=mic;const p=new RTCPeerConnection({iceServers:ice.iceServers,iceTransportPolicy:"relay"});pc.current=p;mic.getAudioTracks().forEach(t=>p.addTrack(t,mic));
   if(agent)p.addTransceiver("video",{direction:"recvonly"});
   let cursor=0,offered=false,ready=false,remoteSet=false,candidates:RTCIceCandidateInit[]=[];let heartbeat=0;
   p.onicecandidate=e=>{if(e.candidate&&g===generation.current)void signal("candidate",{candidate:e.candidate.toJSON()}).catch(()=>setError(true))};
   p.ontrack=e=>{if(g!==generation.current)return;if(e.track.kind==="audio"&&audio.current){audio.current.srcObject=new MediaStream([e.track]);void audio.current.play().catch(()=>{})}else if(agent&&e.track.kind==="video"&&remote.current){remote.current.srcObject=new MediaStream([e.track])}};
   p.onconnectionstatechange=()=>{if(g!==generation.current)return;if(p.connectionState==="connected"){setState("connected");void call("n6_rtc_presence",{connected:true}).then(x=>setConfirmed(x.state==="connected")).catch(()=>setError(true))}else if(["failed","closed"].includes(p.connectionState)){setState("failed");setError(true);dispose()}};
   async function flush(){for(const c of candidates)await p.addIceCandidate(c);candidates=[];}
   async function poll(){
    if(g!==generation.current)return;
    try{
     const d=await call("n6_rtc_poll",{after:cursor});
     if(g!==generation.current)return;
     setConfirmed(d.state==="connected");if(agent)setRemoteSharing(d.screen_share===true);
     for(const m of d.rows){cursor=Math.max(cursor,Number(m.id));const q=m.payload||{};
      if(m.kind==="ready"){ready=true;if(agent&&!offered){offered=true;await p.setLocalDescription(await p.createOffer());await signal("offer",{sdp:p.localDescription?.sdp})}}
      else if(m.kind==="offer"&&!agent){await p.setRemoteDescription({type:"offer",sdp:q.sdp});remoteSet=true;await flush();const v=p.getTransceivers().find(x=>x.receiver.track.kind==="video");if(v){v.direction="sendonly";videoSender.current=v.sender}await p.setLocalDescription(await p.createAnswer());await signal("answer",{sdp:p.localDescription?.sdp})}
      else if(m.kind==="answer"&&agent){await p.setRemoteDescription({type:"answer",sdp:q.sdp});remoteSet=true;await flush()}
      else if(m.kind==="candidate"){if(remoteSet)await p.addIceCandidate(q.candidate);else candidates.push(q.candidate)}
     }
     if(!ready)await signal("ready");
     if(Date.now()-heartbeat>10000){heartbeat=Date.now();await call("n6_rtc_presence",{connected:p.connectionState==="connected"})}
     if(g===generation.current)timer.current=setTimeout(()=>void poll(),1000);
    }catch{if(g===generation.current){setError(true);setState("failed");dispose()}}
   }
   await signal("ready");void poll();
  }catch{if(g===generation.current){dispose();setState("failed");setError(true)}}
 }
 async function share(){if(agent||!consent||!confirmed||!videoSender.current||screen.current)return;try{
  const capture=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});const track=capture.getVideoTracks()[0];if(!track||!videoSender.current){capture.getTracks().forEach(t=>t.stop());throw Error()}
  screen.current=capture;await call("n6_share_start",{event_id:crypto.randomUUID(),consent:true});await videoSender.current.replaceTrack(track);await signal("share_started");track.onended=()=>void stopShare();setSharing(true);
 }catch{await stopShare();setError(true)}}
 async function end(){await stopShare();dispose();try{await call("n6_call_transition",{action:"end"})}catch{setError(true)}setState("ended")}
 return <div><audio ref={audio} autoPlay controls/>{agent&&<video ref={remote} autoPlay muted playsInline style={{display:remoteSharing?"block":"none",width:"100%"}}/>}{["idle","failed"].includes(state)&&<button onClick={()=>void join()}>{words[0]}</button>}{state==="connecting"&&<p>{words[1]}</p>}{state==="connected"&&<><p>{words[2]}</p><label><input type="checkbox" checked={muted} onChange={e=>{setMuted(e.target.checked);local.current?.getAudioTracks().forEach(t=>t.enabled=!e.target.checked)}}/>{words[4]}</label>{!agent&&confirmed&&typeof navigator.mediaDevices?.getDisplayMedia==="function"&&(!sharing?<><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{words[8]}</label><button disabled={!consent} onClick={()=>void share()}>{words[5]}</button></>:<button onClick={()=>void stopShare()}>{words[6]}</button>)}</>}{["connected","connecting"].includes(state)&&<button onClick={()=>void end()}>{words[3]}</button>}{error&&<p role="alert">{words[7]}</p>}</div>
}
