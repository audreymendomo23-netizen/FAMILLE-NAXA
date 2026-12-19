import React,{useEffect,useRef,useState} from "react";
import {jpeg,imageSrc,pngCutout,cutoutSrc} from "./VenueDesign";
import type {SceneCard} from "./DiningScene";
import {illustrativeModel,type ModelKey} from "./DiningModels";
import {useDiningReferences,ReferenceCredit} from "./DiningReferences";
import {scanReviewSources,scanSourceFor} from "./DiningScanMesh";
export function sceneMediaLabel(card:SceneCard,volume:boolean,scans:readonly string[],en:boolean){
 if(card.photo||card.cutout)return en?"Venue photo · 2D":"Photo de l’établissement · 2D";
 const source=scanSourceFor(card.name);
 if(volume&&source&&scans.includes(source))return en?"Illustrative 3D scan":"Scan 3D illustratif";
 if(volume&&card.model)return en?"Illustrative model":"Modèle illustratif";
 if(card.referencePath)return en?"Illustrative photo":"Photo illustrative";
 return en?"No image":"Sans visuel"
}
export type SceneItem={id:string;name:string;available?:boolean;model?:ModelKey|null};
export type SceneMedia={ids:string[];revision:number;load:(id:string)=>Promise<unknown>};
export function sceneItems(items:SceneItem[]){const seen=new Set<string>();return items.filter(i=>typeof i.id==="string"&&i.id&&typeof i.name==="string"&&!seen.has(i.id)&&!!seen.add(i.id)).slice(0,6)}
export function ImmersivePreview({mode,items,media,en,onChoose}:{mode:string;items:SceneItem[];media?:SceneMedia;en:boolean;onChoose?:(id:string)=>void}){
 const [view,V]=useState<"photo"|"3d">("photo"),[photos,P]=useState<Record<string,string>>({}),[cutouts,C]=useState<Record<string,string>>({}),[angle,A]=useState(0),[zoom,Z]=useState(1),[failed,F]=useState(false),[ready,R]=useState(false),[focus,S]=useState(""),[loadedScans,SetLoadedScans]=useState<string[]>([]);
 const [above,topView]=useState(false),[apart,separate]=useState(false);
 const pose=useRef({pitch:.495,spread:0});
 const pointers=useRef(new Map<number,{x:number;y:number}>());
 const distance=()=>{const [a,b]=Array.from(pointers.current.values());return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 function release(id:number){pointers.current.delete(id);drag.current=null}
 function reset(){S("");A(0);Z(1);topView(false);separate(false);pointers.current.clear();drag.current=null}
 const region=useRef<HTMLElement|null>(null),[seen,Seen]=useState(false);const drag=useRef<{id:number;x:number;angle:number}|null>(null);
 const canvas=useRef<HTMLCanvasElement|null>(null),renderer=useRef<{focus:(id:string)=>void;draw:(a:number,z:number,pitch:number,spread:number)=>void;dispose:()=>void}|null>(null),controls=useRef({angle,zoom});controls.current={angle,zoom};
 const list=sceneItems(items),ids=list.map(i=>i.id).filter(id=>media?.ids.includes(id));const idKey=ids.join("|"),key=JSON.stringify(list.map(i=>[i.id,i.name,i.model]));
 const load=useRef(media?.load);load.current=media?.load;
 useEffect(()=>{const node=region.current;if(!node)return;if(typeof IntersectionObserver==="undefined"){Seen(true);return}const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){Seen(true);observer.disconnect()}},{rootMargin:"120px"});observer.observe(node);return()=>observer.disconnect()},[]);
 useEffect(()=>{const release=(event:Event)=>{if((event as CustomEvent).detail!==region.current)V("photo")};window.addEventListener("zipple:immersive-owner",release);return()=>window.removeEventListener("zipple:immersive-owner",release)},[]);
 useEffect(()=>{let live=true;P({});C({});if(!seen||!load.current||!idKey)return;const current=load.current;Promise.allSettled(ids.map(async id=>{const photo=await current(id);return [id,photo] as const})).then(rows=>{if(!live)return;const out:Record<string,string>={},layers:Record<string,string>={};for(const r of rows)if(r.status==="fulfilled"){const [id,value]=r.value;const photo=typeof value==="string"?value:(value as any)?.photo;const cutout=(value as any)?.cutout;if(jpeg(photo))out[id]=photo;if(pngCutout(cutout))layers[id]=cutout}P(out);C(layers)});return()=>{live=false}},[idKey,media?.revision,seen]);
 const cards:SceneCard[]=list.map(i=>({id:i.id,name:i.name,model:i.model??illustrativeModel(i.name),photo:ids.includes(i.id)?photos[i.id]??null:null,cutout:ids.includes(i.id)?cutouts[i.id]??null:null}));
 const layered=cards.filter(i=>ids.includes(i.id)&&cutouts[i.id]);
 const active=cards.find(x=>x.id===focus)??cards[0];const referenceFor=useDiningReferences(cards.map(c=>c.name),seen);const ref=active&&!active.photo&&!active.cutout?referenceFor(active.name):undefined;
 const texturedCards=cards.map(c=>({...c,referencePath:!c.photo&&!c.cutout?referenceFor(c.name)?.path??null:null}));
 const board=layered.length>0&&(mode==="chef"||mode==="grill"||mode==="salad");
 const overview=board&&!cards.some(c=>c.id===focus);
 const referenceKey=texturedCards.map(c=>c.referencePath??"").join("|");
 useEffect(()=>{if(view!=="3d")return;let live=true;R(false);F(false);SetLoadedScans([]);import("./DiningScene").then(m=>{if(!live||!canvas.current)return;const r=m.createDiningScene(canvas.current,mode,texturedCards,()=>{if(live){F(true);V("photo")}},assets=>{if(live)SetLoadedScans(assets)});renderer.current=r;r.draw(controls.current.angle,controls.current.zoom,pose.current.pitch,pose.current.spread);R(true)}).catch(()=>{if(live){F(true);V("photo")}});return()=>{live=false;renderer.current?.dispose();renderer.current=null}},[view,mode,key,photos,cutouts,media?.revision,referenceKey]);
 const selected=cards.find(c=>c.id===focus);
 const target=selected&&!missingMedia(selected)?selected.id:"";
 function missingMedia(c:SceneCard){
   return !c.model&&!c.photo&&!c.cutout&&!referenceFor(c.name)&&!loadedScans.includes(scanSourceFor(c.name)??"")
 }
 useEffect(()=>{if(ready&&view==="3d")renderer.current?.focus(target)},[target,ready,view,key]);
 useEffect(()=>{renderer.current?.draw(angle,zoom,pose.current.pitch,pose.current.spread)},[angle,zoom]);
 useEffect(()=>{
   if(view!=="3d"){pointers.current.clear();drag.current=null;return}
   const start=performance.now(),from=pose.current;
   const duration=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches?0:320;
   let frame=0;
   const tick=(now:number)=>{
     const t=duration?Math.max(0,Math.min(1,(now-start)/duration)):1,e=1-(1-t)**3;
     pose.current={pitch:from.pitch+((above?Math.PI/2:.495)-from.pitch)*e,spread:from.spread+((apart&&list.length>1?1:0)-from.spread)*e};
     renderer.current?.draw(controls.current.angle,controls.current.zoom,pose.current.pitch,pose.current.spread);
     if(t<1)frame=requestAnimationFrame(tick)
   };
   tick(start);
   return ()=>cancelAnimationFrame(frame)
 },[above,apart,view,list.length]);
 const t=(a:string,b:string)=>en?b:a;
 const missing=cards.filter(missingMedia);
 return <section ref={region} className="zp-immersive" aria-label={t("Vue immersive","Immersive view")} data-scene={mode}>
  <div className="zp-immersive-toolbar"><button type="button" aria-pressed={view==="photo"} onClick={()=>V("photo")}>{t("Vue photo","Photo view")}</button><button type="button" aria-pressed={view==="3d"} onClick={()=>{window.dispatchEvent(new CustomEvent("zipple:immersive-owner",{detail:region.current}));reset();V("3d")}}>{t("Explorer en 3D","Explore in 3D")}</button></div>
  {view==="3d"?<><canvas ref={canvas} className="zp-scene-canvas" aria-hidden="true" data-render-ready={ready} onPointerDown={e=>{
    if(pointers.current.size>=2)return;
    pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    drag.current={id:e.pointerId,x:e.clientX,angle};e.currentTarget.setPointerCapture(e.pointerId)
   }} onPointerMove={e=>{
    if(!pointers.current.has(e.pointerId))return;
    const before=distance();pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.current.size===2){
      const ratio=before>4?distance()/before:1;
      Z(z=>Math.max(.7,Math.min(1.4,z*ratio)));return
    }
    const d=drag.current;if(d?.id===e.pointerId)A(d.angle+(e.clientX-d.x)*.6)
   }} onPointerUp={e=>release(e.pointerId)} onLostPointerCapture={e=>release(e.pointerId)} onPointerCancel={e=>release(e.pointerId)}/><div className="zp-immersive-toolbar"><button type="button" aria-label={t("Tourner à gauche","Rotate left")} onClick={()=>A(a=>a-30)}>↶</button><button type="button" aria-label={t("Tourner à droite","Rotate right")} onClick={()=>A(a=>a+30)}>↷</button><button type="button" disabled={zoom>=1.4} onClick={()=>Z(z=>Math.min(1.4,z+.15))}>Zoom +</button><button type="button" disabled={zoom<=.7} onClick={()=>Z(z=>Math.max(.7,z-.15))}>Zoom −</button>{["chef","salad","grill","table","snack"].includes(mode)&&<button type="button" aria-pressed={above} onClick={()=>topView(v=>!v)}>{above?t("Perspective","Perspective"):t("Vue de dessus","Top view")}</button>}
    {cards.length>1&&<button type="button" aria-pressed={apart} onClick={()=>separate(v=>!v)}>{apart?t("Réassembler","Assemble"):t("Vue éclatée","Exploded view")}</button>}
    <button type="button" onClick={reset}>{t("Recentrer","Reset")}</button></div><small>{t("Modèles illustratifs. Les photos restent en deux dimensions.","Illustrative models. Photographs remain two-dimensional.")}</small></>:<div className="zp-photo-stage">{overview?<><div className="zp-layer-board" data-layer-mode={mode} aria-label={t("Composition photographique illustrative","Illustrative photographic composition")}>{layered.map((c,i)=><img key={c.id} src={cutoutSrc(cutouts[c.id])} alt={c.name} style={{"--layer-x":(i===0?50:30+40*((i-1)%2))+"%","--layer-y":(i===0?48:26+23*Math.floor((i-1)/2))+"%"} as React.CSSProperties}/>)}</div><small>{t("Visuels détourés publiés ; disposition illustrative.","Published cutouts; illustrative layout.")}</small></>:active&&ids.includes(active.id)&&cutouts[active.id]?<img className="zp-scene-hero" src={cutoutSrc(cutouts[active.id])} alt={active.name}/>:active?.photo?<img key={active.id} className="zp-scene-hero" src={imageSrc(active.photo)} alt={active.name} decoding="async"/>:ref?<><img className="zp-scene-hero zp-reference-photo" src={ref.path} alt={active?.name??""} decoding="async" loading="lazy"/><ReferenceCredit reference={ref} en={en}/></>:<div className="zp-photo-unavailable"><strong>{active?.name??t("Votre sélection","Your selection")}</strong><small>{t("Photo non disponible","Photo unavailable")}</small></div>}{board&&!overview&&<button type="button" onClick={()=>S("")}>{t("Revoir la composition","View composition")}</button>}{!overview&&(active?.photo||active?.cutout)&&<small>{t("Photographies de référence de l’établissement, pas une simulation du plat final.","Venue reference photographs, not a simulation of the finished dish.")}</small>}</div>}
  {view==="3d"&&selected&&<div className="zp-inspect">
   <span role="status">{selected.name} · {target?t("Vue rapprochée","Close-up"):t("Sans visuel","No image")}</span>
   <button type="button" onClick={()=>S("")}>{t("Vue d’ensemble","Overview")}</button>
  </div>}
  {view==="3d"&&missing.length>0&&<p className="zp-scene-notice">{t("Sans visuel associé dans cet aperçu","No matching visual in this preview")} · {missing.map(c=>c.name).join(", ")}</p>}
  {view==="3d"&&loadedScans.length>0&&<details className="zp-reference-credits"><summary>{t("Sources des scans 3D réels","Real 3D scan sources")}</summary>{loadedScans.map(asset=><small key={asset}><a href={"https://ambientcg.com/view?id="+asset} target="_blank" rel="noreferrer">{scanReviewSources[asset as keyof typeof scanReviewSources]?.[0]} · ambientCG</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">CC0-1.0</a> · {t("Maillage optimisé, atlas WebP","Optimized mesh, WebP atlas")}</small>)}</details>}
  {failed&&<p role="status">{t("Vue 3D indisponible sur cet appareil. La vue légère reste utilisable.","3D view unavailable on this device. The lightweight view remains usable.")}</p>}
  {cards.length>0&&<div className="zp-photo-tray" role="group" aria-label={t("Références de la scène","Scene references")}>{texturedCards.map(c=><button type="button" key={c.id} aria-pressed={view==="3d"?focus===c.id:!overview&&active?.id===c.id} onClick={()=>S(view==="3d"&&focus===c.id?"":c.id)}>{ids.includes(c.id)&&cutouts[c.id]?<img src={cutoutSrc(cutouts[c.id])} alt="" decoding="async"/>:c.photo?<img src={imageSrc(c.photo)} alt="" decoding="async"/>:referenceFor(c.name)?<img src={referenceFor(c.name)!.path} alt="" loading="lazy" decoding="async"/>:null}<span>{c.name}</span><small>{sceneMediaLabel(c,view==="3d"&&ready,loadedScans,!!en)}</small></button>)}</div>}
  {cards.some(c=>!c.photo&&!c.cutout&&referenceFor(c.name))&&<details className="zp-reference-credits"><summary>{t("Crédits des photos de référence","Reference photo credits")}</summary>{cards.filter(c=>!c.photo&&!c.cutout&&referenceFor(c.name)).map(c=><ReferenceCredit key={c.id} reference={referenceFor(c.name)!} en={en}/>)}</details>}
  {onChoose&&active&&<button type="button" disabled={!list.find(i=>i.id===active.id)?.available} onClick={()=>onChoose(active.id)}>{t("Voir cet article sur la carte","View this item on the menu")}</button>}
 </section>
}
