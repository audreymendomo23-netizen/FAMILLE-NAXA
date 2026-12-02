// Adapted from NAXA portal motion V4: intersection threshold, easing and durations.
export function mountLoyableMotion(root){
 if(!root||!('IntersectionObserver' in window))return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'), seen=new WeakSet();
 const selector='.market-root h1,.market-root h2,.market-root h3,.market-root section>p,.market-root .market-grid>article,.market-editorial-end figure,.market-root footer>div,.market-root footer>p,.market-root .market-search,.market-root .market-find-assist>button,.loyable-shell h1,.loyable-shell h2,.loyable-shell h3,.loyable-shell .workspace-zone>section,.loyable-site-footer';
 const io=new IntersectionObserver(entries=>{for(const e of entries){const n=e.target,repeat=Boolean(n.closest('.market-root'));if(!e.isIntersecting||e.intersectionRatio===0){if(repeat)n.classList.remove('reveal-visible','motion-heading','motion-media','motion-copy');continue}if(e.intersectionRatio<.08)continue;if(!repeat)io.unobserve(n);if(reduced.matches||document.hidden)continue;n.classList.add('reveal-visible',n.matches('h1,h2,h3')?'motion-heading':n.matches('figure')?'motion-media':'motion-copy')}},{threshold:[0,.08],rootMargin:'0px 0px -5% 0px'});
 const register=n=>{for(const el of [...(n.matches?.(selector)?[n]:[]),...(n.querySelectorAll?.(selector)??[])]){if(seen.has(el)||el.closest('.market-ai-panel'))continue;seen.add(el);io.observe(el)}};
 register(root);new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1)register(n)}).observe(root,{childList:true,subtree:true});
}
