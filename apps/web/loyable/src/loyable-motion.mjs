// Adapted from NAXA portal motion V4: intersection threshold, easing and durations.
export function mountLoyableMotion(root){
 if(!root||!('IntersectionObserver' in window))return;
 mountOwnerSequentialMotion(root);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'), seen=new WeakSet();
 const selector='.market-root h1,.market-root h2,.market-root h3,.market-root section>p,.market-root .market-grid>article,.market-editorial-end figure,.market-root footer>div,.market-root footer>p,.market-root .market-search,.market-root .market-find-assist>button,.loyable-shell h1,.loyable-shell h2,.loyable-shell h3,.loyable-shell .workspace-zone>section,.loyable-site-footer';
 const io=new IntersectionObserver(entries=>{for(const e of entries){const n=e.target,repeat=Boolean(n.closest('.market-root'));if(!e.isIntersecting||e.intersectionRatio===0){if(repeat)n.classList.remove('reveal-visible','motion-heading','motion-media','motion-copy');continue}if(e.intersectionRatio<.08)continue;if(!repeat)io.unobserve(n);if(reduced.matches||document.hidden)continue;n.classList.add('reveal-visible',n.matches('h1,h2,h3')?'motion-heading':n.matches('figure')?'motion-media':'motion-copy')}},{threshold:[0,.08],rootMargin:'0px 0px -5% 0px'});
 const register=n=>{for(const el of [...(n.matches?.(selector)?[n]:[]),...(n.querySelectorAll?.(selector)??[])]){if(seen.has(el)||el.closest('.market-ai-panel,.owner-private-shell .ok-content'))continue;seen.add(el);io.observe(el)}};
 register(root);new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1)register(n)}).observe(root,{childList:true,subtree:true});
}

