// Lamp-driven ambient lighting. The exact theme state commits once, under the short dimming veil.
let active:(()=>void)|null=null;
export function revealOwnerTheme(anchor:HTMLElement,commit:()=>void){
 const root=document.documentElement,reduced=matchMedia("(prefers-reduced-motion: reduce)");
 active?.();
 if(reduced.matches||document.hidden||typeof Element.prototype.animate!=="function"){commit();return}
 const r=anchor.getBoundingClientRect(),x=Math.max(0,Math.min(innerWidth,r.left+r.width/2)),y=Math.max(0,Math.min(innerHeight,r.top+r.height/2));
 const veil=document.createElement("div");veil.className="vp-light-veil";veil.setAttribute("aria-hidden","true");veil.style.setProperty("--vp-light-x",x+"px");veil.style.setProperty("--vp-light-y",y+"px");
 root.dataset.ownerThemeTransition="active";root.dataset.ownerLightPhase="dimming";document.body.append(veil);
 let committed=false,closed=false,timer=0,guard=0;let animation:Animation|undefined;
 const update=()=>{if(!committed){committed=true;commit()}};
 const finish=()=>{if(closed)return;closed=true;clearTimeout(timer);clearTimeout(guard);animation?.cancel();update();veil.remove();reduced.removeEventListener("change",stop);document.removeEventListener("visibilitychange",stop);if(active===finish){active=null;delete root.dataset.ownerThemeTransition;delete root.dataset.ownerLightPhase}};
 const stop=()=>{if(reduced.matches||document.hidden)finish()};
 active=finish;reduced.addEventListener("change",stop);document.addEventListener("visibilitychange",stop);
 animation=veil.animate([{opacity:0},{opacity:.94,offset:.43},{opacity:.94,offset:.52},{opacity:0}],{duration:680,easing:"ease-in-out",fill:"both"});
 timer=window.setTimeout(()=>{update();root.dataset.ownerLightPhase="relighting"},310);
 guard=window.setTimeout(finish,850);animation.finished.then(finish,finish);
}
