import React,{useEffect,useRef,useState} from "react";
import {request} from "./session.mjs";
export function LoyableLivePlayer({linkId,label,locale}:{linkId:string,label:string,locale:string}){
 const video=useRef<HTMLVideoElement>(null),[status,setStatus]=useState("loading");
 useEffect(()=>{let closed=false,session:any=null,pc:RTCPeerConnection|null=null,resource:URL|null=null;const abort=new AbortController();let expires:ReturnType<typeof setTimeout>|undefined;
 async function revoke(){if(session?.session_id)try{await request("property_workspace",{operation:"n6_camera_session_revoke",input:{session_id:session.session_id}})}catch{}}
 function stop(){abort.abort();if(expires)clearTimeout(expires);pc?.close();if(video.current)video.current.srcObject=null;if(resource&&session?.token)void fetch(resource,{method:"DELETE",headers:{Authorization:"Basic "+btoa("loyable:"+session.token)},redirect:"error",cache:"no-store"}).catch(()=>{});void revoke();}
 async function start(){
  const res=await request("property_workspace",{operation:"n6_camera_session",input:{link_id:linkId,kind:"live"}});session=res.data;
  if(closed){await revoke();return}
  const url=new URL(session.whep_url);if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||url.pathname!=="/loyable/"+linkId+"/whep"||! /^[a-f0-9]{64}$/.test(session.token))throw Error();
  pc=new RTCPeerConnection();pc.addTransceiver("video",{direction:"recvonly"});
  pc.ontrack=e=>{if(!closed&&video.current){video.current.srcObject=e.streams[0]||new MediaStream([e.track]);setStatus("live")}};
  pc.onconnectionstatechange=()=>{if(!closed&&["failed","closed","disconnected"].includes(pc?.connectionState||"")){setStatus("unavailable");stop()}};
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise<void>(resolve=>{if(pc?.iceGatheringState==="complete"){resolve();return}const timer=setTimeout(resolve,5000);pc?.addEventListener("icegatheringstatechange",()=>{if(pc?.iceGatheringState==="complete"){clearTimeout(timer);resolve()}})});
  if(closed||!pc?.localDescription?.sdp)throw Error();
  const answer=await fetch(url,{method:"POST",headers:{"Content-Type":"application/sdp","Authorization":"Basic "+btoa("loyable:"+session.token)},body:pc.localDescription.sdp,signal:abort.signal,redirect:"error",cache:"no-store"});
  if(answer.status!==201)throw Error();const loc=answer.headers.get("Location");if(loc){const next=new URL(loc,url);if(next.origin!==url.origin||!next.pathname.startsWith("/loyable/"+linkId+"/"))throw Error();resource=next}
  await pc.setRemoteDescription({type:"answer",sdp:await answer.text()});expires=setTimeout(()=>{if(!closed){setStatus("unavailable");stop()}},Math.min(session.expires_in*1000,300000));
 }
 void start().catch(()=>{if(!closed)setStatus("unavailable");stop()});return()=>{closed=true;stop()};
 },[linkId]);
 const wording=locale==="ar"?["جارٍ الاتصال","البث غير متاح","مباشر"]:locale==="en"?["Connecting","Stream unavailable","Live"]:["Connexion en cours","Flux indisponible","Direct"];
 return <div><h4>{label}</h4><video ref={video} autoPlay muted playsInline controls style={{width:"100%"}}/><p role="status">{wording[status==="live"?2:status==="loading"?0:1]}</p></div>
}
