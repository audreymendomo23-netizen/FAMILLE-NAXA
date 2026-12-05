// Anatomie SVG reprise de NAXA Pharmacie, Luciole.tsx blob a098f7b88b3e281b3ecdcb27b38c219c8ec5c3ff.
// Adaptateur Web sans React : aucune lecture des champs, aucune télémétrie.
export function mountLuciole({reduced}){
 const el=document.createElement('div');el.className='portal-luciole';el.setAttribute('aria-hidden','true');el.innerHTML=`<svg class="luciole-anatomy luciole-insect" viewBox="0 0 48 48" aria-hidden="true">
          <defs><linearGradient id="luciole-wing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4FFF9" stop-opacity=".92" /><stop offset=".55" stop-color="#A9FFD7" stop-opacity=".48" /><stop offset="1" stop-color="#8AF5C2" stop-opacity=".08" /></linearGradient><radialGradient id="luciole-abdomen"><stop offset="0" stop-color="#FFFBE0" /><stop offset=".42" stop-color="#FFE36A" /><stop offset="1" stop-color="#F5A623" stop-opacity=".2" /></radialGradient></defs>
          <ellipse class="luciole-wing luciole-wing-left" cx="18" cy="17" rx="10" ry="4.4" transform="rotate(-38 18 17)" /><ellipse class="luciole-wing luciole-wing-right" cx="28" cy="17" rx="10" ry="4.4" transform="rotate(38 28 17)" /><path class="luciole-wing-vein" d="M11 21 20 14M37 21 28 14" />
          <ellipse class="luciole-thorax" cx="24" cy="23" rx="4.1" ry="5.2" /><circle class="luciole-head" cx="24" cy="17.8" r="3.1" /><path class="luciole-antenna" d="M22 15.5 19.4 12M26 15.5 28.6 12" /><ellipse class="luciole-abdomen" cx="24" cy="30" rx="4.4" ry="7" /><ellipse class="luciole-glow-core" cx="24" cy="32" rx="2.8" ry="4.2" />
        </svg>`;document.body.append(el);
 const root=document.documentElement;let x=innerWidth*.5,y=innerHeight*.4,tx=x,ty=y,vx=0,vy=0,last=0,id=0,input=performance.now();
 const allowed=()=>!reduced.matches&&!root.classList.contains('motion-paused')&&!document.hidden;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function tick(now){id=0;if(!allowed())return;const dt=Math.min(40,last?now-last:16)/16;last=now;
  const idle=now-input;if(idle>30000){const r=document.querySelector('.site-header .wordmark')?.getBoundingClientRect();tx=r&&r.bottom>0?r.right+16:innerWidth-30;ty=r&&r.bottom>0?r.bottom-18:30;}
  else if(idle>2200){tx=innerWidth*(.5+.35*Math.cos(now*.00019));ty=innerHeight*(.40+.28*Math.sin(now*.00029));}
  vx=(vx+(tx-x)*.085*dt)*Math.pow(.78,dt);vy=(vy+(ty-y)*.085*dt)*Math.pow(.78,dt);x=clamp(x+vx*dt,24,Math.max(24,innerWidth-24));y=clamp(y+vy*dt,24,Math.max(24,innerHeight-24));el.style.transform='translate3d('+(x-24)+'px,'+(y-24)+'px,0)';id=requestAnimationFrame(tick);
 }
 function wake(){if(!allowed()){if(id)cancelAnimationFrame(id);id=0;el.hidden=true;return;}el.hidden=false;if(!id){last=0;id=requestAnimationFrame(tick);}}
 document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){tx=e.clientX+18;ty=e.clientY-18;input=performance.now();wake();}},{passive:true});
 document.addEventListener('focusin',e=>{if(e.target instanceof HTMLElement&&e.target.matches('a,button,input,textarea,select')){const r=e.target.getBoundingClientRect();tx=r.right;ty=r.top;input=performance.now();wake();}});
 document.addEventListener('pointerdown',()=>{if(allowed())el.animate([{filter:'drop-shadow(0 0 7px #ffe36a)'},{filter:'drop-shadow(0 0 20px #ffe36a)'},{filter:'drop-shadow(0 0 7px #ffe36a)'}],{duration:420});},{passive:true});
 reduced.addEventListener('change',wake);new MutationObserver(wake).observe(root,{attributes:true,attributeFilter:['class']});document.addEventListener('visibilitychange',wake);wake();
}
