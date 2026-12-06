// Visual-only, same-document theme switch. No navigation, network or persistence changes.
type Transition={ready:Promise<void>,finished:Promise<void>,updateCallbackDone:Promise<void>,skipTransition:()=>void};
let active:Transition|null=null;
export function revealOwnerTheme(anchor:HTMLElement,commit:()=>void){
 const root=document.documentElement;
 const doc=document as Document&{startViewTransition?:(update:()=>void)=>Transition};
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 // A rapid second toggle must still commit the requested theme, not be ignored.
 if(active){active.skipTransition();active=null;root.removeAttribute("data-owner-theme-transition");commit();return}
 if(reduced.matches||document.hidden||typeof doc.startViewTransition!=="function"){commit();return}
 const r=anchor.getBoundingClientRect(),x=Math.max(0,Math.min(innerWidth,r.left+r.width/2)),y=Math.max(0,Math.min(innerHeight,r.top+r.height/2));
 const radius=Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)))+2;
 root.style.setProperty("--vp-theme-x",x+"px");root.style.setProperty("--vp-theme-y",y+"px");root.style.setProperty("--vp-theme-radius",radius+"px");
 root.dataset.ownerThemeTransition="active";
 let committed=false;
 const update=()=>{if(!committed){committed=true;commit()}};
 let transition:Transition;
 try{transition=doc.startViewTransition(update)}catch{root.removeAttribute("data-owner-theme-transition");update();return}
 active=transition;
 const stop=()=>{if(reduced.matches||document.hidden)transition.skipTransition()};
 reduced.addEventListener("change",stop);document.addEventListener("visibilitychange",stop);
 transition.ready.catch(()=>{});
 transition.updateCallbackDone.catch(()=>{});
 const cleanup=()=>{reduced.removeEventListener("change",stop);document.removeEventListener("visibilitychange",stop);if(active===transition){active=null;root.removeAttribute("data-owner-theme-transition");for(const name of ["--vp-theme-x","--vp-theme-y","--vp-theme-radius"])root.style.removeProperty(name)}};
 transition.finished.then(cleanup,cleanup);
}
