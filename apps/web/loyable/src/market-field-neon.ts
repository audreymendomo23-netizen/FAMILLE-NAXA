import {useEffect} from "react";
// A single decorative SVG follows the focused control; no wrapper, layout or form-value changes.
export function useMarketFieldNeon(){
 useEffect(()=>{
  const root=document.querySelector<HTMLElement>(".market-root"),header=root?.querySelector<HTMLElement>(".market-header");if(!root)return;
  const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
  svg.classList.add("market-field-neon");svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");svg.dataset.active="false";
  const traces=["#082A5D","#E89A67","#24854B","#F4BC8D"].map((color,i)=>{const rect=document.createElementNS(ns,"rect");rect.classList.add("market-neon-trace");rect.setAttribute("pathLength","100");rect.setAttribute("stroke",color);rect.style.setProperty("--neon-offset",String(i*8));svg.append(rect);return rect});
  root.append(svg);
  const selector='input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="range"]):not([type="file"]):not([type="color"]),textarea,select,[contenteditable="true"]';
  let active:HTMLElement|null=null,frame=0,last="";
  const headerSize=()=>{if(header)root.style.setProperty("--market-header-height",Math.ceil(header.getBoundingClientRect().height)+"px")};
  const observer=typeof ResizeObserver!=="undefined"&&header?new ResizeObserver(headerSize):null;if(header)observer?.observe(header);headerSize();
  const update=()=>{if(!active||!active.isConnected||document.activeElement!==active){active=null;svg.dataset.active="false";frame=0;return}
   const b=active.getBoundingClientRect(),h=header?.getBoundingClientRect().bottom??0;
   const visible=b.width>0&&b.height>0&&b.bottom>Math.max(0,h)&&b.top<innerHeight&&b.right>0&&b.left<innerWidth;
   const radius=Math.max(0,parseFloat(getComputedStyle(active).borderTopLeftRadius)||0);
   const clipTop=Math.max(0,h-b.top+3),clipBottom=Math.max(0,b.bottom-innerHeight+3);
   const key=[b.left,b.top,b.width,b.height,radius,visible,clipTop,clipBottom].join(",");
   if(key!==last){last=key;svg.style.left=(b.left-3)+"px";svg.style.top=(b.top-3)+"px";svg.style.width=(b.width+6)+"px";svg.style.height=(b.height+6)+"px";svg.setAttribute("viewBox",`0 0 ${b.width+6} ${b.height+6}`);svg.style.clipPath=clipTop||clipBottom?`inset(${clipTop}px -5px ${clipBottom}px -5px)`:"none";
    for(const rect of traces){rect.setAttribute("x","3");rect.setAttribute("y","3");rect.setAttribute("width",String(b.width));rect.setAttribute("height",String(b.height));rect.setAttribute("rx",String(Math.min(radius,b.height/2,b.width/2)))}svg.dataset.active=String(visible)}
   frame=requestAnimationFrame(update);
  };
  const focus=(e:FocusEvent)=>{if(!(e.target instanceof HTMLElement)||!e.target.matches(selector)||e.target.matches(":disabled,[readonly]"))return;active=e.target;last="";cancelAnimationFrame(frame);update()};
  const blur=(e:FocusEvent)=>{if(e.target!==active)return;active=null;cancelAnimationFrame(frame);frame=0;svg.dataset.active="false";last=""};
  root.addEventListener("focusin",focus);root.addEventListener("focusout",blur);window.addEventListener("resize",headerSize);
  return()=>{cancelAnimationFrame(frame);observer?.disconnect();root.removeEventListener("focusin",focus);root.removeEventListener("focusout",blur);window.removeEventListener("resize",headerSize);svg.remove();root.style.removeProperty("--market-header-height")};
 },[]);
}
