import React,{useEffect,useRef,useState} from "react";
type Locale="fr"|"en"|"ff-CM"|"ar";
const duration=1150;
// Decorative interpolation only. Never change the model, totals, labels or chart values.
export function OwnerCountUp({value,locale,suffix=""}:{value:number|null,locale:Locale,suffix?:string}){
 const target=value!==null&&Number.isSafeInteger(value)&&value>=0?value:null;
 const node=useRef<HTMLSpanElement>(null);
 const [frame,setFrame]=useState<{target:number|null,n:number,state:"ready"|"running"|"done"}>({target:null,n:0,state:"ready"});
 const actual=frame.target===target?frame.n:target;
 const state=target===null?"unavailable":target===0?"done":frame.target===target?frame.state:"ready";
 useEffect(()=>{
  if(target===null||target===0)return;
  const el=node.current,card=el?.closest(".vp-metrics>div");
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf=0,started=false,disposed=false;let observer:MutationObserver|undefined;
  const finish=()=>{if(disposed)return;cancelAnimationFrame(raf);observer?.disconnect();started=true;setFrame({target,n:target,state:"done"})};
  function start(){
   if(disposed||started)return;
   if(reduced.matches||document.hidden||card?.getAttribute("data-owner-reveal")==="instant"){finish();return}
   if(card&&card.getAttribute("data-owner-reveal")!=="seen")return;
   started=true;observer?.disconnect();setFrame({target,n:0,state:"running"});
   let origin:number|undefined;
   const tick=(now:number)=>{
    if(disposed)return;
    if(origin===undefined)origin=now;
    const p=Math.min(1,(now-origin)/duration);
    // Ease out without overshooting, and use the exact integer at completion.
    if(p===1){finish();return}
    const n=Math.min(target-1,Math.floor(target*(1-Math.pow(1-p,3))));
    setFrame({target,n,state:"running"});raf=requestAnimationFrame(tick);
   };
   raf=requestAnimationFrame(tick);
  }
  const preference=()=>{if(reduced.matches||document.hidden)finish()};
  reduced.addEventListener("change",preference);document.addEventListener("visibilitychange",preference);
  if(card&&typeof MutationObserver!=="undefined"){observer=new MutationObserver(start);observer.observe(card,{attributes:true,attributeFilter:["data-owner-reveal"]})}
  if(!("IntersectionObserver" in window)){finish()}else{start()}
  return()=>{disposed=true;cancelAnimationFrame(raf);observer?.disconnect();reduced.removeEventListener("change",preference);document.removeEventListener("visibilitychange",preference)};
 },[target]);
 const fmt=new Intl.NumberFormat(locale==="ff-CM"?"fr-CM":locale,{maximumFractionDigits:0});
 const final=target===null?"—":fmt.format(target)+suffix;
 const display=actual===null?"—":fmt.format(actual)+suffix;
 return <span ref={node} className="vp-owner-count" role="img" aria-label={final} data-count-value={actual??undefined} data-count-state={state} data-count-final={final}><span className="vp-count-display" aria-hidden="true">{display}</span></span>
}
