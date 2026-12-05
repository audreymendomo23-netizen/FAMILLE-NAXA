// Marketplace-inspired rotation. No entrance animations; content is visible before JS.
const frames=[...document.querySelectorAll('.hero-frame')],pause=document.querySelector('.photo-pause');
if(frames.length>1&&pause){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let index=0,timer,paused=false;
 function stop(){clearInterval(timer)}
 function start(){stop();if(paused||reduced.matches||document.hidden)return;timer=setInterval(()=>{const next=(index+1)%frames.length;if(!frames[next].complete||!frames[next].naturalWidth)return;frames[index].classList.remove('current');frames[next].classList.add('current');index=next},5000)}
 function refresh(){pause.hidden=reduced.matches;pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Reprendre le défilement':'Mettre en pause';start()}
 pause.addEventListener('click',()=>{paused=!paused;refresh()});
 reduced.addEventListener('change',refresh);document.addEventListener('visibilitychange',start);refresh();
}
