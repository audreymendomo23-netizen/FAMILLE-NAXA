import React from "react";
import {OrderChoices,choicesValid,choiceDelta,type ChoiceMap} from "./OrderChoices";
import "./guest-studio.css";
type Props={itemName:string;groups:any[];selected:ChoiceMap;onChange:(value:ChoiceMap)=>void;en:boolean;disabled:boolean;snack:boolean;bar?:boolean;classic?:boolean;price:number};
const money=(n:number)=>new Intl.NumberFormat("fr-CM").format(n)+" FCFA";
export function GuestStudio({itemName,groups,selected,onChange,en,disabled,snack,bar=false,classic=false,price}:Props){
 const t=(fr:string,english:string)=>en?english:fr;
 if(!groups.length)return null;
 if(classic)return <OrderChoices groups={groups} selected={selected} onChange={onChange} itemName={itemName} disabled={disabled} en={en}/>;
 const chosen=groups.flatMap(g=>{const option=g.options.find((o:any)=>o.component_id===selected[g.id]);return option?[{group:g.id,name:option.name,available:option.available}]:[]});
 const missing=groups.filter(g=>g.required&&!g.options.some((o:any)=>o.component_id===selected[g.id]&&o.available));
 const valid=choicesValid(groups,selected);
 return <section className="zp-guest-studio" data-studio={bar?"bar":snack?"snack":"chef"} aria-label={t("Composer "+itemName,"Customize "+itemName)}>
  <header className="zp-studio-heading"><div><span>{bar?t("Comptoir virtuel","Virtual bar"):snack?t("Votre grillade · Snack Builder","Your grill · Snack Builder"):t("Atelier du chef","Chef's studio")}</span><h3>{itemName}</h3></div><strong>{money(price+choiceDelta(groups,selected))}</strong></header>
  <div className="zp-studio-preview" aria-live="polite">
   <span>{t("Votre composition","Your selection")}</span>
   <div className="zp-studio-plate" aria-hidden="true"><span>{snack?"":bar?"":"+"}</span>{snack&&<div className="zp-grill-progress" data-selected={Math.min(chosen.length,4)}>{chosen.slice(0,4).map(c=><i key={c.group}/>)}</div>}</div>
   <div className="zp-studio-layers">{chosen.length?chosen.map(c=><span key={c.group} data-available={c.available}>{c.name}</span>):<span>{t("Choisissez vos options","Choose your options")}</span>}</div>
   <small>{t("Aperçu des choix, pas une photo du plat.","Selection preview, not a food photo.")}</small>
  </div>
  {groups.map(g=><fieldset key={g.id} className="zp-studio-group" disabled={disabled}><legend>{g.name}{g.required?" *":""}</legend><div className="zp-studio-options">
   {!g.required&&<button type="button" aria-pressed={!selected[g.id]} onClick={()=>{const next={...selected};delete next[g.id];onChange(next)}}>{t("Sans option","No option")}</button>}
   {g.options.map((o:any)=><button type="button" key={o.component_id} disabled={disabled||!o.available} aria-pressed={selected[g.id]===o.component_id} onClick={()=>onChange({...selected,[g.id]:o.component_id})}><strong>{o.name}</strong><small>{!o.available?t("Épuisé","Sold out"):o.delta_xaf?((o.delta_xaf>0?"+":"")+money(o.delta_xaf)):t("Inclus","Included")}</small></button>)}
  </div></fieldset>)}
  <p role="status">{valid?t("Composition prête","Selection ready"):missing.length?t("Choix requis restants : ","Required choices remaining: ")+missing.length:t("Vérifiez vos options","Review your options")}</p>
  <details><summary>{t("Sélection classique","Classic selection")}</summary><OrderChoices groups={groups} selected={selected} onChange={onChange} itemName={itemName} disabled={disabled} en={en}/></details>
 </section>
}
