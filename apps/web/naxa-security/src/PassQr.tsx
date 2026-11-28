import React,{useEffect,useRef,useState}from "react";import QRCode from "qrcode";import jsQR from "jsqr";
import{isTemporaryQrCode as valid}from "./module-workflows.mjs";

export function PassQr({code}:{code:string}){
 const canvas=useRef<HTMLCanvasElement|null>(null);
 const [rendered,setRendered]=useState<{code:string;ok:boolean}|null>(null);
 useEffect(()=>{
  const c=canvas.current;
  if(!c||!valid(code))return;
  let active=true;
  const modules=QRCode.create(code,{errorCorrectionLevel:"M"}).modules.size;
  const scale=Math.max(1,Math.floor(280/(modules+8)));
  void QRCode.toCanvas(c,code,{errorCorrectionLevel:"M",scale,margin:4,color:{dark:"#000000",light:"#ffffff"}},(error:Error|null|undefined)=>{
   if(active)setRendered({code,ok:!error});
  });
  return()=>{active=false;c.width=0;c.height=0};
 },[code]);
 const ready=rendered?.code===code&&rendered.ok;
 return <><canvas ref={canvas} role="img" hidden={!ready} aria-label="QR du code temporaire" style={{maxWidth:"100%",height:"auto",imageRendering:"pixelated"}}/>{rendered?.code===code&&!rendered.ok&&<p>QR indisponible ; le code textuel reste utilisable.</p>}</>
}
export function PassQrScan({onCode,disabled}:{onCode:(v:string)=>void;disabled:boolean}){
 const [running,setRunning]=useState(false),[status,setStatus]=useState("");const video=useRef<HTMLVideoElement|null>(null);const stream=useRef<MediaStream|null>(null);const frame=useRef(0);const generation=useRef(0);const callback=useRef(onCode);callback.current=onCode;
 function stop(){generation.current++;cancelAnimationFrame(frame.current);stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(video.current)video.current.srcObject=null;setRunning(false)}
 useEffect(()=>{const visibility=()=>{if(document.hidden)stop()};document.addEventListener("visibilitychange",visibility);return()=>{document.removeEventListener("visibilitychange",visibility);generation.current++;cancelAnimationFrame(frame.current);stream.current?.getTracks().forEach(t=>t.stop());stream.current=null}},[]);
 function decode(source:CanvasImageSource,width:number,height:number){if(width<=0||height<=0)return null;const c=document.createElement("canvas"),scale=Math.min(1,1024/Math.max(width,height));c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));const ctx=c.getContext("2d",{willReadFrequently:true});if(!ctx)return null;ctx.drawImage(source,0,0,c.width,c.height);const image=ctx.getImageData(0,0,c.width,c.height);const v=jsQR(image.data,image.width,image.height,{inversionAttempts:"attemptBoth"})?.data;return v&&valid(v)?v:null}
 async function scanFile(file:File|undefined){if(!file||disabled)return;stop();const g=generation.current;try{if(file.size>5*1024*1024||!["image/png","image/jpeg","image/webp"].includes(file.type))throw Error();const bitmap=await createImageBitmap(file);let v:string|null;try{if(bitmap.width*bitmap.height>12000000)throw Error();v=decode(bitmap,bitmap.width,bitmap.height)}finally{bitmap.close()}if(g!==generation.current)return;if(!v)throw Error();callback.current(v);setStatus("Code lu. Vérifiez-le puis confirmez au serveur.")}catch{if(g===generation.current)setStatus("QR non reconnu ou image invalide.")}}
 async function start(){if(disabled||running)return;setRunning(true);setStatus("Autorisation caméra requise.");const g=++generation.current;try{if(!navigator.mediaDevices?.getUserMedia)throw Error();const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});if(g!==generation.current){s.getTracks().forEach(t=>t.stop());return}stream.current=s;const el=video.current;if(!el)throw Error();el.srcObject=s;await el.play();if(g!==generation.current)return;setStatus("Présentez le QR à la caméra.");let last=0;const tick=(t:number)=>{if(g!==generation.current)return;try{if(t-last>=200&&el.readyState>=2){last=t;const code=decode(el,el.videoWidth,el.videoHeight);if(code){stop();callback.current(code);setStatus("Code lu. Confirmez au serveur.");return}}frame.current=requestAnimationFrame(tick)}catch{stop();setStatus("Lecture caméra indisponible.")}};frame.current=requestAnimationFrame(tick)}catch{if(g===generation.current){stop();setStatus("Caméra indisponible ou accès refusé.")}}}
 return <section aria-label="Lecture QR locale"><button type="button" disabled={disabled||running} onClick={()=>void start()}>Scanner le QR</button>{running&&<button type="button" onClick={stop}>Arrêter la caméra</button>}<video ref={video} hidden={!running} muted playsInline style={{maxWidth:"100%"}}/><label>Lire une image QR<input aria-label="Lire une image QR" type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled||running} onChange={e=>{void scanFile(e.target.files?.[0]);e.target.value=""}}/></label><p role="status">{status}</p></section>
}
