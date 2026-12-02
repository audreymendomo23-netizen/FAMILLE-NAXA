import {useCallback,useEffect,useRef} from "react";
// Marketplace-only scrolling for in-page links and listing details.
// Explicit nominal reference 350ms; the browser's original native smooth-scroll duration is not configurable.
const DURATION=700;
export function useMarketScroll(paused:boolean){
 const frame=useRef<number|null>(null);const pause=useRef(paused);pause.current=paused;
 const stop=useCallback(()=>{if(frame.current!==null){cancelAnimationFrame(frame.current);frame.current=null}},[]);
 const scroll=useCallback((target:HTMLElement)=>{
  stop();const top=Math.max(0,Math.min(target.getBoundingClientRect().top+window.scrollY-(parseFloat(getComputedStyle(target).scrollMarginBlockStart)||0),document.documentElement.scrollHeight-window.innerHeight));
  if(pause.current||matchMedia("(prefers-reduced-motion: reduce)").matches){window.scrollTo({top,behavior:"instant"});return}
  const from=window.scrollY,start=performance.now();
  const step=(now:number)=>{const t=Math.min(1,(now-start)/DURATION),e=t*t*(3-2*t);window.scrollTo({top:from+(top-from)*e,behavior:"instant"});frame.current=t<1?requestAnimationFrame(step):null};
  frame.current=requestAnimationFrame(step);
 },[stop]);
 useEffect(()=>{
  const onClick=(e:MouseEvent)=>{if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||!(e.target instanceof Element))return;const a=e.target.closest<HTMLAnchorElement>(".market-root a[href^='#']");if(!a||a.target||a.hasAttribute("download"))return;const hash=a.hash;if(!hash)return;let id:string;try{id=decodeURIComponent(hash.slice(1))}catch{return}const target=document.getElementById(id);if(!target)return;e.preventDefault();if(location.hash!==hash)history.pushState(null,"",hash);scroll(target);};
  const onKey=(e:KeyboardEvent)=>{if(["ArrowUp","ArrowDown","PageUp","PageDown","Home","End"," "].includes(e.key))stop()};
  const mq=matchMedia("(prefers-reduced-motion: reduce)");
  document.addEventListener("click",onClick);window.addEventListener("wheel",stop,{passive:true});window.addEventListener("touchstart",stop,{passive:true});window.addEventListener("pointerdown",stop,{passive:true});window.addEventListener("keydown",onKey);window.addEventListener("popstate",stop);mq.addEventListener("change",stop);
  return()=>{stop();document.removeEventListener("click",onClick);window.removeEventListener("wheel",stop);window.removeEventListener("touchstart",stop);window.removeEventListener("pointerdown",stop);window.removeEventListener("keydown",onKey);window.removeEventListener("popstate",stop);mq.removeEventListener("change",stop)};
 },[scroll,stop]);useEffect(()=>{if(paused)stop()},[paused,stop]);
 return scroll
}
