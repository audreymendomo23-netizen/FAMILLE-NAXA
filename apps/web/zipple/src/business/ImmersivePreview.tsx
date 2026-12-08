import React,{useEffect,useRef,useState} from "react";
import {jpeg,imageSrc} from "./VenueDesign";
import type {SceneCard} from "./DiningScene";
import {illustrativeModel,type ModelKey} from "./DiningModels";
export type SceneItem={id:string;name:string;available?:boolean;model?:ModelKey|null};
export type SceneMedia={ids:string[];revision:number;load:(id:string)=>Promise<unknown>};
export function sceneItems(items:SceneItem[]){const seen=new Set<string>();return items.filter(i=>typeof i.id==="string"&&i.id&&typeof i.name==="string"&&!seen.has(i.id)&&!!seen.add(i.id)).slice(0,6)}
export function ImmersivePreview({mode,items,media,en,onChoose}:{mode:string;items:SceneItem[];media?:SceneMedia;en:boolean;onChoose?:(id:string)=>void}){
 const [view,V]=useState<"photo"|"3d">("photo"),[photos,P]=useState<Record<string,string>>({}),[angle,A]=useState(0),[zoom,Z]=useState(1),[failed,F]=useState(false),[ready,R]=useState(false),[focus,S]=useState("");
 const canvas=useRef<HTMLCanvasElement|null>(null),renderer=useRef<{draw:(a:number,z:number)=>void;dispose:()=>void}|null>(null),controls=useRef({angle,zoom});controls.current={angle,zoom};
 const list=sceneItems(items),ids=list.map(i=>i.id).filter(id=>media?.ids.includes(id));const idKey=ids.join("|"),key=list.map(i=>i.id).join("|");
 const load=useRef(media?.load);load.current=media?.load;
 useEffect(()=>{let live=true;P({});if(!load.current||!idKey)return;const current=load.current;Promise.allSettled(ids.map(async id=>{const photo=await current(id);return [id,photo] as const})).then(rows=>{if(!live)return;const out:Record<string,string>={};for(const r of rows)if(r.status==="fulfilled"&&jpeg(r.value[1]))out[r.value[0]]=r.value[1];P(out)});return()=>{live=false}},[idKey,media?.revision]);
 const cards:SceneCard[]=list.map(i=>({id:i.id,name:i.name,model:i.model??illustrativeModel(i.name),photo:ids.includes(i.id)?photos[i.id]??null:null}));
 const photoCount=cards.filter(i=>i.photo).length;
 const active=cards.find(x=>x.id===focus)??cards[0];
 useEffect(()=>{if(view!=="3d")return;let live=true;R(false);F(false);import("./DiningScene").then(m=>{if(!live||!canvas.current)return;const r=m.createDiningScene(canvas.current,mode,cards,()=>{if(live){F(true);V("photo")}});renderer.current=r;r.draw(controls.current.angle,controls.current.zoom);R(true)}).catch(()=>{if(live){F(true);V("photo")}});return()=>{live=false;renderer.current?.dispose();renderer.current=null}},[view,mode,key,photos,media?.revision]);
 useEffect(()=>{renderer.current?.draw(angle,zoom)},[angle,zoom]);
 const t=(a:string,b:string)=>en?b:a;
 return <section className="zp-immersive" aria-label={t("Vue immersive","Immersive view")} data-scene={mode}>
  <div className="zp-immersive-toolbar"><button type="button" aria-pressed={view==="photo"} onClick={()=>V("photo")}>{t("Vue photo","Photo view")}</button><button type="button" aria-pressed={view==="3d"} onClick={()=>{A(0);Z(1);V("3d")}}>{t("Explorer en 3D","Explore in 3D")}</button></div>
  {view==="3d"?<><canvas ref={canvas} className="zp-scene-canvas" aria-hidden="true" data-render-ready={ready}/><div className="zp-immersive-toolbar"><button type="button" aria-label={t("Tourner à gauche","Rotate left")} onClick={()=>A(a=>a-30)}>↶</button><button type="button" aria-label={t("Tourner à droite","Rotate right")} onClick={()=>A(a=>a+30)}>↷</button><button type="button" disabled={zoom>=1.4} onClick={()=>Z(z=>Math.min(1.4,z+.15))}>Zoom +</button><button type="button" disabled={zoom<=.7} onClick={()=>Z(z=>Math.max(.7,z-.15))}>Zoom −</button><button type="button" onClick={()=>{A(0);Z(1)}}>{t("Recentrer","Reset")}</button></div><small>{t("Modèles 3D illustratifs et photos publiées. Les modèles ne représentent pas fidèlement la recette ou la marque de l’établissement.","Illustrative 3D models and published photos. Models do not reproduce the venue’s recipe or brand exactly.")}</small></>:<div className="zp-photo-stage">{active?.photo?<img key={active.id} className="zp-scene-hero" src={imageSrc(active.photo)} alt={active.name} decoding="async"/>:<div className="zp-photo-unavailable"><strong>{active?.name??t("Votre sélection","Your selection")}</strong><small>{t("Photo non disponible","Photo unavailable")}</small></div>}{photoCount>0&&<small>{t("Photographies de référence de l’établissement, pas une simulation du plat final.","Venue reference photographs, not a simulation of the finished dish.")}</small>}</div>}
  {failed&&<p role="status">{t("Vue 3D indisponible sur cet appareil. La vue légère reste utilisable.","3D view unavailable on this device. The lightweight view remains usable.")}</p>}
  {cards.length>0&&<div className="zp-photo-tray" role="group" aria-label={t("Références de la scène","Scene references")}>{cards.map(c=><button type="button" key={c.id} aria-pressed={active?.id===c.id} onClick={()=>S(c.id)}>{c.photo&&<img src={imageSrc(c.photo)} alt="" decoding="async"/>}<span>{c.name}</span>{c.model&&!c.photo&&<small>{t("Modèle illustratif","Illustrative model")}</small>}</button>)}</div>}
  {onChoose&&active&&<button type="button" disabled={!list.find(i=>i.id===active.id)?.available} onClick={()=>onChoose(active.id)}>{t("Voir cet article sur la carte","View this item on the menu")}</button>}
 </section>
}
