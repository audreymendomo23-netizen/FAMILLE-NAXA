import {tr} from './i18n.mjs';
// Native scroll-snap enhancement: existing logos and links remain the source of truth.
export function mountBrandCarousel({lang,reduced}){
 const en=lang==='en',L=(fr,eng)=>lang==='ar'?tr(fr,'ar'):en?eng:fr;
 for(const track of document.querySelectorAll('.brand-marquee'))mountContinuousBrand(track,{lang,reduced});
 for(const [index,track] of [...document.querySelectorAll('.brand-gallery:not(.brand-marquee)')].entries()){
  if(track.children.length<2)continue;
  const id='brand-track-'+index;track.id=id;track.classList.add('brand-track');
  const controls=document.createElement('div');controls.className='brand-controls';
  const button=(label,text)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',label);b.setAttribute('aria-controls',id);controls.append(b);return b;};
  const previous=button(L('Solution précédente','Previous solution'),'←');
  const next=button(L('Solution suivante','Next solution'),'→');
  const pause=button(L('Suspendre le défilement des solutions','Pause solution carousel'),L('Pause','Pause'));
  track.before(controls);
  let paused=false,hover=false,focused=false,visible=false,timer=null;
  const blocked=()=>reduced.matches||document.documentElement.classList.contains('motion-paused');
  function paint(){const stop=paused||blocked();pause.textContent=stop?L('Reprendre','Resume'):L('Pause','Pause');pause.setAttribute('aria-label',stop?L('Reprendre le défilement des solutions','Resume solution carousel'):L('Suspendre le défilement des solutions','Pause solution carousel'));pause.setAttribute('aria-pressed',String(stop));pause.disabled=blocked();}
  function step(direction){const max=track.scrollWidth-track.clientWidth;if(max<=1)return;const first=track.children[0];const stops=[...new Set([...track.children].map(n=>Math.max(0,Math.min(max,n.offsetLeft-first.offsetLeft))).concat(max))];const current=track.scrollLeft;const target=direction>0?(stops.find(n=>n>current+3)??0):([...stops].reverse().find(n=>n<current-3)??max);track.scrollTo({left:target,behavior:blocked()?'instant':'smooth'});}
  function sync(){paint();if(timer!==null){clearInterval(timer);timer=null;}if(!paused&&!blocked()&&!hover&&!focused&&visible&&!document.hidden&&track.scrollWidth>track.clientWidth+1)timer=setInterval(()=>step(1),4200);}
  previous.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));pause.addEventListener('click',()=>{paused=!paused;sync();});
  const area=track.parentElement;
  area.addEventListener('pointerenter',()=>{hover=true;sync();});area.addEventListener('pointerleave',()=>{hover=false;sync();});
  area.addEventListener('focusin',()=>{focused=true;sync();});area.addEventListener('focusout',e=>{focused=area.contains(e.relatedTarget);sync();});
  track.addEventListener('pointerdown',()=>{paused=true;sync();},{passive:true});
  document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:.4}).observe(track);
  if('ResizeObserver' in window)new ResizeObserver(sync).observe(track);
  sync();
 }
}

// Continuous rightward marquee: the second copy makes each seam visually identical.
// Real links remain in the original list; copies are excluded from keyboard and screen-reader traversal.
function mountContinuousBrand(track,{lang,reduced}){
 const items=[...track.children];if(items.length<2)return;
 const L=(fr,en,ar)=>lang==='ar'?ar:lang==='en'?en:fr;
 const root=document.documentElement,control=document.createElement('div'),button=document.createElement('button');
 track.id='brand-continuous';control.className='marquee-controls';button.type='button';button.setAttribute('aria-controls',track.id);control.append(button);track.before(control);
 const clones=items.map(item=>{const clone=item.cloneNode(true);clone.dataset.marqueeCopy='true';clone.setAttribute('aria-hidden','true');for(const el of clone.querySelectorAll('a,button,[tabindex]'))el.tabIndex=-1;return clone;});track.append(...clones);
 let width=0,position=0,visible=false,manualPause=false,focused=false,frame=0,last=0,initialized=false;
 const blocked=()=>reduced.matches||root.classList.contains('motion-paused');
 const running=()=>visible&&!document.hidden&&!manualPause&&!focused&&!blocked();
 function paint(){const stop=manualPause||blocked();button.textContent=stop?L('Reprendre','Resume','استئناف'):L('Pause','Pause','إيقاف مؤقت');button.setAttribute('aria-label',stop?L('Reprendre le défilement des logos','Resume scrolling logos','استئناف حركة الشعارات'):L('Suspendre le défilement des logos','Pause scrolling logos','إيقاف حركة الشعارات'));button.setAttribute('aria-pressed',String(stop));button.disabled=blocked();}
 function tick(now){frame=0;if(!running()||width<=0)return;const dt=last?Math.min(50,now-last):0;last=now;position-=dt*.038;if(position<0)position+=width;track.scrollLeft=position;frame=requestAnimationFrame(tick);}
 function sync(){paint();if(reduced.matches){for(const c of clones)c.hidden=true;initialized=false;}else{for(const c of clones)c.hidden=false;}if(!running()){if(frame)cancelAnimationFrame(frame);frame=0;last=0;return;}if(!frame&&width>0){last=0;frame=requestAnimationFrame(tick);}}
 function measure(){if(reduced.matches){sync();return;}const previous=width;width=clones[0].offsetLeft-items[0].offsetLeft;if(width>0){if(!initialized){position=width-.1;track.scrollLeft=position;initialized=true;}else if(previous&&previous!==width){position=position/previous*width;track.scrollLeft=position;}}sync();}
 button.addEventListener('click',()=>{manualPause=!manualPause;sync();});
 track.addEventListener('focusin',()=>{focused=true;sync();});
 track.addEventListener('focusout',e=>{if(track.contains(e.relatedTarget))return;focused=false;position=width?((track.scrollLeft%width)+width)%width:0;sync();});
 track.addEventListener('scroll',()=>{if(!running()&&width)position=((track.scrollLeft%width)+width)%width;},{passive:true});
 document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',measure);new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:.05}).observe(track);else visible=true;
 if('ResizeObserver' in window)new ResizeObserver(measure).observe(track);else addEventListener('resize',measure,{passive:true});
 track.classList.add('marquee-ready');measure();
}
