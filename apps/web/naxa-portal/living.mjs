import {mountLuciole} from './luciole.mjs';
import {orbitPoint,orbitRadii,clamp} from './living-geometry.mjs';
const NS='http://www.w3.org/2000/svg';
const svg=(tag,attrs={})=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
export function mountLiving({reduced}){
 const root=document.documentElement, paused=()=>reduced.matches||root.classList.contains('motion-paused')||document.hidden;
 mountLuciole({reduced});
 const stage=document.querySelector('.living-orbit');
 if(!stage)return;
 const field=stage.querySelector('.living-field'),wires=stage.querySelector('.living-wires'),nodes=[...stage.querySelectorAll('[data-orbit-node]')],core=stage.querySelector('.living-core');
 if(nodes.length!==13)return;
 let phase=0,time=0,last=0,frame=0,active=null,chosen=false,visible=true,transition=null,landing=null;
 const rays=nodes.map((node,i)=>{const line=svg('line',{class:'living-ray'}),bits=Array.from({length:4},(_,j)=>{const b=svg('text',{class:'living-bit','text-anchor':'middle'});b.textContent=(i+j)%2?'1':'0';return b;});wires.append(line,...bits);return {line,bits};});
 const circles=[svg('ellipse',{class:'living-ring'}),svg('ellipse',{class:'living-ring living-ring-inner'})];wires.prepend(...circles);
 function draw(now){
  const dt=last?clamp((now-last)/1000,0,.05):0;last=now;
  if(!paused()&&visible&&!chosen){time+=dt;if(!active)phase+=dt*.065;}
  const w=field.clientWidth,h=field.clientHeight;if(w&&h){
   wires.setAttribute('viewBox','0 0 '+w+' '+h);
   const center={x:w/2,y:h/2},{rx,ry,inner}=orbitRadii(w,h);
   circles.forEach((c,i)=>{c.setAttribute('cx',center.x);c.setAttribute('cy',center.y);c.setAttribute('rx',Math.max(0,rx*(i?inner:1)));c.setAttribute('ry',Math.max(0,ry*(i?inner:1)));c.setAttribute('visibility',i&&!inner?'hidden':'visible');});
   nodes.forEach((node,i)=>{const p=orbitPoint(i,nodes.length,w,h,phase),ray=rays[i];node.style.setProperty('--orbit-x',p.x+'px');node.style.setProperty('--orbit-y',p.y+'px');ray.line.setAttribute('x1',center.x);ray.line.setAttribute('y1',center.y);ray.line.setAttribute('x2',p.x);ray.line.setAttribute('y2',p.y);ray.line.classList.toggle('is-active',active===node);
    ray.bits.forEach((b,j)=>{const k=.18+((j*.25+time*.38+i*.06)%1)*.65;b.setAttribute('x',center.x+(p.x-center.x)*k);b.setAttribute('y',center.y+(p.y-center.y)*k);b.classList.toggle('is-active',active===node);});});
  }
  if(!paused()&&visible)frame=requestAnimationFrame(draw);else frame=0;
 }
 function wake(){if(!frame){last=0;frame=requestAnimationFrame(draw);}}
 function select(node){active=node;stage.classList.toggle('is-inspecting',!!node);nodes.forEach(n=>n.classList.toggle('is-active',n===node));wake();}
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(([e])=>{visible=e.isIntersecting;wake();}):null;observer?.observe(stage);
 const resize=new ResizeObserver(wake);resize.observe(field);
 new MutationObserver(()=>{if(paused()&&transition){transition.cancel();finish();}wake();}).observe(root,{attributes:true,attributeFilter:['class']});
 reduced.addEventListener('change',()=>{if(paused()&&transition){transition.cancel();finish();}wake();});document.addEventListener('visibilitychange',wake);
 function cleanup(){transition?.cancel();transition=null;landing?.remove();landing=null;chosen=false;stage.classList.remove('is-launching');select(null);}
 function finish(){const target=landing?.dataset.destination;if(!target)return;cleanup();location.assign(target);}
 window.addEventListener('pageshow',()=>{if(chosen)cleanup();wake();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&chosen){cleanup();}});
 nodes.forEach(node=>{node.addEventListener('pointerenter',()=>{if(!chosen)select(node);});node.addEventListener('pointerleave',()=>{if(!chosen&&document.activeElement!==node)select(null);});node.addEventListener('focus',()=>{if(!chosen)select(node);});node.addEventListener('blur',()=>{if(!chosen)select(null);});
  node.addEventListener('click',e=>{if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||paused()||!node.animate)return;if(chosen){e.preventDefault();return;}e.preventDefault();chosen=true;select(node);
   const from=node.getBoundingClientRect(),target={x:innerWidth/2,y:innerHeight/2};landing=document.createElement('div');landing.className='living-landing';landing.dataset.destination=node.href;landing.setAttribute('aria-hidden','true');landing.append(...[...node.children].map(x=>x.cloneNode(true)));document.body.append(landing);stage.classList.add('is-launching');
   const dx=from.left+from.width/2-target.x,dy=from.top+from.height/2-target.y;
   transition=landing.animate([{transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale(.45) rotate(0deg)',offset:0},{transform:'translate(-50%,-50%) scale(1) rotate(0deg)',offset:.18},{transform:'translate(-50%,-50%) scale(1.15) rotate(2160deg)',offset:1}],{duration:2000,easing:'linear',fill:'forwards'});transition.onfinish=finish;
  });
 });
 stage.classList.add('living-ready');nodes.forEach((n,i)=>{n.style.setProperty('--node-delay',i*95+'ms');});draw(performance.now());
}
