import React,{useEffect,useState} from "react";
import {request} from "./session.mjs";
export function LoyableReplay({linkId,recordingId,locale}:{linkId:string;recordingId:string;locale:string}){
 const [src,setSrc]=useState(""),[error,setError]=useState(false);
 useEffect(()=>{let disposed=false,url="",sessionId="";const abort=new AbortController();let expiry:ReturnType<typeof setTimeout>|undefined;
 async function revoke(){if(sessionId)try{await request("property_workspace",{operation:"n6_camera_session_revoke",input:{session_id:sessionId}})}catch{}}
 async function start(){const r=await request("property_workspace",{operation:"n6_camera_session",input:{link_id:linkId,kind:"replay",recording_id:recordingId}});sessionId=r.data.session_id;if(disposed){await revoke();return}
 const video=await fetch("/recording/"+recordingId,{headers:{Authorization:"Bearer "+r.data.token},signal:abort.signal,cache:"no-store",redirect:"error"});if(!video.ok||video.headers.get("content-type")!=="video/mp4")throw Error();
 const blob=await video.blob();if(blob.size>33554432)throw Error();if(disposed)return;url=URL.createObjectURL(blob);setSrc(url);expiry=setTimeout(()=>{setSrc("");if(url)URL.revokeObjectURL(url);void revoke()},Math.min(300000,r.data.expires_in*1000));}
 void start().catch(()=>{if(!disposed)setError(true);void revoke()});return()=>{disposed=true;abort.abort();if(expiry)clearTimeout(expiry);if(url)URL.revokeObjectURL(url);void revoke()}
 },[linkId,recordingId]);
 return <div>{src?<video src={src} controls playsInline autoPlay muted style={{width:"100%"}}/>:<p>{locale==="ar"?(error?"التسجيل غير متاح":"جارٍ التحميل"):locale==="en"?(error?"Recording unavailable":"Loading"):(error?"Enregistrement indisponible":"Chargement")}</p>}</div>
}
