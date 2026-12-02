import React,{useEffect,useState,useRef} from "react";
import headerPhotos from "virtual:loyable-market-photos";
type Locale="fr"|"en"|"ar"|"ff-CM";
const slides=[{"src":"/images/editorial/dec02/photo-06.avif","width":1397,"height":739},{"src":"/images/editorial/dec02/photo-15.jpg","width":6592,"height":2880},{"src":"/images/editorial/dec02/photo-01.avif","width":874,"height":580},{"src":"/images/editorial/dec02/photo-02.avif","width":870,"height":580},{"src":"/images/editorial/dec02/photo-03.avif","width":870,"height":580},{"src":"/images/editorial/dec02/photo-04.avif","width":870,"height":580},{"src":"/images/editorial/dec02/photo-14.jpg","width":5376,"height":3584},{"src":"/images/editorial/dec02/photo-05.avif","width":872,"height":580},{"src":"/images/editorial/dec02/photo-07.avif","width":870,"height":580},{"src":"/images/editorial/dec02/photo-08.avif","width":870,"height":580},{"src":"/images/editorial/dec02/photo-09.avif","width":845,"height":581},{"src":"/images/editorial/dec02/photo-10.avif","width":871,"height":581},{"src":"/images/editorial/dec02/photo-13.jpeg","width":5440,"height":3520},{"src":"/images/editorial/dec02/photo-11.avif","width":870,"height":580},{"src":"/images/editorial/dec02/photo-12.avif","width":871,"height":581}];
export function useMarketRotation(period:number,count:number,paused:boolean){
 const [index,setIndex]=useState(0),[reduced,setReduced]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches),[visible,setVisible]=useState(()=>!document.hidden);
 useEffect(()=>{const mq=window.matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(mq.matches),visibility=()=>setVisible(!document.hidden);mq.addEventListener("change",update);document.addEventListener("visibilitychange",visibility);return()=>{mq.removeEventListener("change",update);document.removeEventListener("visibilitychange",visibility)}},[]);
 useEffect(()=>{if(paused||reduced||!visible)return;const timer=window.setInterval(()=>setIndex(i=>(i+1)%count),period);return()=>window.clearInterval(timer)},[paused,reduced,visible,period,count]);
 return index;
}
type MarketSlide={src:string;width?:number;height?:number};
const editorialSlides:MarketSlide[]=Array.from({length:12},(_,i)=>({src:`/images/editorial/slides/photo-${String(i+1).padStart(2,"0")}.jpg`}));
function MarketPhotoRotation({locale,paused,photos,editorial=false}:{locale:Locale,paused:boolean,photos:MarketSlide[],editorial?:boolean}){
 const current=useMarketRotation(5000,photos.length,paused),[shown,setShown]=useState(0),[prior,setPrior]=useState<number|null>(null);const shownRef=useRef(0);
 useEffect(()=>{let live=true;const candidate=new Image();candidate.src=photos[current].src;const ready=()=>{if(!live||shownRef.current===current)return;setPrior(shownRef.current);shownRef.current=current;setShown(current)};const decoded=()=>{if(!live||!candidate.naturalWidth)return;if(typeof candidate.decode==="function")void candidate.decode().then(ready,()=>{});else ready()};if(candidate.complete&&candidate.naturalWidth)decoded();else candidate.onload=decoded;return()=>{live=false;candidate.onload=null}},[current]);
 useEffect(()=>{const next=new Image();next.src=photos[(current+1)%photos.length].src},[current]);
 const label={fr:"Décors immobiliers",en:"Real estate imagery",ar:"صور عقارية","ff-CM":"Nate cuudi"}[locale];
 return <figure className={"market-editorial-image market-slideshow"+(editorial?" market-editorial-secondary":"")} aria-label={label}>{[...new Set([prior,shown].filter((i):i is number=>i!==null))].map(i=><img key={photos[i].src} className={i===shown?"market-slide is-current"+(prior!==null?" market-slide-enter":""):"market-slide market-slide-under"} src={photos[i].src} width={photos[i].width} height={photos[i].height} alt="" aria-hidden="true" decoding="async" fetchPriority={i===shown?"high":"low"}/>)}</figure>;
}
export function MarketHeroSlideshow({locale,paused}:{locale:Locale,paused:boolean}){return <MarketPhotoRotation locale={locale} paused={paused} photos={slides}/>}
export function MarketEditorialSlideshow({locale,paused}:{locale:Locale,paused:boolean}){return <MarketPhotoRotation locale={locale} paused={paused} photos={editorialSlides} editorial/>}