// Owner-only persistent reveal. One queue, one start per interval, no re-hide.
function mountOwnerSequentialMotion(root){
 const scope='.owner-private-shell .ok-content';
 const selectors=[
  // Shell title and critical actions are always available immediately.
  '.owner-overview>h2','.vp-overview-filters','.vp-metrics>.owner-rent-photo','.vp-metrics>.vp-kpi',
  '.vp-insight>header','.vp-trend>div','.vp-attention-row','.vp-decision-centre>header',
  '.vp-decision-list>article','.vp-activity-list>li','.owner-shortcuts>a',
  '.vp-b5-intro>h3','.vp-b5-intro>p','.b5-fields>label','.b5-record',
  '.vp-membership-row','.vp-document-row','.vp-directory-row','.vp-service-item',
  '.workspace-zone section>h2','.workspace-zone section>h3','.workspace-zone section>h4',
  '.workspace-zone section>p','.workspace-zone section>nav','.workspace-zone section>form',
  '.workspace-zone section>label','.workspace-zone section>button',
  '.ok-board>h3','.ok-board>header','.ok-board>.vp-register-summary','.ok-board>.ok-filters',
  '.vp-register tbody>tr','.ok-column>h3','.ok-column>.ok-item'
 ].join(',');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'), pending=new Map(), visible=new Set();
 let timer=0, lastStart=-Infinity;
 const priority=el=>el.matches('h1')?0:el.matches('h2,h3,h4,header,.vp-heading-title>.vp-owner-kicker')?1:el.matches('nav,form,label,.vp-overview-filters,.ok-filters,button:not(.vp-directory-row):not(.ok-item)')?2:el.matches('.vp-kpi,.owner-rent-photo,.vp-trend>div')?3:4;
 const eligible=el=>el.isConnected&&el.closest(scope)&&!el.closest('[hidden],dialog,.ok-detail,[role="alert"],[role="status"],[aria-live]:not(.vp-register-summary)')&&el.getClientRects().length>0;
 function reveal(el,animate){
  pending.delete(el);visible.delete(el);io.unobserve(el);
  if(!el.isConnected)return;
  if(animate){el.dataset.ownerRevealAt=String(performance.now());el.dataset.ownerReveal=el.dataset.ownerReveal==='pending-control'?'seen-control':'seen';}
  else {el.dataset.ownerReveal='instant';}
 }
 function drain(){
  timer=0;
  for(const el of pending.keys())if(!el.isConnected){pending.delete(el);visible.delete(el);io.unobserve(el)}
  if(reduced.matches||document.hidden){for(const el of [...pending.keys()])reveal(el,false);return}
  const candidates=[...visible].filter(el=>pending.has(el)&&eligible(el));
  if(!candidates.length)return;
  const now=performance.now();
  const nextAt=lastStart+110;
  if(now<nextAt){timer=setTimeout(drain,Math.ceil(nextAt-now));return}
  // Prefer the visible upper content band, then semantic hierarchy, then gentle variation among peers.
  const band=el=>Math.max(0,Math.floor(el.getBoundingClientRect().top/120));
  candidates.sort((a,b)=>band(a)-band(b)||priority(a)-priority(b)||pending.get(a)-pending.get(b));
  lastStart=now;reveal(candidates[0],true);
  if(visible.size)timer=setTimeout(drain,110+Math.floor(Math.random()*31));
 }
 function schedule(){if(!timer&&visible.size)timer=setTimeout(drain,0)}
 const io=new IntersectionObserver(entries=>{
  for(const e of entries){if(!pending.has(e.target))continue;if(e.isIntersecting&&e.intersectionRatio>0)visible.add(e.target);else visible.delete(e.target)}
  schedule();
 },{threshold:[0,.01]});
 function register(node){
  const candidates=[...(node.matches?.(selectors)?[node]:[]),...(node.querySelectorAll?.(selectors)??[])];
  for(const el of candidates){
   if(!el.closest(scope)||el.dataset.ownerReveal||el.closest('dialog,.ok-detail,.vp-profile-photo,.vp-heading-actions,.vp-task-nav,[role="alert"],[role="status"],[aria-live]:not(.vp-register-summary)'))continue;
   // Controls, forms and live regions remain visible; animate only a decorative layer on interactive records.
   const decorative=el.matches('.vp-trend>div,.vp-attention-row,.vp-directory-row,.vp-service-item,.ok-column>.ok-item,.vp-register tbody>tr,.vp-membership-row,.vp-document-row,.owner-shortcuts>a,.b5-record,.vp-decision-list>article');
   const interactive=el.matches('button,nav,form,label,a[href],.vp-overview-filters,.ok-filters')||el.querySelector('button,input,select,textarea,a[href]');
   if(interactive&&!decorative){el.dataset.ownerReveal='instant';continue}
   const parent=el.parentElement?.closest(selectors);
   if(parent&&parent.closest(scope)&&parent.dataset.ownerReveal!=='instant')continue;
   if(reduced.matches||document.hidden){el.dataset.ownerReveal='instant';continue}
   el.dataset.ownerReveal=decorative?'pending-control':'pending';pending.set(el,Math.random());io.observe(el);
  }
 }
 function revealForInteraction(event){
  const el=event.target instanceof Element?event.target.closest('[data-owner-reveal="pending"],[data-owner-reveal="pending-control"]'):null;
  if(el)reveal(el,false);
 }
 function flush(){if(timer){clearTimeout(timer);timer=0}for(const el of [...pending.keys()])reveal(el,false)}
 root.addEventListener('focusin',revealForInteraction,true);
 root.addEventListener('pointerdown',revealForInteraction,true);
 reduced.addEventListener('change',()=>{if(reduced.matches)flush()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
 register(root);
 new MutationObserver(records=>{
  for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1)register(n);
  for(const el of pending.keys())if(!el.isConnected){pending.delete(el);visible.delete(el);io.unobserve(el)}
 }).observe(root,{childList:true,subtree:true});
}
