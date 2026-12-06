// Shared, progressive motion choreography for every route. Content is never concealed while waiting for JS.
export function mountMotion({reduced}){
 const root=document.documentElement,allowed=()=>!reduced.matches&&!root.classList.contains('motion-paused')&&!document.hidden;
 const observed=new WeakSet(),active=new Map(),counters=new Map(),pending=new Set(),revealing=new Map();
 // One owner per visual unit: never fade a parent and its children at the same time.
 const groups='.vr-row,.vr-project,.vr-steps>div,.vr-vision-art,figure,.directory-row,.sector-row,.feature-lines li,.guide-list li,.usage-flow>div,.access-row,.career-opening,.experience-scene,.experience-path,details,tr,.brand-gallery li,.identity-number,.role-missions li,.career-value-grid article,.career-field-list li,.solution-story';
 const leaf='h1,h2,h3,h4,h5,h6,p,figcaption,.story-mark,.product-logo,.action,.editorial-link,.vr-link,.vr-pill,button,label,legend,input,select,textarea,li,.jobly-figures dd,.industry-result,.brand-controls';
 const excluded='.hero-carousel,.living-orbit,.brand-marquee,.premium-hero,.vr-hero,.scene-network,.chat-widget,[hidden],noscript';
 const selectors=groups+','+leaf;
 const duration=900,stagger=120;
 function classify(node){
  if(node.matches('figure,.story-mark,.product-logo,.vr-project,.vr-vision-art'))node.classList.add('motion-media');
  else if(node.matches('h1,h2,h3,h4,h5,h6'))node.classList.add('motion-heading');
  else if(node.matches('button,.action,.editorial-link,input,select,textarea,label,legend'))node.classList.add('motion-control');
  else node.classList.add('motion-copy');
 }
 function reveal(node,animate=false,delay=0){
  if(!pending.has(node))return;
  pending.delete(node);observer?.unobserve(node);node.classList.remove('scroll-reveal-pending');node.classList.add('reveal-visible');
  if(!animate||!allowed()||!node.animate||node.contains(document.activeElement))return;
  const opacity=getComputedStyle(node).opacity;
  const a=node.animate([{opacity:0},{opacity}],{duration,delay,easing:'cubic-bezier(.22,.61,.36,1)',fill:'backwards'});
  revealing.set(node,a);node.classList.add('scroll-reveal-in');
  a.onfinish=a.oncancel=()=>{if(revealing.get(node)===a){revealing.delete(node);node.classList.remove('scroll-reveal-in');}};
 }
 const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  const visible=entries.filter(e=>e.isIntersecting&&pending.has(e.target)).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top||a.boundingClientRect.left-b.boundingClientRect.left);
  visible.forEach((e,i)=>reveal(e.target,true,Math.min(i,4)*stagger));
 },{threshold:0,rootMargin:'0px 0px -10% 0px'}):null;
 const register=scope=>{
  if(!observer)return;
  const nodes=[...(scope.matches?.(selectors)?[scope]:[]),...(scope.querySelectorAll?.(selectors)??[])];
  for(const node of nodes){
   if(observed.has(node)||!node.closest('main,.site-footer')||node.closest(excluded)||node.parentElement?.closest(groups))continue;
   const rect=node.getBoundingClientRect();if(!rect.width||!rect.height)continue;
   observed.add(node);classify(node);node.classList.add('scroll-reveal-unit');
   // Already visible content, keyboard focus and restored scroll positions never flash or disappear.
   if(!allowed()||rect.top<innerHeight||node.contains(document.activeElement)){node.classList.add('reveal-visible');continue;}
   pending.add(node);node.classList.add('scroll-reveal-pending');observer.observe(node);
  }
 };
 register(document);
 const dynamic=new MutationObserver(records=>{for(const r of records){if(r.type==='childList'){for(const node of r.addedNodes)if(node.nodeType===1)register(node);}else if(!r.target.hidden){register(r.target);if(r.target.matches('.industry-result,#enquiry-output,#chat-panel,#primary-nav'))pulse(r.target,'motion-panel');}}});
 for(const el of document.querySelectorAll('main,.site-header,.chat-widget'))dynamic.observe(el,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
 document.addEventListener('focusin',e=>{const unit=e.target.closest('.scroll-reveal-unit');if(unit){reveal(unit,false);revealing.get(unit)?.cancel();}});
 // Links and programmatic navigation can move directly to a deep section.
 addEventListener('hashchange',()=>{const target=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(target)for(const node of [...pending])if(target.contains(node)||node.contains(target))reveal(node,false);});
 function pulse(node,kind){if(!allowed()||!node.animate)return;active.get(node)?.cancel();const frames=kind==='motion-panel'?[{opacity:.76,translate:'0 7px'},{opacity:1,translate:'0 0'}]:[{scale:'0.98'},{scale:'1'}];const a=node.animate(frames,{duration:kind==='motion-panel'?240:180,easing:'cubic-bezier(.2,.75,.2,1)'});active.set(node,a);a.onfinish=a.oncancel=()=>{if(active.get(node)===a)active.delete(node);};}
 document.addEventListener('click',e=>{const n=e.target.closest('button,summary,.action,.editorial-link');if(n)pulse(n,'motion-tap');});
 document.addEventListener('change',e=>{if(e.target.matches('input,select,textarea'))pulse(e.target,'motion-tap');});
 document.addEventListener('toggle',e=>{if(e.target.open&&e.target.matches('details'))pulse(e.target.querySelector('.nav-explore-links')??e.target,'motion-panel');},true);
 const numberObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const e of entries){if(!e.isIntersecting)continue;const node=e.target;numberObserver.unobserve(node);if(!allowed())continue;const final=node.textContent,target=Number(node.dataset.count),start=performance.now();const tick=now=>{const t=Math.min(1,(now-start)/750);if(!allowed()||t>=1){node.textContent=final;counters.delete(node);return;}node.textContent=Math.round(target*(1-Math.pow(1-t,3)));const state=counters.get(node);if(state)state.id=requestAnimationFrame(tick);};counters.set(node,{final,id:requestAnimationFrame(tick)});}}, {threshold:.5}):null;
 for(const node of document.querySelectorAll('[data-count]'))numberObserver?.observe(node);
 const cancel=()=>{if(allowed())return;for(const node of [...pending])reveal(node,false);for(const a of revealing.values())a.cancel();revealing.clear();for(const a of active.values())a.cancel();active.clear();for(const [node,state] of counters){cancelAnimationFrame(state.id);node.textContent=state.final;}counters.clear();};
 reduced.addEventListener('change',cancel);document.addEventListener('visibilitychange',cancel);new MutationObserver(cancel).observe(root,{attributes:true,attributeFilter:['class']});
 root.classList.add('motion-ready');
}
