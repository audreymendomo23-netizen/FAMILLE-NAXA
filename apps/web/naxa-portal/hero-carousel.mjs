import {tr} from './i18n.mjs';
// Native media, explicit five-second cadence, incoming image moves from left to right.
export function mountHeroCarousel({lang,reduced}){
 const area=document.querySelector('.hero-carousel');if(!area)return;
 const slides=[...area.querySelectorAll('[data-hero-slide]')],controls=area.querySelector('.hero-carousel-controls'),previous=area.querySelector('[data-hero-prev]'),next=area.querySelector('[data-hero-next]'),pause=area.querySelector('[data-hero-pause]'),position=area.querySelector('.hero-position');
 if(slides.length<2)return;controls.hidden=false;
 const en=lang==='en',L=(fr,eng)=>lang==='ar'?tr(fr,'ar'):en?eng:fr;
 let index=0,timer=null,finishTimer=null,paused=false,hover=false,focus=false,visible=true,transitioning=false;
 const blocked=()=>reduced.matches||document.documentElement.classList.contains('motion-paused');
 const stop=()=>{if(timer!==null){clearInterval(timer);timer=null;}};
 const finish=()=>{if(finishTimer!==null){clearTimeout(finishTimer);finishTimer=null;}for(let i=0;i<slides.length;i++){const s=slides[i];s.classList.remove('slide-in','slide-out');s.hidden=i!==index;s.dataset.active=String(i===index);}transitioning=false;};
 const paint=()=>{position.textContent=(index+1)+' / '+slides.length;const off=paused||blocked();pause.textContent=off?L('Reprendre','Resume'):L('Pause','Pause');pause.setAttribute('aria-pressed',String(off));pause.disabled=blocked();};
 const sync=()=>{stop();if(blocked()||document.hidden||!visible)finish();paint();if(!paused&&!blocked()&&!hover&&!focus&&visible&&!document.hidden)timer=setInterval(()=>step(1),5000);};
 function step(direction){if(transitioning)finish();const old=index;index=(index+direction+slides.length)%slides.length;if(old===index)return;const a=slides[old],b=slides[index];if(blocked()||document.hidden){finish();paint();return;}a.hidden=false;b.hidden=false;a.dataset.active='false';b.dataset.active='true';a.classList.add('slide-out');b.classList.add('slide-in');transitioning=true;finishTimer=setTimeout(finish,750);paint();}
 previous.addEventListener('click',()=>{step(-1);sync();});next.addEventListener('click',()=>{step(1);sync();});pause.addEventListener('click',()=>{paused=!paused;if(paused)finish();sync();});
 area.addEventListener('pointerenter',()=>{hover=true;sync();});area.addEventListener('pointerleave',()=>{hover=false;sync();});area.addEventListener('focusin',()=>{focus=true;sync();});area.addEventListener('focusout',e=>{focus=area.contains(e.relatedTarget);sync();});
 reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['class']});if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:.1}).observe(area);
 paint();sync();
}
