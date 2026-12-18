import React,{useState} from "react";
import {ReferenceMenuPhoto} from "./DiningReferences";
import {ImmersivePreview,type SceneMedia} from "./ImmersivePreview";
import {OrderChoices,choicesValid,choiceDelta,type ChoiceMap} from "./OrderChoices";
import "./guest-studio.css";
type Props={itemId?:string;media?:SceneMedia;itemName:string;groups:any[];selected:ChoiceMap;onChange:(value:ChoiceMap)=>void;en:boolean;disabled:boolean;snack:boolean;grill?:boolean;salad?:boolean;bar?:boolean;classic?:boolean;price:number};
const money=(n:number)=>new Intl.NumberFormat("fr-CM").format(n)+" FCFA";
export function GuestStudio({itemId,media,itemName,groups,selected,onChange,en,disabled,snack,grill=snack,salad=false,bar=false,classic=false,price}:Props){
 const t=(fr:string,english:string)=>en?english:fr;
 const [plateView,SetPlateView]=useState<"compose"|"inspect">("compose");
 if(!groups.length&&(!snack&&!bar&&!salad||classic))return null;
 if(classic)return <OrderChoices groups={groups} selected={selected} onChange={onChange} itemName={itemName} disabled={disabled} en={en}/>;
 const chosen=groups.flatMap(g=>{const option=g.options.find((o:any)=>o.component_id===selected[g.id]);return option?[{group:g.id,groupName:g.name,required:!!g.required,id:option.component_id,name:option.name,available:option.available,delta:option.delta_xaf??0}]:[]});
 const missing=groups.filter(g=>g.required&&!g.options.some((o:any)=>o.component_id===selected[g.id]&&o.available));
 const valid=choicesValid(groups,selected);
 const chef=!bar&&!snack&&!salad;
 const completed=groups.filter(g=>g.required&&g.options.some((o:any)=>o.component_id===selected[g.id]&&o.available)).length;
 const required=groups.filter(g=>g.required).length;
 const availableChoices=chosen.filter(c=>c.available);
 return <section className="zp-guest-studio" data-studio={salad?"salad":bar?"bar":snack?"snack":"chef"} aria-label={t("Composer "+itemName,"Customize "+itemName)}>
  <header className="zp-studio-heading"><div><span>{salad?t("Salad Builder · Votre bol","Salad Builder · Your bowl"):bar?t("Comptoir virtuel","Virtual bar"):snack?(grill?t("Votre grillade · Grill Builder","Your grill · Grill Builder"):t("Votre snack · Snack Builder","Your snack · Snack Builder")):t("Atelier du chef","Chef's studio")}</span><h3>{itemName}</h3></div><strong>{money(price+choiceDelta(groups,selected))}</strong></header>
  <div className="zp-studio-preview" aria-live="polite">
   <span>{t("Votre composition","Your selection")}</span>
   <ImmersivePreview mode={salad?"salad":bar?"bar":snack?(grill?"grill":"snack"):"chef"} items={[{id:itemId??"preview-base",name:itemName},...chosen.filter(c=>c.available).map(c=>({id:c.id,name:c.name}))]} media={media} en={en}/>
   {availableChoices.length>5&&<small>{t("La scène affiche au maximum cinq accompagnements ; tous les choix restent dans votre commande.","The scene shows at most five sides; every choice remains in your order.")}</small>}
   {(chef||salad)&&<div className="zp-chef-workbench" aria-label={salad?t("Composition de la salade","Salad composition"):t("Dressage de l’assiette","Plate composition")}>
    <div className="zp-chef-progress"><strong>{salad?t("Votre bol","Your bowl"):t("Votre assiette","Your plate")}</strong><span>{completed}/{required} {t("choix requis","required choices")}</span>{required>0&&<progress aria-label={t("Choix requis","Required choices")} max={required} value={completed}/>}</div>
    <div className="zp-chef-modes" role="group" aria-label={t("Mode de composition","Composition mode")}><button type="button" aria-pressed={plateView==="compose"} onClick={()=>SetPlateView("compose")}>{t("Composer","Compose")}</button><button type="button" aria-pressed={plateView==="inspect"} onClick={()=>SetPlateView("inspect")}>{t("Inspecter","Inspect")}</button></div>
    {plateView==="compose"&&<div className="zp-chef-plate-grid" data-bowl={salad}>
     <div className="zp-chef-main"><small>{salad?t("Salade sélectionnée","Selected salad"):t("Plat principal","Main dish")}</small><ReferenceMenuPhoto name={itemName} en={en}/><strong>{itemName}</strong></div>
     {groups.map(g=>{const choice=chosen.find(c=>c.group===g.id);return <div key={g.id} className="zp-chef-slot" data-selected={!!choice?.available}><small>{g.name}{g.required?" *":""}</small>{choice?.available?<><ReferenceMenuPhoto name={choice.name} en={en}/><strong>{choice.name}</strong><span>{choice.delta?((choice.delta>0?"+":"")+money(choice.delta)):t("Inclus","Included")}</span>{!choice.required&&<button disabled={disabled} type="button" aria-label={t("Retirer "+choice.name,"Remove "+choice.name)} onClick={()=>{const next={...selected};delete next[g.id];onChange(next)}}>{t("Retirer","Remove")}</button>}</>:<span>{choice?t("Indisponible","Unavailable"):g.required?t("À choisir","Choose an option"):t("Facultatif","Optional")}</span>}</div>})}
    </div>}
    <small>{t("Photos de référence indicatives ; la présentation et les portions dépendent de l’établissement.","Reference photographs only; presentation and portions depend on the venue.")}</small>
   </div>}
   {!chef&&!salad&&<div className="zp-counter-workbench" data-workbench={bar?"bar":grill?"grill":"snack"}>
     <div className="zp-chef-progress"><strong>{bar?t("Votre boisson","Your drink"):grill?t("Votre grillade","Your grill"):t("Votre snack","Your snack")}</strong><span>{completed}/{required} {t("choix requis","required choices")}</span>{required>0&&<progress aria-label={t("Choix requis","Required choices")} max={required} value={completed}/>}</div>
     <div className="zp-counter-slots"><div className="zp-chef-main"><small>{t("Article sélectionné","Selected item")}</small><strong>{itemName}</strong></div>{groups.map(g=>{const choice=chosen.find(c=>c.group===g.id);return <div key={g.id} className="zp-chef-slot" data-selected={!!choice?.available}><small>{g.name}{g.required?" *":""}</small><strong>{choice?.available?choice.name:choice?t("Indisponible","Unavailable"):g.required?t("À choisir","Choose an option"):t("Facultatif","Optional")}</strong>{choice?.available&&<span>{choice.delta?((choice.delta>0?"+":"")+money(choice.delta)):t("Inclus","Included")}</span>}{choice&&!g.required&&<button type="button" disabled={disabled} aria-label={t("Retirer "+choice.name,"Remove "+choice.name)} onClick={()=>{const next={...selected};delete next[g.id];onChange(next)}}>{t("Retirer","Remove")}</button>}</div>})}</div>
     {!groups.length&&<small>{t("Article servi tel que publié sur la carte.","Item served as published on the menu.")}</small>}
   </div>}
   <div className="zp-studio-layers">{chosen.length?chosen.map(c=><span key={c.group} data-available={c.available}>{c.name}</span>):<span>{t("Choisissez vos options","Choose your options")}</span>}</div>
   <small>{t("Aperçu des choix, pas une photo du plat.","Selection preview, not a food photo.")}</small>
  </div>
  {groups.map(g=><fieldset key={g.id} className="zp-studio-group" disabled={disabled}><legend>{g.name}{g.required?" *":""}</legend><div className="zp-studio-options">
   {!g.required&&<button type="button" aria-pressed={!selected[g.id]} onClick={()=>{const next={...selected};delete next[g.id];onChange(next)}}>{t("Sans option","No option")}</button>}
   {g.options.map((o:any)=><button type="button" key={o.component_id} disabled={disabled||!o.available} aria-pressed={selected[g.id]===o.component_id} onClick={()=>onChange({...selected,[g.id]:o.component_id})}><strong>{o.name}</strong><small>{!o.available?t("Épuisé","Sold out"):o.delta_xaf?((o.delta_xaf>0?"+":"")+money(o.delta_xaf)):t("Inclus","Included")}</small></button>)}
  </div></fieldset>)}
  <p role="status">{valid?t("Composition prête","Selection ready"):missing.length?t("Choix requis restants : ","Required choices remaining: ")+missing.length:t("Vérifiez vos options","Review your options")}</p>
  {groups.length>0&&<details><summary>{t("Sélection classique","Classic selection")}</summary><OrderChoices groups={groups} selected={selected} onChange={onChange} itemName={itemName} disabled={disabled} en={en}/></details>}
 </section>
}