// Dedicated responsive photos; hold the visible frame until the next image is decoded.
type SectionPhoto={src:string;srcSet:string;width:number;height:number};
function MarketSectionRotation({locale,paused,photos}:{locale:Locale;paused:boolean;photos:SectionPhoto[]}){
 const [shown,setShown]=useState(0),[prior,setPrior]=useState<number|null>(null),[firstReady,setFirstReady]=useState(false);const failures=useRef(new Set<number>());
 const [visible,setVisible]=useState(()=>!document.hidden),[reduced,setReduced]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
 useEffect(()=>{const mq=matchMedia("(prefers-reduced-motion: reduce)");const motion=()=>setReduced(mq.matches),visibility=()=>setVisible(!document.hidden);mq.addEventListener("change",motion);document.addEventListener("visibilitychange",visibility);return()=>{mq.removeEventListener("change",motion);document.removeEventListener("visibilitychange",visibility)}},[]);
 useEffect(()=>{
  if(!firstReady||paused||reduced||!visible||photos.length<2)return;
  let live=true,timer=0,candidate:HTMLImageElement|null=null;
  const started=performance.now();
  const prepare=(offset:number)=>{
   if(!live||offset>=photos.length)return;
   const next=(shown+offset)%photos.length,p=photos[next],img=new Image();candidate=img;
   img.fetchPriority="low";img.sizes="100vw";
   const ready=()=>{if(!live||!img.naturalWidth)return;timer=window.setTimeout(()=>{if(!live)return;setPrior(shown);setShown(next)},Math.max(0,5000-(performance.now()-started)))};
   img.onload=()=>{if(typeof img.decode==="function")void img.decode().then(ready,ready);else ready()};
   img.onerror=()=>prepare(offset+1);img.srcset=p.srcSet;img.src=p.src;
  };
  prepare(1);
  return()=>{live=false;clearTimeout(timer);if(candidate){candidate.onload=null;candidate.onerror=null}};
 },[shown,firstReady,paused,reduced,visible,photos]);
 const label={fr:"Décors immobiliers",en:"Real estate imagery",ar:"صور عقارية","ff-CM":"Nate cuudi"}[locale];
 return <figure className="market-editorial-image market-slideshow market-section-slideshow" aria-label={label}>{[...new Set([prior,shown].filter((i):i is number=>i!==null))].map(i=>{const p=photos[i];return <img key={p.src} className={i===shown?"market-slide is-current"+(prior!==null?" market-slide-enter":""):"market-slide market-slide-under"} src={p.src} srcSet={p.srcSet} sizes="100vw" width={p.width} height={p.height} alt="" aria-hidden="true" loading="eager" decoding="async" fetchPriority={i===shown?"high":"low"} onLoad={()=>{if(i===shown)setFirstReady(true)}} onError={()=>{if(i===shown&&!firstReady){failures.current.add(i);const next=photos.findIndex((_,n)=>!failures.current.has(n));if(next>=0)setShown(next)}}}/>})}</figure>;
}
export function MarketSectionSlideshow({locale,paused,section}:{locale:Locale,paused:boolean,section:"faq"|"contact"}){const photos=headerPhotos[section];return photos.length?<MarketSectionRotation key={section} locale={locale} paused={paused} photos={photos}/>:null}
