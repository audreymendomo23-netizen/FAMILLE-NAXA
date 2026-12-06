// Shared, progressive motion choreography for every route. Content is never concealed while waiting for JS.
export function mountMotion({reduced}){
 const root=document.documentElement,allowed=()=>!reduced.matches&&!root.classList.contains('motion-paused')&&!document.hidden;
 const observed=new WeakSet(),active=new Map(),counters=new Map();
 const selector='main h1, main h2, main h3, main p, main figure, main figcaption, main .story-mark, main .product-logo, main .action, main .editorial-link, main button, main label, main legend, main input, main select, main textarea, main details, main .directory-row, main .sector-row, main .feature-lines li, main .guide-list li, main .usage-flow>div, main .access-row, main .career-opening, main .experience-scene, main .experience-path, main .product-faq details, main tr, main .jobly-figures dd, main .industry-result, main .identity-number, main .brand-gallery li, main .brand-controls, .site-footer h2, .site-footer .wordmark, .site-footer nav a, .site-footer p';
 const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const entry of entries){if(!entry.isIntersecting)continue;const node=entry.target;observer.unobserve(node);if(!allowed())continue;
   node.classList.add('reveal-visible');if(node.matches('figure,.story-mark,.product-logo'))node.classList.add('motion-media');else if(node.matches('h1,h2,h3'))node.classList.add('motion-heading');else if(node.matches('button,.action,.editorial-link,input,select,textarea,label,legend'))node.classList.add('motion-control');else node.classList.add('motion-copy');
  }
 },{threshold:0.08,rootMargin:'0px 0px -5% 0px'}):null;
 const register=scope=>{if(!observer)return;const nodes=[...(scope.matches?.(selector)?[scope]:[]),...(scope.querySelectorAll?.(selector)??[])];for(const node of nodes){if(observed.has(node)||node.closest('.hero-carousel,.living-orbit,.brand-marquee,.premium-hero'))continue;observed.add(node);observer.observe(node);}};
 register(document);
 const dynamic=new MutationObserver(records=>{for(const r of records){if(r.type==='childList'){for(const node of r.addedNodes)if(node.nodeType===1)register(node);}else if(!r.target.hidden&&r.target.matches('.industry-result,#enquiry-output,#chat-panel,#primary-nav'))pulse(r.target,'motion-panel');}});
 for(const el of document.querySelectorAll('main,.site-header,.chat-widget'))dynamic.observe(el,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
 function pulse(node,kind){if(!allowed()||!node.animate)return;active.get(node)?.cancel();const frames=kind==='motion-panel'?[{opacity:.76,translate:'0 7px'},{opacity:1,translate:'0 0'}]:[{scale:'0.98'},{scale:'1'}];const a=node.animate(frames,{duration:kind==='motion-panel'?240:180,easing:'cubic-bezier(.2,.75,.2,1)'});active.set(node,a);a.onfinish=a.oncancel=()=>{if(active.get(node)===a)active.delete(node);};}
 document.addEventListener('click',e=>{const n=e.target.closest('button,summary,.action,.editorial-link');if(n)pulse(n,'motion-tap');});
 document.addEventListener('change',e=>{if(e.target.matches('input,select,textarea'))pulse(e.target,'motion-tap');});
 document.addEventListener('toggle',e=>{if(e.target.open&&e.target.matches('details'))pulse(e.target.querySelector('.nav-explore-links')??e.target,'motion-panel');},true);
 const numberObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const e of entries){if(!e.isIntersecting)continue;const node=e.target;numberObserver.unobserve(node);if(!allowed())continue;const final=node.textContent,target=Number(node.dataset.count),start=performance.now();const tick=now=>{const t=Math.min(1,(now-start)/750);if(!allowed()||t>=1){node.textContent=final;counters.delete(node);return;}node.textContent=Math.round(target*(1-Math.pow(1-t,3)));const state=counters.get(node);if(state)state.id=requestAnimationFrame(tick);};counters.set(node,{final,id:requestAnimationFrame(tick)});}}, {threshold:.5}):null;
 for(const node of document.querySelectorAll('[data-count]'))numberObserver?.observe(node);
 const cancel=()=>{if(allowed())return;for(const a of active.values())a.cancel();active.clear();for(const [node,state] of counters){cancelAnimationFrame(state.id);node.textContent=state.final;}counters.clear();};
 reduced.addEventListener('change',cancel);document.addEventListener('visibilitychange',cancel);new MutationObserver(cancel).observe(root,{attributes:true,attributeFilter:['class']});
 root.classList.add('motion-ready');
}
