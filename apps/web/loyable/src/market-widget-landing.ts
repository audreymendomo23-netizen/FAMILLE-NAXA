import {useEffect,useRef,type RefObject} from "react";
// Vertical entry from above the viewport, with a gentle final deceleration. Run once per mount.
export function useMarketWidgetLanding(ref:RefObject<HTMLButtonElement>,paused:boolean){
 const done=useRef(false);
 useEffect(()=>{
  const el=ref.current;if(!el||done.current)return;
  const mq=window.matchMedia("(prefers-reduced-motion: reduce)");
  let live=true,observer:IntersectionObserver|null=null,animation:Animation|null=null,frame=0;
  const stop=()=>{done.current=true;observer?.disconnect();animation?.cancel();animation=null;cancelAnimationFrame(frame)};
  const start=()=>{
   if(!live||done.current)return;
   if(paused||mq.matches||document.hidden||typeof el.animate!=="function"){stop();return}
   const target=el.getBoundingClientRect();
   if(target.bottom<=0||target.top>=innerHeight||target.width===0)return;
   done.current=true;observer?.disconnect();
   // Keep the exact horizontal landing coordinate; no logo origin, scale or rebound.
   const dy=-target.bottom-12;
   animation=el.animate([{translate:"0px "+dy+"px",offset:0,easing:"linear"},{translate:"0px "+(dy*.10)+"px",offset:.78,easing:"cubic-bezier(.25,.7,.35,1)"},{translate:"0px 0px",offset:1}],{duration:1400,fill:"none"});
   animation.finished.catch(()=>{});
  };
  const measure=()=>{frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(start)})};
  if(paused||mq.matches){stop();return}
  if(typeof IntersectionObserver!=="undefined"){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))measure()},{threshold:.15});observer.observe(el)}else measure();
  const visibility=()=>{if(document.hidden)stop()};
  mq.addEventListener("change",stop);document.addEventListener("visibilitychange",visibility);el.addEventListener("focus",stop);el.addEventListener("pointerdown",stop);window.addEventListener("resize",stop);
  return()=>{live=false;observer?.disconnect();cancelAnimationFrame(frame);animation?.cancel();mq.removeEventListener("change",stop);document.removeEventListener("visibilitychange",visibility);el.removeEventListener("focus",stop);el.removeEventListener("pointerdown",stop);window.removeEventListener("resize",stop)};
 },[ref,paused]);
}
