import React,{useEffect,useRef,useState} from "react";
import "./zipple-living.css";
export function ThemeLamp({dark,en,onToggle}:{dark:boolean;en:boolean;onToggle:()=>void}){
 const [phase,P]=useState<"idle"|"off"|"on">("idle");
 const [lit,L]=useState(!dark);
 const busy=useRef(false),timers=useRef<number[]>([]);
 useEffect(()=>{if(!busy.current)L(!dark)},[dark]);
 useEffect(()=>()=>{timers.current.forEach(clearTimeout);busy.current=false},[]);
 const later=(fn:()=>void,ms:number)=>timers.current.push(window.setTimeout(fn,ms));
 function toggle(){
  if(busy.current)return;
  if(matchMedia("(prefers-reduced-motion: reduce)").matches||document.hidden){onToggle();return}
  busy.current=true;P(dark?"on":"off");
  if(dark){L(true);onToggle()}else{later(()=>{L(false);onToggle()},267)}
  later(()=>{busy.current=false;P("idle");timers.current=[]},700);
 }
 return <><button type="button" className="zp-hanging-lamp" data-phase={phase} data-lit={lit} role="switch" aria-checked={dark} aria-label={en?(dark?"Turn on the light":"Turn off the light"):(dark?"Allumer la lumière":"Éteindre la lumière")} onClick={toggle} disabled={phase!=="idle"}>
  <span className="zp-lamp-pendulum" aria-hidden="true"><span className="zp-lamp-cord"/><span className="zp-lamp-socket"/><span className="zp-lamp-bulb"/></span>
 </button>{phase!=="idle"&&<div className="zp-theme-veil" data-phase={phase} aria-hidden="true"/>}</>
}
const phrases={fr:["Accéder à votre espace professionnel","Chaque service, une expérience unique","Votre établissement, à portée de main","Une restauration plus fluide","Du comptoir à la table","Une équipe, un service coordonné"],en:["Access your professional workspace","Every service, a unique experience","Your business at your fingertips","A smoother dining experience","From counter to table","One team, coordinated service"]};
export function LoginHero({en}:{en:boolean}){
 const [i,I]=useState(0),[reduced,R]=useState(false);
 useEffect(()=>{const media=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>R(media.matches);update();media.addEventListener("change",update);return()=>media.removeEventListener("change",update)},[]);
 useEffect(()=>{if(reduced)return;const id=window.setInterval(()=>I(v=>(v+1)%phrases.fr.length),6000);return()=>clearInterval(id)},[reduced]);
 return <div className="zp-login-hero"><img src="/zipple-hero-hd.webp" onError={e=>{if(!e.currentTarget.src.endsWith("/zipple-restaurant-bar.webp"))e.currentTarget.src="/zipple-restaurant-bar.webp"}} alt="" width="1600" height="900"/><h1 key={i} className="zp-login-phrase">{phrases[en?"en":"fr"][i]}</h1></div>
}
