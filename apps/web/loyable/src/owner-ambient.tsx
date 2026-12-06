import React,{useEffect,useRef} from "react";
export function OwnerAmbientBubbles(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const c=ref.current,ctx=c?.getContext("2d");if(!c||!ctx)return;
  const media=matchMedia("(prefers-reduced-motion: reduce)");let frame=0,last=0,w=0,h=0,elapsed=0;
  type Bubble={x:number,y:number,r:number,vx:number,vy:number,a:number,color:number};type Burst={x:number,y:number,r:number,t:number,color:number};
  let bubbles:Bubble[]=[],bursts:Burst[]=[];const count=()=>w<600?3:5;
  function create():Bubble{const r=Math.min(w,h)*(0.09+Math.random()*.07);return{x:r+Math.random()*Math.max(1,w-2*r),y:r+Math.random()*Math.max(1,h-2*r),r,vx:(Math.random()-.5)*17,vy:(Math.random()-.5)*15,a:0,color:Math.floor(Math.random()*3)}}
  function resize(){w=c!.clientWidth;h=c!.clientHeight;const dpr=Math.min(1.5,devicePixelRatio||1);c!.width=Math.max(1,Math.round(w*dpr));c!.height=Math.max(1,Math.round(h*dpr));ctx!.setTransform(dpr,0,0,dpr,0,0);bubbles=Array.from({length:count()},create);bursts=[]}
  function draw(now:number){frame=0;if(media.matches||document.hidden)return;const dt=last?Math.min(.06,(now-last)/1000):.016;last=now;elapsed+=dt;ctx!.clearRect(0,0,w,h);const colors=document.documentElement.dataset.theme==="dark"?["84,139,196","229,151,101","83,164,177"]:["65,144,209","232,158,100","94,165,185"];
   if(elapsed>=1.2&&bubbles.length<count()){bubbles.push(create());elapsed=0}
   for(const b of bubbles){b.a=Math.min(1,b.a+dt*.5);b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.x<b.r||b.x>w-b.r){b.vx*=-1;b.x=Math.max(b.r,Math.min(w-b.r,b.x))}if(b.y<b.r||b.y>h-b.r){b.vy*=-1;b.y=Math.max(b.r,Math.min(h-b.r,b.y))}const g=ctx!.createRadialGradient(b.x-b.r*.24,b.y-b.r*.24,0,b.x,b.y,b.r),color=colors[b.color];g.addColorStop(0,"rgba("+color+","+(.12*b.a)+")");g.addColorStop(1,"rgba("+color+",0)");ctx!.beginPath();ctx!.arc(b.x,b.y,b.r,0,Math.PI*2);ctx!.fillStyle=g;ctx!.fill();ctx!.strokeStyle="rgba("+color+","+(.07*b.a)+")";ctx!.stroke()}
   outer:for(let i=0;i<bubbles.length;i++)for(let j=i+1;j<bubbles.length;j++){const a=bubbles[i],b=bubbles[j];if(a.a>.7&&b.a>.7&&Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r){bursts.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,r:Math.min(a.r,b.r),t:0,color:a.color});bubbles.splice(j,1);bubbles.splice(i,1);elapsed=0;break outer}}
   for(const b of bursts){b.t+=dt/.85;ctx!.beginPath();ctx!.arc(b.x,b.y,b.r*(1+b.t*.65),0,Math.PI*2);ctx!.strokeStyle="rgba("+colors[b.color]+","+Math.max(0,.12*(1-b.t))+")";ctx!.stroke()}bursts=bursts.filter(b=>b.t<1);
   frame=requestAnimationFrame(draw)
  }
  function sync(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;if(media.matches||document.hidden){ctx!.clearRect(0,0,w,h);return}frame=requestAnimationFrame(draw)}
  resize();sync();window.addEventListener("resize",resize);media.addEventListener("change",sync);document.addEventListener("visibilitychange",sync);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener("resize",resize);media.removeEventListener("change",sync);document.removeEventListener("visibilitychange",sync)}
 },[]);
 return <canvas ref={ref} className="vp-ambient-bubbles" aria-hidden="true"/>
}
