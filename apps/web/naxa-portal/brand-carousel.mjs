import {tr} from './i18n.mjs';
// Native scroll-snap enhancement: existing logos and links remain the source of truth.
export function mountBrandCarousel({lang,reduced}){
 const en=lang==='en',L=(fr,eng)=>lang==='ar'?tr(fr,'ar'):en?eng:fr;
 for(const [index,track] of [...document.querySelectorAll('.brand-gallery')].entries()){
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
