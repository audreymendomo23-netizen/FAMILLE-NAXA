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

// Progressive enhancement: same-page portfolio filter; all products remain visible without JavaScript.
const filters=[...document.querySelectorAll('.index [data-ecosystem]')],all=document.querySelector('.index [data-filter="all"]'),sections=[...document.querySelectorAll('.ecosystem')];
if(all&&filters.length&&sections.length){
 all.hidden=false;
 function select(id){for(const section of sections)section.hidden=id!=='all'&&section.id!==id;
 all.setAttribute('aria-pressed',String(id==='all'));
 for(const link of filters){const active=link.dataset.ecosystem===id;link.classList.toggle('active',active);if(active)link.setAttribute('aria-current','true');else link.removeAttribute('aria-current')}}
 for(const link of filters)link.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();select(link.dataset.ecosystem)});
 all.addEventListener('click',()=>select('all'));
 document.querySelectorAll('a[href="#solutions"]').forEach(link=>link.addEventListener('click',()=>select('all')));
}
