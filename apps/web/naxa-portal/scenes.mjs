// Shared visual choreography for all routes, independent of business logic.
export function mountScenes({reduced}){
 const root=document.documentElement,main=document.querySelector('main');if(!main)return;
 const allowed=()=>!reduced.matches&&!root.classList.contains('motion-paused')&&!document.hidden;
 const progress=document.createElement('div');progress.className='scene-progress';progress.setAttribute('aria-hidden','true');progress.append(document.createElement('span'));document.body.append(progress);
 const track=progress.firstElementChild;
 let scheduled=0;
 function update(){scheduled=0;const max=document.documentElement.scrollHeight-innerHeight;track.style.transform='scaleX('+Math.max(0,Math.min(1,max>0?scrollY/max:1))+')';}
 function request(){if(!scheduled)scheduled=requestAnimationFrame(update);}
 addEventListener('scroll',request,{passive:true});addEventListener('resize',request,{passive:true});request();
 const intro=main.querySelector('.page-intro,.product-opening,.career-hero,.hero:not(.corporate-hero),.role-hero')||main.querySelector('h1')?.parentElement;
 if(document.body.dataset.layout!=='home'&&intro){
  intro.classList.add('scene-intro');
  const network=document.createElement('div');network.className='scene-network';network.setAttribute('aria-hidden','true');
  for(let i=0;i<5;i++){const row=document.createElement('span');row.className='scene-stream';row.style.setProperty('--i',i);row.textContent='0101 0010 1101 0100 1011 0011 0101';network.append(row);}
  intro.prepend(network);
 }
 const sections=[...main.children].filter(n=>n.matches('section,article,.solution-stories,.access-directory,form')&&!n.matches('.living-orbit,.hero,.product-opening,.career-hero'));sections.push(...main.querySelectorAll('.vr-experience > section:not(.vr-hero)'));
 const footer=document.querySelector('.site-footer');if(footer)sections.push(footer);
 sections.forEach(n=>n.classList.add('scene-chapter'));
 // Element-level reveals are managed exclusively by mountMotion.
 // Preserve true href, modifier keys, keyboard behavior and normal direct/deep links.
 // Cross-document View Transitions are already supplied by the existing motion engine.
 root.classList.add('scenes-ready');
}
