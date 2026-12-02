import {useEffect,useRef,type RefObject} from "react";
// Adapted from JOBLY app/page.tsx: measured start/end, 2.65 s, [0.16,1,0.3,1],
// scale 0.94 -> 1.06 -> 1. Run once when the landing slot becomes visible.
export function useMarketWidgetLanding(ref:RefObject<HTMLButtonElement>,paused:boolean){
 const done=useRef(false);
 useEffect(()=>{
  const el=ref.current;if(!el||done.current)return;
  const mq=window.matchMedia("(prefers-reduced-motion: reduce)");
  let live=true,observer:IntersectionObserver|null=null,animation:Animation|null=null,settle:Animation|null=null,frame=0;
  const stop=()=>{done.current=true;observer?.disconnect();animation?.cancel();settle?.cancel();animation=null;settle=null;cancelAnimationFrame(frame)};
  const start=()=>{
   if(!live||done.current)return;
   if(paused||mq.matches||document.hidden||typeof el.animate!=="function"){stop();return}
   const target=el.getBoundingClientRect(),logo=document.querySelector(".market-header .market-brand-frame")?.getBoundingClientRect();
   if(target.bottom<=0||target.top>=innerHeight||target.width===0)return;
   done.current=true;observer?.disconnect();
   // On the FAQ, the landing point enters the viewport only when scrolled into view.
   const startX=logo?Math.min(innerWidth-target.width,Math.max(0,logo.right-target.width)):target.left;
   const startY=logo&&logo.bottom>0&&logo.top<innerHeight?Math.max(0,logo.top+logo.height*.42):8;
   const dx=startX-target.left,dy=Math.min(-1,startY-target.top);
   // Animate translate independently of the orbit SVG and button hover transform.
   animation=el.animate([{translate:dx+"px "+dy+"px"},{translate:"0px 0px"}],{duration:2650,easing:"cubic-bezier(.16,1,.3,1)",fill:"none"});
   // JOBLY's independent, subtle scale overshoot.
   settle=el.animate([{scale:"0.94",offset:0},{scale:"1.06",offset:.5},{scale:"1",offset:1}],{duration:2650,easing:"ease-out",fill:"none"});
   animation.finished.catch(()=>{});settle.finished.catch(()=>{});
   animation.oncancel=()=>settle?.cancel();
  };
  const measure=()=>{frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(start)})};
  if(paused||mq.matches){stop();return}
  if(typeof IntersectionObserver!=="undefined"){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))measure()},{threshold:.15});observer.observe(el)}else measure();
  const visibility=()=>{if(document.hidden)stop()};
  mq.addEventListener("change",stop);document.addEventListener("visibilitychange",visibility);el.addEventListener("focus",stop);el.addEventListener("pointerdown",stop);window.addEventListener("resize",stop);
  return()=>{live=false;observer?.disconnect();cancelAnimationFrame(frame);animation?.cancel();settle?.cancel();mq.removeEventListener("change",stop);document.removeEventListener("visibilitychange",visibility);el.removeEventListener("focus",stop);el.removeEventListener("pointerdown",stop);window.removeEventListener("resize",stop)};
 },[ref,paused]);
}
